import { useEffect, useState } from 'react'
import {
  Cloud,
  CloudUpload,
  CloudDownload,
  ExternalLink,
  Trash2,
  RefreshCw,
  AlertTriangle,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
} from 'lucide-react'
import { Modal, Button } from './Modal'
import { useStore } from '@/store/useStore'
import { toast } from '@/store/useToast'
import { connectWithToken, pushToGist, pullFromGist, resolveConflictUseLocal, resolveConflictUseRemote } from '@/lib/sync'
import { formatRelative, cn } from '@/lib/utils'

interface Props {
  open: boolean
  onClose: () => void
}

export function SyncModal({ open, onClose }: Props) {
  const sync = useStore((s) => s.sync)
  const setAutoSync = useStore((s) => s.setAutoSync)
  const clearAuth = useStore((s) => s.clearAuth)
  const clearToken = useStore((s) => s.clearToken)
  const resourcesCount = useStore((s) => s.resources.length)

  const [token, setToken] = useState('')
  const [gistId, setGistId] = useState('')
  const [busy, setBusy] = useState(false)
  const [showToken, setShowToken] = useState(false)
  const [revealSavedToken, setRevealSavedToken] = useState(false)

  const connected = !!sync.githubToken

  // 每次打开时把已保存的 Gist ID 带出来，方便「其他设备同步」时复制
  useEffect(() => {
    if (!open) return
    setGistId(sync.gistId)
    setRevealSavedToken(false)
    setToken('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(`${label}已复制`)
    } catch {
      toast.error('复制失败，请手动选中文本复制')
    }
  }

  const doConnect = async () => {
    if (!token.trim()) return toast.error('请输入 GitHub 令牌')
    setBusy(true)
    try {
      await connectWithToken(token.trim(), gistId.trim() || undefined)
      toast.success(gistId.trim() ? '已连接并拉取数据' : '已创建 Gist 并完成首次同步')
      setToken('')
      setGistId('')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '连接失败')
    } finally {
      setBusy(false)
    }
  }

  const conflict = sync.conflict

  const doPush = async () => {
    setBusy(true)
    try {
      const res = await pushToGist()
      if (res.status === 'conflict') {
        toast.error('云端有更新的数据，已停止推送，请先确认下方的冲突信息')
      } else {
        toast.success('已推送到 Gist')
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '推送失败')
    } finally {
      setBusy(false)
    }
  }

  const doPull = async () => {
    if (sync.dirty) {
      const ok = window.confirm(
        conflict
          ? '用云端数据覆盖本地：本地未推送的更改会丢失。确定继续吗？'
          : '本地有未同步的更改，拉取将用云端数据覆盖本地。确定继续吗？',
      )
      if (!ok) return
    }
    setBusy(true)
    try {
      await pullFromGist()
      toast.success('已从 Gist 拉取最新数据')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '拉取失败')
    } finally {
      setBusy(false)
    }
  }

  // 冲突裁决：以云端为准（本地未推送的更改会丢）
  const doKeepRemote = async () => {
    if (!conflict) return
    const loss = [
      conflict.diff.localOnly ? `本机独有的 ${conflict.diff.localOnly} 条资源会丢失` : '',
      conflict.diff.changed ? `${conflict.diff.changed} 条两边都改过的资源会改用云端版本` : '',
    ]
      .filter(Boolean)
      .join('，')
    if (
      loss &&
      !window.confirm(`将用云端数据覆盖本地：${loss}（本机版本不可恢复）。确定吗？`)
    )
      return
    setBusy(true)
    try {
      await resolveConflictUseRemote()
      toast.success('已用云端数据覆盖本地')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '拉取失败')
    } finally {
      setBusy(false)
    }
  }

  // 冲突裁决：以本地为准（云端的新改动会被覆盖）
  const doKeepLocal = async () => {
    if (!conflict) return
    const loss = [
      conflict.diff.remoteOnly ? `云端独有的 ${conflict.diff.remoteOnly} 条资源会从云端删除` : '',
      conflict.diff.changed ? `${conflict.diff.changed} 条两边都改过的资源会以本地版本为准` : '',
    ]
      .filter(Boolean)
      .join('，')
    if (
      loss &&
      !window.confirm(`将把本地数据推送到云端：${loss}（云端那些改动不可恢复）。确定吗？`)
    )
      return
    setBusy(true)
    try {
      const res = await resolveConflictUseLocal()
      if (res.status === 'conflict') {
        toast.error('云端在你处理期间又被修改，冲突信息已刷新，请重新确认')
        return
      }
      toast.success('已用本地数据覆盖云端')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '推送失败')
    } finally {
      setBusy(false)
    }
  }

  const doDisconnect = () => {
    const ok = window.confirm(
      '断开连接后，本机保存的令牌和 Gist ID 会被清除（云端 Gist 不会删除）。\n\n如果之后还想在这台设备同步，请先复制 Gist ID。确定断开吗？',
    )
    if (!ok) return
    clearAuth()
    toast.info('已断开同步连接')
  }

  return (
    <Modal open={open} onClose={onClose} title="同步设置（GitHub Gist）" size="md">
      {/* 未连接：配置 */}
      {!connected && (
        <div className="space-y-4">
          <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
            数据会同步到你 GitHub 账号下一个<strong>私有</strong> Gist（一个 JSON 文件），多设备通过同一个令牌 + 同一个 Gist ID 访问同一份数据。令牌只保存在本浏览器。
          </p>

          {gistId.trim() && (
            <p className="text-xs leading-relaxed rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 p-2.5">
              已填入 Gist ID，粘贴有效令牌后点「连接并拉取」，会以云端数据为准覆盖本地。
            </p>
          )}

          <ol className="text-xs text-stone-500 dark:text-stone-400 space-y-1 list-decimal list-inside">
            <li>
              打开{' '}
              <a
                href="https://github.com/settings/tokens/new?scopes=gist&description=learning-board-sync"
                target="_blank"
                rel="noreferrer"
                className="text-indigo-500 hover:underline inline-flex items-center gap-0.5"
              >
                创建 Classic token <ExternalLink size={11} />
              </a>
              （链接已自动勾选 gist 权限）
            </li>
            <li>确认勾选 <strong>gist</strong> 后点 Generate token</li>
            <li>把生成的令牌（ghp_ 开头）粘贴到下方</li>
            <li>
              <strong>换设备时</strong>：填入原设备的 Gist ID（在原设备的同步设置里可复制）
            </li>
          </ol>

          <p className="text-xs leading-relaxed rounded-lg bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 p-2.5">
            注意：GitHub 的 <strong>Fine-grained token 不支持 Gist</strong>（它的权限列表里没有 Gist 项，所以创建时无从勾选）。请务必使用上面的 <strong>Classic token</strong>。
          </p>

          <div>
            <label className="block text-xs font-medium text-stone-500 dark:text-stone-400 mb-1.5">
              GitHub 令牌
            </label>
            <div className="relative">
              <input
                type={showToken ? 'text' : 'password'}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="ghp_…"
                className="w-full px-3 py-2 pr-12 text-sm rounded-lg bg-stone-100 dark:bg-stone-800 border border-transparent focus:border-stone-300 dark:focus:border-stone-600 focus:bg-white dark:focus:bg-stone-900 outline-none font-mono"
              />
              <button
                type="button"
                onClick={() => setShowToken((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-stone-400 hover:text-stone-600"
              >
                {showToken ? '隐藏' : '显示'}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-500 dark:text-stone-400 mb-1.5">
              Gist ID
              <span className="ml-1.5 font-normal text-stone-400 dark:text-stone-500">
                {gistId.trim() ? '（将拉取该 Gist 的数据）' : '（留空则新建一个 Gist）'}
              </span>
            </label>
            <input
              value={gistId}
              onChange={(e) => setGistId(e.target.value)}
              placeholder="例如：a1b2c3d4e5f6…"
              className="w-full px-3 py-2 text-sm rounded-lg bg-stone-100 dark:bg-stone-800 border border-transparent focus:border-stone-300 dark:focus:border-stone-600 focus:bg-white dark:focus:bg-stone-900 outline-none font-mono"
            />
          </div>

          <Button variant="primary" onClick={doConnect} disabled={busy} className="w-full justify-center">
            {busy ? <RefreshCw size={15} className="animate-spin" /> : <Cloud size={15} />}
            {busy ? '连接中…' : gistId.trim() ? '连接并拉取' : '创建 Gist 并连接'}
          </Button>
        </div>
      )}

      {/* 已连接：状态与操作 */}
      {connected && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-stone-100 dark:bg-stone-800/60">
            <Cloud
              size={22}
              className={cn(
                sync.syncing && 'animate-pulse',
                conflict
                  ? 'text-amber-600 dark:text-amber-400'
                  : sync.dirty
                    ? 'text-amber-500'
                    : 'text-emerald-500',
              )}
            />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium">
                {sync.syncing
                  ? '同步中…'
                  : conflict
                    ? '云端有更新的数据'
                    : sync.dirty
                      ? '有未同步的更改'
                      : '已同步'}
              </div>
              <div className="text-xs text-stone-500 dark:text-stone-400">
                上次同步：{formatRelative(sync.lastSyncedAt)} · 本地 {resourcesCount} 项
                {sync.remoteUpdatedAt && ` · 云端更新：${formatRelative(sync.remoteUpdatedAt)}`}
              </div>
            </div>
          </div>

          {conflict && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 space-y-2.5">
              <div className="flex items-start gap-2">
                <AlertTriangle
                  size={16}
                  className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-amber-800 dark:text-amber-200">
                    云端有更新的数据，自动推送已暂停
                  </div>
                  <div className="text-xs leading-relaxed text-amber-700 dark:text-amber-300 mt-1">
                    云端最后更新于 {formatRelative(conflict.remoteUpdatedAt)}，本机上次同步在{' '}
                    {formatRelative(sync.lastSyncedAt)}。直接推送会覆盖云端那部分更改，所以需要你选一边。
                  </div>
                </div>
              </div>

              <ul className="pl-6 list-disc space-y-0.5 text-xs text-amber-800 dark:text-amber-200">
                {conflict.diff.remoteOnly > 0 && (
                  <li>
                    仅云端有 <strong>{conflict.diff.remoteOnly}</strong> 条资源（保留本地会从云端删掉）
                  </li>
                )}
                {conflict.diff.localOnly > 0 && (
                  <li>
                    仅本机有 <strong>{conflict.diff.localOnly}</strong> 条资源（改用云端会丢掉）
                  </li>
                )}
                {conflict.diff.changed > 0 && (
                  <li>
                    <strong>{conflict.diff.changed}</strong> 条两边都改过（只能保留一个版本）
                  </li>
                )}
                {conflict.diff.remoteOnly + conflict.diff.localOnly + conflict.diff.changed === 0 && (
                  <li>资源内容一致，差异只在方向 / 载体等设置上</li>
                )}
              </ul>

              <div className="text-[11px] text-amber-700/80 dark:text-amber-300/80">
                云端 {conflict.diff.remoteCount} 条 · 本机 {conflict.diff.localCount} 条 · 检测于{' '}
                {formatRelative(conflict.detectedAt)}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button onClick={doKeepRemote} disabled={busy} className="justify-center">
                  <CloudDownload size={15} /> 用云端覆盖本地
                </Button>
                <Button
                  variant="primary"
                  onClick={doKeepLocal}
                  disabled={busy}
                  className="justify-center"
                >
                  <CloudUpload size={15} /> 保留本地并推送
                </Button>
              </div>
              <button
                onClick={onClose}
                className="text-[11px] text-amber-700/80 dark:text-amber-300/80 hover:underline"
              >
                稍后处理（期间自动推送保持暂停）
              </button>
            </div>
          )}

          {sync.lastError && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 text-xs">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              <span>{sync.lastError}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <Button onClick={doPush} disabled={busy || sync.syncing} className="justify-center">
              <CloudUpload size={15} /> 推送
            </Button>
            <Button onClick={doPull} disabled={busy || sync.syncing} className="justify-center">
              <CloudDownload size={15} /> 拉取
            </Button>
          </div>

          <label className="flex items-center justify-between p-3 rounded-xl border border-stone-200 dark:border-stone-800 cursor-pointer">
            <div>
              <div className="text-sm font-medium">自动同步</div>
              <div className="text-xs text-stone-500 dark:text-stone-400">
                更改后自动推送（推送前会先检查云端是否被其他设备改过），启动时自动拉取最新
              </div>
            </div>
            <Toggle checked={sync.autoSync} onChange={setAutoSync} />
          </label>

          {/* 凭证：用于在其他设备上恢复同一份数据 */}
          <div className="rounded-xl border border-stone-200 dark:border-stone-800 p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                在其他设备上同步
              </span>
              <a
                href={`https://gist.github.com/${sync.gistId}`}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] text-indigo-500 hover:underline inline-flex items-center gap-0.5"
              >
                在 GitHub 查看 <ExternalLink size={10} />
              </a>
            </div>

            <div>
              <div className="text-[11px] text-stone-500 dark:text-stone-400 mb-1">Gist ID</div>
              <div className="flex gap-2">
                <input
                  readOnly
                  value={sync.gistId}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg bg-stone-100 dark:bg-stone-800 font-mono outline-none text-stone-700 dark:text-stone-200"
                />
                <Button
                  onClick={() => copyText(sync.gistId, 'Gist ID')}
                  className="shrink-0 px-2.5 py-1.5 text-xs"
                  title="复制 Gist ID"
                >
                  <Copy size={13} /> 复制
                </Button>
              </div>
            </div>

            <div>
              <div className="text-[11px] text-stone-500 dark:text-stone-400 mb-1">GitHub 令牌</div>
              <div className="flex gap-2">
                <input
                  readOnly
                  value={
                    revealSavedToken
                      ? sync.githubToken
                      : `${sync.githubToken.slice(0, 4)}${'•'.repeat(16)}${sync.githubToken.slice(-4)}`
                  }
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg bg-stone-100 dark:bg-stone-800 font-mono outline-none text-stone-700 dark:text-stone-200"
                />
                <Button
                  onClick={() => setRevealSavedToken((v) => !v)}
                  className="shrink-0 px-2.5 py-1.5 text-xs"
                  title={revealSavedToken ? '隐藏令牌' : '显示令牌'}
                >
                  {revealSavedToken ? <EyeOff size={13} /> : <Eye size={13} />}
                </Button>
                <Button
                  onClick={() => copyText(sync.githubToken, '令牌')}
                  className="shrink-0 px-2.5 py-1.5 text-xs"
                  title="复制令牌"
                >
                  <Copy size={13} />
                </Button>
              </div>
            </div>

            <p className="text-[11px] leading-relaxed text-stone-500 dark:text-stone-400 bg-stone-50 dark:bg-stone-800/40 rounded-lg p-2">
              新设备上打开本应用 →「同步设置」→ 填入<strong>同一个令牌</strong>和上面的 <strong>Gist ID</strong> → 点「连接并拉取」，即可拿到同一份数据。
              令牌若已丢失，可在 GitHub 重新生成一个带 <code className="font-mono">gist</code> 权限的 Classic token，Gist ID 保持不变即可。
            </p>
          </div>

          <div className="pt-2 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-3">
            <button
              onClick={() => {
                clearToken()
                setToken('')
                setGistId(sync.gistId)
                toast.info('已清除本机令牌，请填入新令牌（Gist ID 已保留）')
              }}
              className="inline-flex items-center gap-1.5 text-xs text-stone-500 hover:text-stone-700 dark:hover:text-stone-300 transition"
            >
              <KeyRound size={13} /> 更换令牌
            </button>
            <button
              onClick={doDisconnect}
              className="inline-flex items-center gap-1.5 text-xs text-stone-500 hover:text-red-500 transition"
            >
              <Trash2 size={13} /> 断开连接
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={cn(
        'relative w-10 h-6 rounded-full transition-colors',
        checked ? 'bg-emerald-500' : 'bg-stone-300 dark:bg-stone-700',
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform',
          checked && 'translate-x-4',
        )}
      />
    </button>
  )
}
