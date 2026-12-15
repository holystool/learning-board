import { useRef, useState } from 'react'
import { Plus, Trash2, GripVertical } from 'lucide-react'
import { Modal, Button } from './Modal'
import { useStore } from '@/store/useStore'
import { toast } from '@/store/useToast'
import { TYPE_ICON_CHOICES, typeIcon } from '@/lib/icons'
import { cn } from '@/lib/utils'
import { COLORS, ColorPicker } from './ColorPicker'

type Tab = 'direction' | 'platform' | 'type'

interface Props {
  open: boolean
  onClose: () => void
}

/** 指针拖拽排序：按住手柄拖动到其他行即可换位（触屏同样可用） */
function useDragSort(onMove: (id: string, targetId: string) => void) {
  const [dragId, setDragId] = useState<string | null>(null)
  const dragRef = useRef<string | null>(null)

  const start = (id: string) => (e: React.PointerEvent) => {
    e.preventDefault()
    dragRef.current = id
    setDragId(id)

    const onPointerMove = (ev: PointerEvent) => {
      const el = document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null
      const row = el?.closest('[data-sort-id]') as HTMLElement | null
      const overId = row?.dataset.sortId
      if (!overId || !dragRef.current || overId === dragRef.current) return
      onMove(dragRef.current, overId)
    }
    const end = () => {
      document.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('pointerup', end)
      document.removeEventListener('pointercancel', end)
      dragRef.current = null
      setDragId(null)
    }
    document.addEventListener('pointermove', onPointerMove)
    document.addEventListener('pointerup', end)
    document.addEventListener('pointercancel', end)
  }

  return { dragId, start }
}

export function CategoryManager({ open, onClose }: Props) {
  const [tab, setTab] = useState<Tab>('direction')
  const directions = useStore((s) => s.directions)
  const platforms = useStore((s) => s.platforms)
  const platformCategories = useStore((s) => s.platformCategories)
  const types = useStore((s) => s.types)
  const resources = useStore((s) => s.resources)

  const addDirection = useStore((s) => s.addDirection)
  const updateDirection = useStore((s) => s.updateDirection)
  const deleteDirection = useStore((s) => s.deleteDirection)
  const moveDirection = useStore((s) => s.moveDirection)

  const addPlatform = useStore((s) => s.addPlatform)
  const updatePlatform = useStore((s) => s.updatePlatform)
  const deletePlatform = useStore((s) => s.deletePlatform)
  const movePlatform = useStore((s) => s.movePlatform)

  const addPlatformCategory = useStore((s) => s.addPlatformCategory)
  const updatePlatformCategory = useStore((s) => s.updatePlatformCategory)
  const deletePlatformCategory = useStore((s) => s.deletePlatformCategory)
  const movePlatformCategory = useStore((s) => s.movePlatformCategory)

  const addType = useStore((s) => s.addType)
  const updateType = useStore((s) => s.updateType)
  const deleteType = useStore((s) => s.deleteType)
  const moveType = useStore((s) => s.moveType)

  const mergeDuplicates = useStore((s) => s.mergeDuplicates)

  const sortedDirs = [...directions].sort((a, b) => a.order - b.order)
  const sortedPlats = [...platforms].sort((a, b) => a.order - b.order)
  const sortedCats = [...platformCategories].sort((a, b) => a.order - b.order)
  const sortedTypes = [...types].sort((a, b) => a.order - b.order)
  const knownCatIds = new Set(sortedCats.map((c) => c.id))
  const orphans = sortedPlats.filter((p) => !knownCatIds.has(p.category ?? ''))

  const dirDrag = useDragSort((id, target) => moveDirection(id, target))
  const platDrag = useDragSort((id, target) => {
    if (sortedPlats.some((p) => p.id === target)) {
      movePlatform(id, target)
      return
    }
    // 拖到别的分类区域：把载体移到该分类
    const cat = sortedCats.find((c) => c.id === target)
    if (!cat) return
    updatePlatform(id, { category: cat.id })
  })
  const catDrag = useDragSort((id, target) => {
    const catId = sortedCats.some((c) => c.id === target)
      ? target
      : platforms.find((p) => p.id === target)?.category
    if (catId && catId !== id) movePlatformCategory(id, catId)
  })
  const typeDrag = useDragSort((id, target) => moveType(id, target))

  const countByDirection = (id: string) => resources.filter((r) => r.directionId === id).length
  const countByPlatform = (id: string) => resources.filter((r) => r.platformId === id).length
  const countByType = (id: string) => resources.filter((r) => r.type === id).length

  const handleDelete = (kind: 'direction' | 'platform', id: string, name: string) => {
    const used = kind === 'direction' ? countByDirection(id) : countByPlatform(id)
    if (used > 0) {
      toast.error(`「${name}」下还有 ${used} 项资源，无法删除`)
      return
    }
    if (!window.confirm(`确定删除「${name}」吗？`)) return
    if (kind === 'direction') deleteDirection(id)
    else deletePlatform(id)
    toast.success('已删除')
  }

  const handleDeleteType = (id: string, label: string) => {
    const used = countByType(id)
    if (used > 0) {
      toast.error(`「${label}」下还有 ${used} 项资源，无法删除`)
      return
    }
    if (!window.confirm(`确定删除类型「${label}」吗？`)) return
    deleteType(id)
    toast.success('已删除')
  }

  const handleDeleteCategory = (id: string, label: string) => {
    const affected = platforms.filter((p) => p.category === id).length
    const fallback = sortedCats.find((c) => c.id !== id)
    if (!fallback) {
      toast.error('至少保留一个分类')
      return
    }
    const tip = affected
      ? `「${label}」下的 ${affected} 个载体将移入「${fallback.label}」，确定删除吗？`
      : `确定删除分类「${label}」吗？`
    if (!window.confirm(tip)) return
    deletePlatformCategory(id)
    toast.success('已删除分类')
  }

  const handleMerge = () => {
    const dupDirs = directions.length - new Set(directions.map((d) => d.name.trim())).size
    const dupPlats = platforms.length - new Set(platforms.map((p) => p.name.trim())).size
    if (!dupDirs && !dupPlats) {
      toast.info('没有名称相同的项目需要合并')
      return
    }
    const ok = window.confirm(
      `检测到 ${dupDirs} 个重名方向、${dupPlats} 个重名载体。\n\n合并后名称相同的会保留一条，资源自动归并到保留的那条。确定合并吗？`,
    )
    if (!ok) return
    const r = mergeDuplicates()
    toast.success(`已合并 ${r.directions} 个方向、${r.platforms} 个载体`)
  }

  return (
    <Modal open={open} onClose={onClose} title="管理方向 / 载体 / 类型" size="lg">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex gap-1 p-1 rounded-lg bg-stone-100 dark:bg-stone-800 w-fit">
          <TabBtn active={tab === 'direction'} onClick={() => setTab('direction')}>
            学习方向
          </TabBtn>
          <TabBtn active={tab === 'platform'} onClick={() => setTab('platform')}>
            载体
          </TabBtn>
          <TabBtn active={tab === 'type'} onClick={() => setTab('type')}>
            类型
          </TabBtn>
        </div>
        {tab !== 'type' && (
          <button
            onClick={handleMerge}
            className="shrink-0 text-[11px] text-stone-500 hover:text-indigo-600 dark:text-stone-400 px-2 py-1 rounded-md hover:bg-stone-100 dark:hover:bg-stone-800 transition"
            title="把名称完全相同的方向/载体合并为一条"
          >
            合并同名项
          </button>
        )}
      </div>

      {tab === 'direction' && (
        <div className="space-y-2">
          <p className="text-[11px] text-stone-400 dark:text-stone-500 px-1">
            按住左侧手柄拖动可调整顺序，顺序即顶部导航的排列顺序。
          </p>
          {sortedDirs.map((d) => (
            <div
              key={d.id}
              data-sort-id={d.id}
              className={cn(
                'flex items-center gap-2 p-2.5 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900',
                dirDrag.dragId === d.id && 'opacity-50 pointer-events-none',
              )}
            >
              <DragHandle onPointerDown={dirDrag.start(d.id)} />
              <ColorPicker
                value={d.color}
                onChange={(c) => updateDirection(d.id, { color: c })}
              />
              <input
                value={d.name}
                onChange={(e) => updateDirection(d.id, { name: e.target.value })}
                className="flex-1 min-w-0 px-2 py-1 text-sm bg-transparent outline-none focus:bg-stone-50 dark:focus:bg-stone-800 rounded"
              />
              <span className="text-[11px] text-stone-400 shrink-0">{countByDirection(d.id)} 项</span>
              <button
                onClick={() => handleDelete('direction', d.id, d.name)}
                className="p-1.5 text-stone-400 hover:text-red-500 transition shrink-0"
                title="删除"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
          <Button
            variant="ghost"
            onClick={() => addDirection('新方向', COLORS[directions.length % COLORS.length])}
            className="w-full justify-center border border-dashed border-stone-300 dark:border-stone-700"
          >
            <Plus size={15} /> 添加方向
          </Button>
        </div>
      )}

      {tab === 'platform' && (
        <div className="space-y-3">
          <p className="text-[11px] text-stone-400 dark:text-stone-500 px-1">
            拖动左下角手柄排载体顺序，拖到别的分类区块可直接换分类；分类本身也可拖动排序。
          </p>

          {sortedCats.map((c) => {
            const items = sortedPlats.filter((p) => p.category === c.id)
            return (
              <div
                key={c.id}
                data-sort-id={c.id}
                className={cn(
                  'rounded-xl border border-stone-200 dark:border-stone-800 p-2',
                  catDrag.dragId === c.id && 'opacity-50',
                )}
              >
                <div className="flex items-center gap-1.5 px-1">
                  <DragHandle onPointerDown={catDrag.start(c.id)} />
                  <input
                    value={c.label}
                    onChange={(e) => updatePlatformCategory(c.id, { label: e.target.value })}
                    className="flex-1 min-w-0 px-1 py-1 text-xs font-semibold text-stone-500 dark:text-stone-400 bg-transparent outline-none focus:bg-stone-50 dark:focus:bg-stone-800 rounded"
                  />
                  <span className="text-[11px] text-stone-400">{items.length}</span>
                  <button
                    onClick={() => addPlatform('新载体', '#64748b', c.id)}
                    className="p-1 rounded text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition"
                    title="添加到该分类"
                  >
                    <Plus size={14} />
                  </button>
                  <button
                    onClick={() => handleDeleteCategory(c.id, c.label)}
                    className="p-1 rounded text-stone-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
                    title="删除分类"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <div className="mt-1.5 space-y-1.5">
                  {items.length === 0 && (
                    <p className="px-2 py-1 text-[11px] text-stone-400">该分类下暂无载体</p>
                  )}
                  {items.map((p) => (
                    <PlatformRow
                      key={p.id}
                      id={p.id}
                      name={p.name}
                      color={p.color}
                      category={p.category}
                      scheme={p.scheme}
                      count={countByPlatform(p.id)}
                      categories={sortedCats}
                      dragging={platDrag.dragId === p.id}
                      onPointerDown={platDrag.start(p.id)}
                      onRename={(name) => updatePlatform(p.id, { name })}
                      onColor={(color) => updatePlatform(p.id, { color: color || undefined })}
                      onCategory={(category) => updatePlatform(p.id, { category })}
                      onScheme={(scheme) => updatePlatform(p.id, { scheme })}
                      onDelete={() => handleDelete('platform', p.id, p.name)}
                    />
                  ))}
                </div>
              </div>
            )
          })}

          {orphans.length > 0 && (
            <div className="rounded-xl border border-dashed border-stone-300 dark:border-stone-700 p-2">
              <div className="px-1 py-1 text-xs font-semibold text-stone-500 dark:text-stone-400">
                未分类
              </div>
              <div className="mt-1.5 space-y-1.5">
                {orphans.map((p) => (
                  <PlatformRow
                    key={p.id}
                    id={p.id}
                    name={p.name}
                    color={p.color}
                    category={p.category}
                    scheme={p.scheme}
                    count={countByPlatform(p.id)}
                    categories={sortedCats}
                    dragging={platDrag.dragId === p.id}
                    onPointerDown={platDrag.start(p.id)}
                    onRename={(name) => updatePlatform(p.id, { name })}
                    onColor={(color) => updatePlatform(p.id, { color: color || undefined })}
                    onCategory={(category) => updatePlatform(p.id, { category })}
                    onScheme={(scheme) => updatePlatform(p.id, { scheme })}
                    onDelete={() => handleDelete('platform', p.id, p.name)}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <Button
              variant="ghost"
              onClick={() => addPlatform('新载体', '#64748b', sortedCats[0]?.id)}
              className="flex-1 justify-center border border-dashed border-stone-300 dark:border-stone-700"
            >
              <Plus size={15} /> 添加载体
            </Button>
            <Button
              variant="ghost"
              onClick={() => addPlatformCategory('新分类')}
              className="flex-1 justify-center border border-dashed border-stone-300 dark:border-stone-700"
            >
              <Plus size={15} /> 添加分类
            </Button>
          </div>
        </div>
      )}

      {tab === 'type' && (
        <div className="space-y-2">
          <p className="text-[11px] text-stone-400 dark:text-stone-500 px-1">
            类型的名称、颜色、图标都可改，拖动可调整顺序（同时决定主页板块与顶部导航的顺序）。
            已存在资源的类型无法删除，可先改资源类型。
          </p>
          {sortedTypes.map((t) => (
            <div
              key={t.id}
              data-sort-id={t.id}
              className={cn(
                'flex items-center gap-2 p-2.5 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900',
                typeDrag.dragId === t.id && 'opacity-50 pointer-events-none',
              )}
            >
              <DragHandle onPointerDown={typeDrag.start(t.id)} />
              <ColorPicker value={t.color} onChange={(c) => updateType(t.id, { color: c })} />
              <IconPicker value={t.icon} onChange={(icon) => updateType(t.id, { icon })} />
              <input
                value={t.label}
                onChange={(e) => updateType(t.id, { label: e.target.value })}
                className="flex-1 min-w-0 px-2 py-1 text-sm bg-transparent outline-none focus:bg-stone-50 dark:focus:bg-stone-800 rounded"
              />
              <span className="text-[11px] text-stone-400 shrink-0">{countByType(t.id)} 项</span>
              <button
                onClick={() => handleDeleteType(t.id, t.label)}
                className="p-1.5 text-stone-400 hover:text-red-500 transition shrink-0"
                title="删除"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
          <Button
            variant="ghost"
            onClick={() => addType('新类型', COLORS[types.length % COLORS.length], 'tag')}
            className="w-full justify-center border border-dashed border-stone-300 dark:border-stone-700"
          >
            <Plus size={15} /> 添加类型
          </Button>
        </div>
      )}
    </Modal>
  )
}

function PlatformRow({
  id,
  name,
  color,
  category,
  scheme,
  count,
  categories,
  dragging,
  onPointerDown,
  onRename,
  onColor,
  onCategory,
  onScheme,
  onDelete,
}: {
  id: string
  name: string
  color?: string
  category?: string
  scheme?: string
  count: number
  categories: { id: string; label: string }[]
  dragging: boolean
  onPointerDown: (e: React.PointerEvent) => void
  onRename: (name: string) => void
  onColor: (color: string) => void
  onCategory: (category: string) => void
  onScheme: (scheme: string) => void
  onDelete: () => void
}) {
  return (
    <div
      data-sort-id={id}
      className={cn(
        'rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-2',
        dragging && 'opacity-50 pointer-events-none',
      )}
    >
      <div className="flex items-center gap-2">
        <DragHandle onPointerDown={onPointerDown} />
        <ColorPicker value={color ?? '#64748b'} allowNone onChange={onColor} />
        <input
          value={name}
          onChange={(e) => onRename(e.target.value)}
          className="flex-1 min-w-0 px-1.5 py-1 text-sm bg-transparent outline-none focus:bg-stone-50 dark:focus:bg-stone-800 rounded"
        />
        <select
          value={category ?? ''}
          onChange={(e) => onCategory(e.target.value)}
          className="shrink-0 max-w-[6.5rem] text-[11px] px-1 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-500 dark:text-stone-400 outline-none"
          title="所属分类"
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
          {!category && <option value="">未分类</option>}
        </select>
        <span className="text-[11px] text-stone-400 shrink-0">{count} 项</span>
        <button
          onClick={onDelete}
          className="p-1 text-stone-400 hover:text-red-500 transition shrink-0"
          title="删除"
        >
          <Trash2 size={14} />
        </button>
      </div>

      <div className="mt-1.5 flex items-center gap-1.5">
        <span className="shrink-0 pl-0.5 text-[10px] text-stone-400 dark:text-stone-500">链接</span>
        <input
          value={scheme ?? ''}
          onChange={(e) => onScheme(e.target.value)}
          placeholder="weread:// 或 https://…（选中该载体时自动填入链接框）"
          className="flex-1 min-w-0 px-1.5 py-1 text-[11px] font-mono rounded bg-stone-50 dark:bg-stone-800/70 border border-transparent focus:border-stone-300 dark:focus:border-stone-600 outline-none text-stone-600 dark:text-stone-300 placeholder:text-stone-400"
        />
      </div>
    </div>
  )
}

function DragHandle({ onPointerDown }: { onPointerDown: (e: React.PointerEvent) => void }) {
  return (
    <span
      onPointerDown={onPointerDown}
      className="shrink-0 -ml-0.5 p-0.5 text-stone-300 dark:text-stone-600 hover:text-stone-500 dark:hover:text-stone-400 cursor-grab active:cursor-grabbing touch-none select-none"
      title="拖动排序"
    >
      <GripVertical size={15} />
    </span>
  )
}

function TabBtn({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'px-3 py-1.5 rounded-md text-sm font-medium transition',
        active
          ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-white shadow-sm'
          : 'text-stone-500 hover:text-stone-700 dark:hover:text-stone-300',
      )}
    >
      {children}
    </button>
  )
}

function IconPicker({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  const [open, setOpen] = useState(false)
  const Current = typeIcon(value)
  return (
    <div className="relative shrink-0">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-7 h-7 rounded-lg flex items-center justify-center bg-stone-100 dark:bg-stone-800 text-stone-500 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700 transition"
        title="选择图标"
      >
        <Current size={15} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute z-20 top-9 left-0 p-2 rounded-xl bg-white dark:bg-stone-800 shadow-xl border border-stone-200 dark:border-stone-700 grid grid-cols-4 gap-1.5 w-40">
            {TYPE_ICON_CHOICES.map((c) => {
              const Icon = c.icon
              return (
                <button
                  key={c.key}
                  onClick={() => {
                    onChange(c.key)
                    setOpen(false)
                  }}
                  title={c.label}
                  className={cn(
                    'w-7 h-7 rounded-lg flex items-center justify-center transition',
                    value === c.key
                      ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900'
                      : 'text-stone-500 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-700',
                  )}
                >
                  <Icon size={15} />
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
