import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface Props {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
  className?: string
}

export function EmptyState({ icon, title, description, action, className }: Props) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center py-16 px-6',
        className,
      )}
    >
      {icon && (
        <div className="mb-4 text-stone-300 dark:text-stone-700">{icon}</div>
      )}
      <h3 className="text-base font-medium text-stone-700 dark:text-stone-200">{title}</h3>
      {description && (
        <p className="mt-1.5 text-sm text-stone-400 dark:text-stone-500 max-w-sm">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
