import { create } from 'zustand'
import { uid } from '@/lib/utils'

type ToastType = 'success' | 'error' | 'info'
export interface Toast {
  id: string
  type: ToastType
  msg: string
}

interface ToastState {
  toasts: Toast[]
  push: (type: ToastType, msg: string, duration?: number) => void
  remove: (id: string) => void
}

export const useToast = create<ToastState>((set) => ({
  toasts: [],
  push: (type, msg, duration = 2600) => {
    const id = uid()
    set((s) => ({ toasts: [...s.toasts, { id, type, msg }] }))
    if (duration > 0) {
      window.setTimeout(
        () => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
        duration,
      )
    }
  },
  remove: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

export const toast = {
  success: (m: string) => useToast.getState().push('success', m),
  error: (m: string) => useToast.getState().push('error', m, 4200),
  info: (m: string) => useToast.getState().push('info', m),
}
