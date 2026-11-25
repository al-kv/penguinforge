import { create } from 'zustand'

type ToastType = 'success' | 'error' | 'info'

type ToastOptions = {
  type?: ToastType
  message?: string
  durationMs?: number
}

type ToastItem = {
  id: string
  type: ToastType
  message: string
  durationMs: number
}

type ToastStoreState = {
  toasts: ToastItem[]
  addToast: (toast: ToastOptions) => string
  removeToast: (id: string) => void
  clear: () => void
}

function createId(): string {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export const useToastStore = create<ToastStoreState>((set, get) => ({
  toasts: [],
  addToast: (toast) => {
    const id = createId()
    const durationMs = typeof toast.durationMs === 'number' ? toast.durationMs : 3000

    set((state) => ({
      toasts: [
        ...state.toasts,
        {
          id,
          type: toast.type || 'info',
          message: toast.message || '',
          durationMs,
        },
      ],
    }))

    window.setTimeout(() => {
      get().removeToast(id)
    }, durationMs)

    return id
  },
  removeToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }))
  },
  clear: () => set({ toasts: [] }),
}))

export function toast() {
  const addToast = useToastStore.getState().addToast

  return {
    success: (message: string, options: Omit<ToastOptions, 'message' | 'type'> = {}) =>
      addToast({ type: 'success', message, ...options }),
    error: (message: string, options: Omit<ToastOptions, 'message' | 'type'> = {}) =>
      addToast({ type: 'error', message, ...options }),
    info: (message: string, options: Omit<ToastOptions, 'message' | 'type'> = {}) =>
      addToast({ type: 'info', message, ...options }),
  }
}
