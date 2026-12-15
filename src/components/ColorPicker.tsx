import { useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const COLORS = [
  '#6366f1', '#f59e0b', '#10b981', '#ec4899',
  '#06b6d4', '#8b5cf6', '#ef4444', '#84cc16',
  '#14b8a6', '#f97316', '#a855f7', '#64748b',
]

export function ColorPicker({
  value,
  onChange,
  allowNone = false,
  align = 'left',
  compact = false,
  trigger,
  title = '选择颜色',
}: {
  value: string
  onChange: (c: string) => void
  allowNone?: boolean
  align?: 'left' | 'right'
  compact?: boolean
  /** 自定义触发元素，卡片上用它画小圆点或图标 */
  trigger?: ReactNode
  title?: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'shrink-0',
          trigger
            ? 'p-1 -mr-1 rounded-md transition hover:bg-stone-900/[0.06] dark:hover:bg-white/10'
            : cn(
                'rounded-full ring-1 ring-black/5 dark:ring-white/10',
                compact ? 'w-3 h-3' : 'w-6 h-6',
                value
                  ? 'border-2 border-white dark:border-stone-900'
                  : 'border border-stone-300 dark:border-stone-600 bg-transparent',
              ),
        )}
        style={!trigger && value ? { backgroundColor: value } : undefined}
        title={title}
      >
        {trigger}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div
            className={cn(
              'absolute z-20 p-2 rounded-xl bg-white dark:bg-stone-800 shadow-xl border border-stone-200 dark:border-stone-700 grid grid-cols-6 gap-1.5 w-44',
              align === 'right' ? 'right-0 top-6' : 'left-0 top-8',
            )}
          >
            {COLORS.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => {
                  onChange(c)
                  setOpen(false)
                }}
                className={cn(
                  'w-5 h-5 rounded-full border-2',
                  value === c ? 'border-stone-900 dark:border-white' : 'border-transparent',
                )}
                style={{ backgroundColor: c }}
              />
            ))}
            {allowNone && (
              <button
                type="button"
                onClick={() => {
                  onChange('')
                  setOpen(false)
                }}
                className="w-5 h-5 rounded-full border-2 border-stone-300 dark:border-stone-600 flex items-center justify-center text-[10px] text-stone-400"
                title="无颜色"
              >
                ∅
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
