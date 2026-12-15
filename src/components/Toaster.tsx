import { CheckCircle2, XCircle, Info, X } from 'lucide-react'
import { useToast } from '@/store/useToast'
import { cn } from '@/lib/utils'

export function Toaster() {
  const toasts = useToast((s) => s.toasts)
  const remove = useToast((s) => s.remove)

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)]">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            'flex items-start gap-2.5 px-4 py-3 rounded-xl shadow-lg border animate-scale-in text-sm',
            t.type === 'success' &&
              'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/60 dark:border-emerald-900 dark:text-emerald-200',
            t.type === 'error' &&
              'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/60 dark:border-red-900 dark:text-red-200',
            t.type === 'info' &&
              'bg-white border-stone-200 text-stone-700 dark:bg-stone-800 dark:border-stone-700 dark:text-stone-200',
          )}
        >
          {t.type === 'success' && <CheckCircle2 size={18} className="shrink-0 mt-0.5" />}
          {t.type === 'error' && <XCircle size={18} className="shrink-0 mt-0.5" />}
          {t.type === 'info' && <Info size={18} className="shrink-0 mt-0.5" />}
          <span className="flex-1 leading-snug">{t.msg}</span>
          <button
            onClick={() => remove(t.id)}
            className="text-current opacity-50 hover:opacity-100"
            aria-label="关闭"
          >
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  )
}
