import { useEffect } from 'react'
import { useStore } from '@/store/useStore'
import * as gh from '@/lib/github'
import { nowISO } from '@/lib/utils'

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function commitSyncOk() {
  useStore.setState((st) => ({
    sync: {
      ...st.sync,
      dirty: false,
      syncing: false,
      lastError: null,
      lastSyncedAt: nowISO(),
    },
    hasSyncedBefore: true,
  }))
}

/** 本地 → Gist */
export async function pushToGist(): Promise<void> {
  const s = useStore.getState()
  const { githubToken, gistId } = s.sync
  if (!githubToken) throw new Error('尚未配置 GitHub 令牌，请先点击右上角设置完成连接')
  s.setSyncing(true)
  s.setError(null)
  try {
    const data = s.getData()
    if (gistId) {
      await gh.updateGist(githubToken, gistId, data)
    } else {
      const id = await gh.createGist(githubToken, data)
      useStore.setState((st) => ({ sync: { ...st.sync, gistId: id } }))
    }
    commitSyncOk()
  } catch (e) {
    const msg = errMsg(e)
    useStore.setState((st) => ({ sync: { ...st.sync, syncing: false, lastError: msg } }))
    throw e
  }
}

/** Gist → 本地（覆盖本地） */
export async function pullFromGist(): Promise<void> {
  const s = useStore.getState()
  const { githubToken, gistId } = s.sync
  if (!githubToken || !gistId) throw new Error('尚未连接 Gist，请先完成设置')
  s.setSyncing(true)
  s.setError(null)
  try {
    const data = await gh.fetchGistData(githubToken, gistId)
    s.applyRemoteData(data)
  } catch (e) {
    const msg = errMsg(e)
    useStore.setState((st) => ({ sync: { ...st.sync, syncing: false, lastError: msg } }))
    throw e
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

/** 自动同步：启动时拉取一次 + 本地变更后防抖推送 */
export function useAutoSync() {
  const autoSync = useStore((s) => s.sync.autoSync)
  const token = useStore((s) => s.sync.githubToken)
  const gistId = useStore((s) => s.sync.gistId)
  const dirty = useStore((s) => s.sync.dirty)
  const syncing = useStore((s) => s.sync.syncing)

  // 启动时拉取一次（仅当本地没有未同步更改，避免覆盖）
  useEffect(() => {
    if (!autoSync || !token || !gistId || dirty || syncing) return
    pullFromGist().catch(() => {
      /* 启动拉取失败静默，状态区会显示错误 */
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 本地有未同步更改时，防抖自动推送
  useEffect(() => {
    if (!autoSync || !token || !dirty || syncing) return
    const timer = window.setTimeout(() => {
      pushToGist().catch(() => {
        /* 错误已存入 state */
      })
    }, 2500)
    return () => window.clearTimeout(timer)
  }, [dirty, autoSync, token, gistId, syncing])
}
