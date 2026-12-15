import { useEffect, useMemo, useState } from 'react'
import { Layers, Plus, Inbox } from 'lucide-react'
import { useTheme } from '@/hooks/useTheme'
import { useAutoSync } from '@/lib/sync'
import { useStore } from '@/store/useStore'
import { useUi } from '@/store/useUi'
import { filterResources, groupByType } from '@/lib/filter'
import { TopBar } from '@/components/TopBar'
import { ResourceCard } from '@/components/ResourceCard'
import { Section } from '@/components/Section'
import { EmptyState } from '@/components/EmptyState'
import { ResourceForm } from '@/components/ResourceForm'
import { SyncModal } from '@/components/SyncModal'
import { CategoryManager } from '@/components/CategoryManager'
import { BackupMenu } from '@/components/BackupMenu'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Toaster } from '@/components/Toaster'
import { toast } from '@/store/useToast'
import type { Resource } from '@/types'

interface AddDraft {
  title?: string
  url?: string
  notes?: string
  type?: string
}

/** 没有传入标题时，从链接粗猜一个可读标题 */
function guessTitleFromUrl(raw: string): string {
  try {
    const u = new URL(raw)
    const segs = u.pathname
      .split('/')
      .filter(Boolean)
      .map((s) => {
        try {
          return decodeURIComponent(s)
        } catch {
          return s
        }
      })
    const readable = segs
      .slice(-2)
      .join(' · ')
      .replace(/\.(html?|php|aspx?|md)$/i, '')
      .replace(/[-_]+/g, ' ')
      .trim()
    return readable.length >= 3 ? readable : u.hostname.replace(/^www\./, '')
  } catch {
    return raw
  }
}

/**
 * 解析分享唤起参数：?add=1&title=…&url=…&text=…
 * 供 iOS 快捷指令 / 浏览器书签等外部入口直接打开「添加资源」并预填
 */
export function readShareDraft(): AddDraft | null {
  const p = new URLSearchParams(window.location.search)
  const text = (p.get('text') ?? '').trim()
  const textUrl = text.match(/https?:\/\/\S+/)?.[0] ?? ''
  const url = (p.get('url') ?? textUrl).trim()
  const given = (p.get('title') ?? '').trim()
  // 分享的文本里通常含标题，去掉链接后就是可用标题
  const rest = (textUrl ? text.split(textUrl).join(' ') : text)
    .replace(/\s+/g, ' ')
    .trim()
  if (!given && !url && !text) return null
  return {
    title:
      given ||
      rest.slice(0, 80) ||
      (url ? guessTitleFromUrl(url) : text.split('\n')[0]),
    url,
    notes: given && rest ? rest : '',
    type: p.get('type') ?? undefined,
  }
}

export default function App() {
  const { theme, toggle } = useTheme()
  useAutoSync()

  const resources = useStore((s) => s.resources)
  const types = useStore((s) => s.types)
  const deleteResource = useStore((s) => s.deleteResource)
  const repairDefaults = useStore((s) => s.repairDefaults)

  // 启动时修正内置载体的历史错误协议
  useEffect(() => {
    repairDefaults()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 分享唤起：首屏即带预填草稿并打开表单（不依赖副作用时序）
  const [sharedDraft] = useState<AddDraft | null>(() => readShareDraft())
  const [formOpen, setFormOpen] = useState(() => sharedDraft !== null)
  const [editing, setEditing] = useState<Resource | null>(null)
  const [draft, setDraft] = useState<AddDraft | null>(sharedDraft)
  const [toDelete, setToDelete] = useState<Resource | null>(null)
  const [syncOpen, setSyncOpen] = useState(false)
  const [backupOpen, setBackupOpen] = useState(false)
  const [categoryOpen, setCategoryOpen] = useState(false)

  // 读完参数后把地址栏还原，避免刷新时重复唤起
  useEffect(() => {
    if (!sharedDraft) return
    window.history.replaceState(
      null,
      '',
      window.location.pathname + window.location.hash,
    )
  }, [sharedDraft])

  const directionId = useUi((s) => s.directionId)
  const typeFilter = useUi((s) => s.typeFilter)
  const search = useUi((s) => s.search)
  const showCompleted = useUi((s) => s.showCompleted)

  const filtered = useMemo(
    () => filterResources(resources, directionId, typeFilter, search, showCompleted),
    [resources, directionId, typeFilter, search, showCompleted],
  )

  // 第一板块：正在学习（置顶），按类型管理中的排序自动排序，同类型内仍按最新
  const pinned = useMemo(() => {
    const typeOrder = new Map(types.map((t) => [t.id, t.order]))
    return filtered
      .filter((r) => r.pinned)
      .sort((a, b) => (typeOrder.get(a.type) ?? 999) - (typeOrder.get(b.type) ?? 999))
  }, [filtered, types])
  const byType = useMemo(
    () => groupByType(filtered.filter((r) => !r.pinned), types),
    [filtered, types],
  )

  const openAdd = () => {
    setEditing(null)
    setDraft(null)
    setFormOpen(true)
  }
  const openEdit = (r: Resource) => {
    setDraft(null)
    setEditing(r)
    setFormOpen(true)
  }
  const confirmDelete = () => {
    if (!toDelete) return
    deleteResource(toDelete.id)
    toast.success('已删除')
    setToDelete(null)
  }

  const isFiltering = !!search.trim() || typeFilter !== 'all' || directionId !== 'all'

  return (
    <div className="min-h-screen">
      <TopBar
        onAdd={openAdd}
        onOpenSync={() => setSyncOpen(true)}
        onOpenBackup={() => setBackupOpen(true)}
        onOpenCategories={() => setCategoryOpen(true)}
        theme={theme}
        onToggleTheme={toggle}
      />

      <main className="mx-auto max-w-4xl px-3 sm:px-5 py-4 pb-20">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Inbox size={42} strokeWidth={1.2} />}
            title={isFiltering ? '没有匹配的资源' : '开始添加你的学习资源吧'}
            description={
              isFiltering
                ? '换个方向或类型试试，也可以清空搜索词。'
                : '点击右上角「添加」，登记一本书、一门课或一条碎片内容。'
            }
            action={
              <button
                onClick={openAdd}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-stone-900 text-white hover:bg-stone-800 dark:bg-white dark:text-stone-900"
              >
                <Plus size={16} /> 添加资源
              </button>
            }
          />
        ) : (
          <>
            {pinned.length > 0 && (
              <Section title="正在学习" count={pinned.length} accent="#d97706">
                {pinned.map((r) => (
                  <ResourceCard key={r.id} resource={r} onEdit={openEdit} onDelete={setToDelete} />
                ))}
              </Section>
            )}
            {byType.map((g) => (
              <Section key={g.type} title={g.label} count={g.items.length}>
                {g.items.map((r) => (
                  <ResourceCard key={r.id} resource={r} onEdit={openEdit} onDelete={setToDelete} />
                ))}
              </Section>
            ))}
          </>
        )}

        <footer className="mt-12 pt-6 border-t border-stone-200 dark:border-stone-800 text-center">
          <p className="text-[11px] text-stone-400 flex items-center justify-center gap-1.5">
            <Layers size={12} /> 学习资源管理 · 数据存于本地并可同步到 GitHub Gist
          </p>
        </footer>
      </main>

      <ResourceForm
        open={formOpen}
        onClose={() => {
          setFormOpen(false)
          setDraft(null)
        }}
        initial={editing}
        draft={draft}
      />
      <SyncModal open={syncOpen} onClose={() => setSyncOpen(false)} />
      <CategoryManager open={categoryOpen} onClose={() => setCategoryOpen(false)} />
      <BackupMenu open={backupOpen} onClose={() => setBackupOpen(false)} />
      <ConfirmDialog
        open={!!toDelete}
        title="删除资源"
        message={`确定删除「${toDelete?.title}」吗？此操作不可撤销。`}
        confirmText="删除"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
      <Toaster />
    </div>
  )
}
