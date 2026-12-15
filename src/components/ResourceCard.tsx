import { Pin, Check, Pencil, Trash2, Palette } from 'lucide-react'
import type { Resource } from '@/types'
import { useStore } from '@/store/useStore'
import { typeIcon } from '@/lib/icons'
import { openUrl } from '@/lib/openUrl'
import { cn } from '@/lib/utils'
import { ColorPicker } from './ColorPicker'

interface Props {
  resource: Resource
  onEdit: (r: Resource) => void
  onDelete: (r: Resource) => void
}

export function ResourceCard({ resource, onEdit, onDelete }: Props) {
  const togglePin = useStore((s) => s.togglePin)
  const toggleComplete = useStore((s) => s.toggleComplete)
  const updateResource = useStore((s) => s.updateResource)
  const typeDef = useStore((s) => s.types.find((t) => t.id === resource.type))
  const platform = useStore((s) => s.platforms.find((p) => p.id === resource.platformId))

  const TypeIcon = typeIcon(typeDef?.icon)
  const isCompleted = resource.completed
  const color = typeDef?.color ?? '#a8a29e'
  const meta = [platform?.name, resource.notes].filter(Boolean).join(' · ')

  return (
    <div
      className={cn(
        'group relative rounded-xl bg-white dark:bg-stone-900 p-3 shadow-sm',
        'ring-1 ring-stone-900/[0.04] dark:ring-stone-100/[0.06]',
        'transition hover:shadow-md hover:ring-stone-900/[0.08] dark:hover:ring-stone-100/10',
        isCompleted && 'opacity-60',
      )}
      style={
        resource.bg
          ? { backgroundColor: `color-mix(in srgb, ${resource.bg} 25%, transparent)` }
          : undefined
      }
    >
      <div className="flex items-start justify-between gap-1">
        <span
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg shrink-0"
          style={{ backgroundColor: `${color}14`, color }}
        >
          <TypeIcon size={14} />
        </span>
        <div className="flex items-center gap-1.5">
          {resource.pinned && (
            <Pin size={11} className="text-amber-500 fill-current" aria-label="正在学习" />
          )}
          {isCompleted && <Check size={12} className="text-emerald-500" aria-label="已完成" />}
          <ColorPicker
            value={resource.bg ?? ''}
            allowNone
            align="right"
            onChange={(c) => updateResource(resource.id, { bg: c || undefined })}
            trigger={
              resource.bg ? (
                <span
                  className="block w-2.5 h-2.5 rounded-full ring-1 ring-black/10 dark:ring-white/20"
                  style={{ backgroundColor: resource.bg }}
                />
              ) : (
                <Palette
                  size={12}
                  className="text-stone-300 dark:text-stone-600 transition group-hover:text-stone-400 dark:group-hover:text-stone-500"
                />
              )
            }
          />
        </div>
      </div>

      <button
        onClick={() => resource.url && openUrl(resource.url)}
        className={cn(
          'mt-2 block w-full text-left focus:outline-none',
          resource.url ? 'cursor-pointer' : 'cursor-default',
        )}
        title={resource.url ? `打开：${resource.url}` : '未设置链接'}
      >
        <h3
          className={cn(
            'text-[13px] font-semibold leading-snug text-stone-800 dark:text-stone-100 line-clamp-2',
            isCompleted && 'line-through decoration-stone-400',
          )}
        >
          {resource.title}
        </h3>
        {meta && (
          <p className="mt-1 text-[11px] leading-4 text-stone-400 dark:text-stone-500 truncate">
            {meta}
          </p>
        )}
      </button>

      {/* 操作：指针设备悬停显示，触屏常显 */}
      <div
        className={cn(
          'absolute bottom-1.5 right-1.5 flex items-center gap-0.5 rounded-lg px-0.5 py-0.5',
          'bg-white/95 dark:bg-stone-900/95 backdrop-blur',
          'opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition',
          '[@media(hover:none)]:opacity-100',
        )}
      >
        <IconButton
          onClick={() => toggleComplete(resource.id)}
          title={isCompleted ? '取消完成' : '标记完成'}
          active={isCompleted}
          activeCls="text-emerald-500"
        >
          <Check size={13} />
        </IconButton>
        <IconButton
          onClick={() => togglePin(resource.id)}
          title={resource.pinned ? '取消置顶' : '置顶为正在学习'}
          active={resource.pinned}
          activeCls="text-amber-500"
        >
          <Pin size={13} className={resource.pinned ? 'fill-current' : ''} />
        </IconButton>
        <IconButton onClick={() => onEdit(resource)} title="编辑">
          <Pencil size={13} />
        </IconButton>
        <IconButton
          onClick={() => onDelete(resource)}
          title="删除"
          hoverCls="hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
        >
          <Trash2 size={13} />
        </IconButton>
      </div>
    </div>
  )
}

function IconButton({
  onClick,
  title,
  active,
  activeCls,
  hoverCls,
  children,
}: {
  onClick: () => void
  title: string
  active?: boolean
  activeCls?: string
  hoverCls?: string
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      aria-label={title}
      className={cn(
        'p-1 rounded-md text-stone-400 transition',
        active
          ? activeCls
          : cn('hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800', hoverCls),
      )}
    >
      {children}
    </button>
  )
}
