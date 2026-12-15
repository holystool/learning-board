import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SectionProps {
  title: string
  count: number
  accent?: string
  defaultCollapsed?: boolean
  children: ReactNode
}

export function Section({ title, count, accent, defaultCollapsed = false, children }: SectionProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed)

  return (
    <section className="mb-4">
      <button
        onClick={() => setCollapsed((c) => !c)}
        className="flex items-center gap-2 mb-2 group w-full text-left"
      >
        <ChevronDown
          size={16}
          className={cn(
            'text-stone-400 transition-transform',
            collapsed && '-rotate-90',
          )}
        />
        <h3
          className="text-sm font-semibold"
          style={{ color: accent }}
        >
          {title}
        </h3>
        <span className="text-xs text-stone-400 dark:text-stone-500">{count}</span>
      </button>
      {!collapsed && (
        <div className="grid grid-cols-2 gap-2.5 animate-fade-in">{children}</div>
      )}
    </section>
  )
}
