import { useMemo } from 'react'
import { Search, Plus, Moon, Sun, Cloud, Database, FolderTree } from 'lucide-react'
import { useUi } from '@/store/useUi'
import { useStore } from '@/store/useStore'
import { typeIcon } from '@/lib/icons'
import { cn } from '@/lib/utils'

interface TopBarProps {
  onAdd: () => void
  onOpenSync: () => void
  onOpenBackup: () => void
  onOpenCategories: () => void
  theme: 'light' | 'dark'
  onToggleTheme: () => void
}

export function TopBar({
  onAdd,
  onOpenSync,
  onOpenBackup,
  onOpenCategories,
  theme,
  onToggleTheme,
}: TopBarProps) {
  const directions = useStore((s) => s.directions)
  const types = useStore((s) => s.types)
  const resources = useStore((s) => s.resources)
  const sync = useStore((s) => s.sync)

  const directionId = useUi((s) => s.directionId)
  const setDirectionId = useUi((s) => s.setDirectionId)
  const typeFilter = useUi((s) => s.typeFilter)
  const setTypeFilter = useUi((s) => s.setTypeFilter)
  const search = useUi((s) => s.search)
  const setSearch = useUi((s) => s.setSearch)
  const showCompleted = useUi((s) => s.showCompleted)
  const setShowCompleted = useUi((s) => s.setShowCompleted)

  const counts = useMemo(() => {
    const perDir = new Map<string, number>()
    const perType = new Map<string, number>()
    for (const r of resources) {
      if (!showCompleted && r.completed) continue
      perDir.set(r.directionId, (perDir.get(r.directionId) ?? 0) + 1)
      perType.set(r.type, (perType.get(r.type) ?? 0) + 1)
    }
    return { perDir, perType, all: [...perDir.values()].reduce((a, b) => a + b, 0) }
  }, [resources, showCompleted])

  const sortedDirs = useMemo(
    () => [...directions].sort((a, b) => a.order - b.order),
    [directions],
  )
  const sortedTypes = useMemo(() => [...types].sort((a, b) => a.order - b.order), [types])

  return (
    <header className="sticky top-0 z-20 bg-stone-100/85 dark:bg-stone-950/85 backdrop-blur border-b border-stone-200/80 dark:border-stone-800">
      {/* 第一行：品牌 + 搜索 + 操作 */}
      <div className="mx-auto max-w-4xl flex items-center gap-2 px-3 sm:px-5 h-14">
        <span className="hidden sm:flex items-center gap-1.5 mr-1 shrink-0">
          <span className="text-lg">📚</span>
          <span className="text-sm font-semibold text-stone-900 dark:text-white">学习资源</span>
        </span>

        <div className="relative flex-1 min-w-0 max-w-xs sm:max-w-sm">
          <Search size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索标题或备注…"
            className="w-full pl-8 pr-3 py-1.5 text-[13px] rounded-lg bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 focus:border-stone-300 dark:focus:border-stone-600 outline-none transition text-stone-800 dark:text-stone-100 placeholder:text-stone-400"
          />
        </div>

        <div className="flex-1" />

        <button
          onClick={onOpenSync}
          className={cn(
            'inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs transition',
            sync.conflict
              ? 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40'
              : sync.dirty
                ? 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40'
                : 'text-stone-500 hover:bg-stone-200/70 dark:hover:bg-stone-800',
          )}
          title={sync.conflict ? '同步冲突：云端有更新的数据，请选择保留哪边' : '同步设置'}
          aria-label="同步设置"
        >
          <Cloud size={16} className={sync.syncing ? 'animate-pulse' : ''} />
          <span className="hidden md:inline">
            {sync.githubToken
              ? sync.conflict
                ? '有冲突'
                : sync.dirty
                  ? '未同步'
                  : '已同步'
              : '未连接'}
          </span>
        </button>

        <button
          onClick={onOpenBackup}
          className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-200/70 dark:hover:bg-stone-800 transition"
          title="导入 / 导出备份"
          aria-label="导入 / 导出备份"
        >
          <Database size={17} />
        </button>

        <button
          onClick={onToggleTheme}
          className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-200/70 dark:hover:bg-stone-800 transition"
          title="切换主题"
          aria-label="切换主题"
        >
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>

        <button
          onClick={onAdd}
          aria-label="添加资源"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium bg-stone-900 text-white hover:bg-stone-800 dark:bg-white dark:text-stone-900 dark:hover:bg-stone-200 transition"
        >
          <Plus size={15} />
          <span className="hidden sm:inline">添加</span>
        </button>
      </div>

      {/* 第二行：一级导航（学习方向） */}
      <div className="mx-auto max-w-4xl px-3 sm:px-5 flex items-center gap-1 overflow-x-auto scrollbar-thin pb-1.5">
        <NavPill
          active={directionId === 'all'}
          count={counts.all}
          onClick={() => setDirectionId('all')}
        >
          全部方向
        </NavPill>
        {sortedDirs.map((d) => (
          <NavPill
            key={d.id}
            active={directionId === d.id}
            count={counts.perDir.get(d.id) ?? 0}
            dot={d.color}
            onClick={() => setDirectionId(d.id)}
          >
            {d.name}
          </NavPill>
        ))}
        <button
          onClick={onOpenCategories}
          className="ml-0.5 p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-200/70 dark:hover:bg-stone-800 transition shrink-0"
          title="管理方向 / 载体"
          aria-label="管理方向 / 载体"
        >
          <FolderTree size={15} />
        </button>
      </div>

      {/* 第三行：二级导航（类型）+ 显示已完成 */}
      <div className="mx-auto max-w-4xl px-3 sm:px-5 flex items-center gap-1 overflow-x-auto scrollbar-thin pb-2">
        <SubPill active={typeFilter === 'all'} onClick={() => setTypeFilter('all')}>
          全部类型
        </SubPill>
        {sortedTypes.map((t) => {
          const Icon = typeIcon(t.icon)
          return (
            <SubPill
              key={t.id}
              active={typeFilter === t.id}
              count={counts.perType.get(t.id) ?? 0}
              onClick={() => setTypeFilter(t.id)}
            >
              <Icon size={13} style={{ color: t.color }} />
              {t.label}
            </SubPill>
          )
        })}

        <div className="ml-auto pl-2 shrink-0">
          <label className="inline-flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={showCompleted}
              onChange={(e) => setShowCompleted(e.target.checked)}
              className="w-3.5 h-3.5 rounded border-stone-300 dark:border-stone-600 accent-stone-900"
            />
            显示已完成
          </label>
        </div>
      </div>
    </header>
  )
}

function NavPill({
  active,
  count,
  dot,
  onClick,
  children,
}: {
  active: boolean
  count?: number
  dot?: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition whitespace-nowrap shrink-0',
        active
          ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900'
          : 'text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800',
      )}
    >
      {dot && (
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: dot }}
        />
      )}
      {children}
      {count !== undefined && (
        <span
          className={cn(
            'text-[11px] tabular-nums',
            active ? 'opacity-70' : 'text-stone-400 dark:text-stone-500',
          )}
        >
          {count}
        </span>
      )}
    </button>
  )
}

function SubPill({
  active,
  count,
  onClick,
  children,
}: {
  active: boolean
  count?: number
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition whitespace-nowrap shrink-0',
        active
          ? 'bg-stone-200 text-stone-900 dark:bg-stone-700 dark:text-white'
          : 'text-stone-500 dark:text-stone-400 hover:bg-stone-200/60 dark:hover:bg-stone-800/70',
      )}
    >
      {children}
      {count !== undefined && (
        <span className="text-[11px] text-stone-400 dark:text-stone-500 tabular-nums">{count}</span>
      )}
    </button>
  )
}
