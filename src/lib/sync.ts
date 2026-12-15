import { useEffect } from 'react'
import { useStore } from '@/store/useStore'
import { toast } from '@/store/useToast'
import * as gh from '@/lib/github'
import { nowISO } from '@/lib/utils'
import type { AppData, SyncConflict, SyncDiff } from '@/types'

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

/** 递归按 key 排序后序列化，避免键顺序差异被误判成「内容不同」 */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`
  }
  return JSON.stringify(value) ?? 'null'
}

/** 内容指纹（FNV-1a），存长度 + 哈希即可，不必把整份快照塞进 Storage */
function hashData(data: unknown): string {
  const text = canonical(data)
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return `${text.length}-${h.toString(16)}`
}

/** 资源维度的差异统计：说明「保留某一边会丢掉什么」 */
function diffData(local: AppData, remote: AppData): SyncDiff {
  const l = new Map(local.resources.map((r) => [r.id, canonical(r)]))
  const r = new Map(remote.resources.map((x) => [x.id, canonical(x)]))
  let localOnly = 0
  let remoteOnly = 0
  let changed = 0
  for (const [id, sig] of l) {
    const remoteSig = r.get(id)
    if (remoteSig === undefined) localOnly++
    else if (remoteSig !== sig) changed++
  }
  for (const id of r.keys()) if (!l.has(id)) remoteOnly++
  return { localCount: l.size, remoteCount: r.size, localOnly, remoteOnly, changed }
}

interface RemoteSnapshot {
  data: AppData
  hash: string
  updatedAt: string
}

function toRemote(snap: gh.GistSnapshot): RemoteSnapshot {
  return { data: snap.data, hash: hashData(snap.data), updatedAt: snap.updatedAt }
}

/** 云端是否存在值得保护的用户数据（没有资源的空 Gist 覆盖掉也无所谓） */
function remoteHasContent(data: AppData): boolean {
  return (data.resources?.length ?? 0) > 0
}

/**
 * 云端内容是否在「本地基线」之后被改过。
 * 基线是上次成功同步（拉取或推送）时云端内容的指纹：
 * - 云端指纹 = 基线 → 云端没动过，推送安全；
 * - 云端指纹 ≠ 基线 → 云端被别处改过，推送会吞掉那些改动；
 * - 没有基线（老版本升级上来的）→ 只要云端有数据就保守提示。
 */
function remoteChangedSinceBaseline(remote: RemoteSnapshot): boolean {
  const baseline = useStore.getState().sync.remoteHash
  if (!baseline) return remoteHasContent(remote.data)
  return remote.hash !== baseline
}

function buildConflict(remote: RemoteSnapshot): SyncConflict {
  return {
    remote: remote.data,
    remoteHash: remote.hash,
    remoteUpdatedAt: remote.updatedAt,
    detectedAt: nowISO(),
    diff: diffData(useStore.getState().getData(), remote.data),
  }
}

/** 同步成功：记下基线指纹与云端更新时间，清掉冲突与错误 */
function commitSynced(syncedHash: string, remoteUpdatedAt: string | null) {
  useStore.setState((st) => ({
    sync: {
      ...st.sync,
      // 同步期间用户可能又改了数据，这时不要清 dirty，交给下一次防抖推送
      dirty: hashData(st.getData()) === syncedHash ? false : st.sync.dirty,
      syncing: false,
      lastError: null,
      lastSyncedAt: nowISO(),
      remoteHash: syncedHash,
      remoteUpdatedAt,
      conflict: null,
    },
    hasSyncedBefore: true,
  }))
}

function setConflict(conflict: SyncConflict | null) {
  useStore.setState((st) => ({ sync: { ...st.sync, syncing: false, conflict } }))
}

export type PushResult = { status: 'pushed' } | { status: 'conflict' }

/**
 * 本地 → Gist。推送前先读一次云端：
 * 云端自上次同步后被别的设备改过，就不写，改成把冲突交给用户裁决。
 */
export async function pushToGist(opts: { force?: boolean } = {}): Promise<PushResult> {
  const s = useStore.getState()
  const { githubToken, gistId } = s.sync
  if (!githubToken) throw new Error('尚未配置 GitHub 令牌，请先点击右上角设置完成连接')
  s.setSyncing(true)
  s.setError(null)
  try {
    const data = s.getData()
    const hash = hashData(data)

    if (!gistId) {
      const created = await gh.createGist(githubToken, data)
      useStore.setState((st) => ({ sync: { ...st.sync, gistId: created.id } }))
      commitSynced(hash, created.updatedAt)
      return { status: 'pushed' }
    }

    const remote = toRemote(await gh.fetchGistSnapshot(githubToken, gistId))

    if (remote.hash !== hash) {
      if (opts.force) {
        // 用户明确选择「保留本地」后，若云端又被动过，重新拉一次让用户重新确认
        const pending = useStore.getState().sync.conflict
        if (pending && pending.remoteHash !== remote.hash) {
          setConflict(buildConflict(remote))
          return { status: 'conflict' }
        }
      } else if (remoteChangedSinceBaseline(remote)) {
        setConflict(buildConflict(remote))
        return { status: 'conflict' }
      }
    }

    if (remote.hash === hash) {
      // 内容已一致，不必再写一次 Gist
      commitSynced(hash, remote.updatedAt)
      return { status: 'pushed' }
    }

    const updatedAt = await gh.updateGist(githubToken, gistId, data)
    commitSynced(hash, updatedAt)
    return { status: 'pushed' }
  } catch (e) {
    const msg = errMsg(e)
    useStore.setState((st) => ({ sync: { ...st.sync, syncing: false, lastError: msg } }))
    throw e
  }
}

/** Gist → 本地（覆盖本地），同时把云端指纹记为新的基线 */
export async function pullFromGist(): Promise<void> {
  const s = useStore.getState()
  const { githubToken, gistId } = s.sync
  if (!githubToken || !gistId) throw new Error('尚未连接 Gist，请先完成设置')
  s.setSyncing(true)
  s.setError(null)
  try {
    const remote = toRemote(await gh.fetchGistSnapshot(githubToken, gistId))
    s.applyRemoteData(remote.data)
    useStore.setState((st) => ({
      sync: {
        ...st.sync,
        remoteHash: remote.hash,
        remoteUpdatedAt: remote.updatedAt,
        conflict: null,
      },
    }))
  } catch (e) {
    const msg = errMsg(e)
    useStore.setState((st) => ({ sync: { ...st.sync, syncing: false, lastError: msg } }))
    throw e
  }
}

/** 冲突裁决：用云端覆盖本地（会丢掉本地未推送的更改） */
export async function resolveConflictUseRemote(): Promise<void> {
  await pullFromGist()
}

/** 冲突裁决：保留本地并覆盖云端 */
export async function resolveConflictUseLocal(): Promise<PushResult> {
  return pushToGist({ force: true })
}

/**
 * 启动 / 进入前台时的检查：先看云端，再决定做什么。
 * - 云端与本地完全一致 → 只更新基线；
 * - 本地没有未推送更改 → 直接采用云端；
 * - 云端没动过、本地有更改 → 交给防抖推送；
 * - 两边都动过 → 提示冲突，自动推送暂停。
 */
export async function syncOnStartup(): Promise<void> {
  const s = useStore.getState()
  const { autoSync, githubToken, gistId, syncing } = s.sync
  if (!autoSync || !githubToken || !gistId || syncing) return
  s.setSyncing(true)
  s.setError(null)
  try {
    const remote = toRemote(await gh.fetchGistSnapshot(githubToken, gistId))
    const st = useStore.getState()
    const localHash = hashData(st.getData())

    if (remote.hash === localHash) {
      commitSynced(localHash, remote.updatedAt)
      return
    }

    if (!st.sync.dirty) {
      st.applyRemoteData(remote.data)
      useStore.setState((cur) => ({
        sync: {
          ...cur.sync,
          remoteHash: remote.hash,
          remoteUpdatedAt: remote.updatedAt,
          conflict: null,
        },
      }))
      return
    }

    if (!remoteChangedSinceBaseline(remote)) {
      // 云端没变，本地有未推送的更改 → 放开手，让防抖推送跟上
      useStore.setState((cur) => ({ sync: { ...cur.sync, syncing: false } }))
      return
    }

    setConflict(buildConflict(remote))
    toast.error('云端有更新的数据，自动推送已暂停，请在同步设置中选择保留哪边')
  } catch (e) {
    useStore.setState((st) => ({ sync: { ...st.sync, syncing: false, lastError: errMsg(e) } }))
  }
}

/** 用令牌连接：可选填入已有 gistId，否则用当前本地数据创建新 Gist */
export async function connectWithToken(token: string, existingGistId?: string): Promise<void> {
  await gh.verifyToken(token)
  const s = useStore.getState()
  if (existingGistId) {
    s.setAuth(token, existingGistId)
    await pullFromGist()
  } else {
    s.setAuth(token, '')
    await pushToGist()
  }
}

/** 自动同步：启动时对比云端一次 + 本地变更后防抖推送（有冲突时暂停推送） */
export function useAutoSync() {
  const autoSync = useStore((s) => s.sync.autoSync)
  const token = useStore((s) => s.sync.githubToken)
  const gistId = useStore((s) => s.sync.gistId)
  const dirty = useStore((s) => s.sync.dirty)
  const syncing = useStore((s) => s.sync.syncing)
  const hasConflict = useStore((s) => s.sync.conflict !== null)

  // 启动时先感知云端：云端更新且本地干净则拉取，两边都动过则提示冲突
  useEffect(() => {
    void syncOnStartup()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 本地有未同步更改时，防抖自动推送；冲突未处理前不推送，避免覆盖别的新数据
  useEffect(() => {
    if (!autoSync || !token || !dirty || syncing || hasConflict) return
    const timer = window.setTimeout(() => {
      pushToGist()
        .then((res) => {
          if (res.status === 'conflict') {
            toast.error('云端有更新的数据，自动推送已暂停，请在同步设置中选择保留哪边')
          }
        })
        .catch(() => {
          /* 错误已存入 state */
        })
    }, 2500)
    return () => window.clearTimeout(timer)
  }, [dirty, autoSync, token, gistId, syncing, hasConflict])
}
