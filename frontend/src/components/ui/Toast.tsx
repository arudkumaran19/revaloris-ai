import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { ToastContext, type ToastMessage } from './toastStore'

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }])
      window.setTimeout(() => {
        dismissToast(id)
      }, 5000)
    },
    [dismissToast],
  )

  const value = useMemo(() => ({ pushToast, dismissToast }), [pushToast, dismissToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        {toasts.map((item) => {
          const isError = item.tone === 'error'
          const isSuccess = item.tone === 'success'
          const toneClasses = isError
            ? 'border-[#fecdd3] bg-[#fff1f2] text-[#881337]'
            : isSuccess
              ? 'border-[#b8dac6] bg-white text-[#14221d]'
              : 'border-[#c7d1ca] bg-white text-[#14221d]'

          return (
            <div
              key={item.id}
              role={isError ? 'alert' : 'status'}
              className={`rv-toast-enter pointer-events-auto flex items-start gap-3 rounded-lg border p-3.5 shadow-md ${toneClasses}`}
            >
              {isError ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#9f1239]" aria-hidden="true" />
              ) : isSuccess ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#164e36]" aria-hidden="true" />
              ) : (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#43534c]" aria-hidden="true" />
              )}
              <div className="min-w-0 flex-1 text-xs">
                <p className="font-semibold leading-snug">{item.title}</p>
                {item.description && (
                  <p className="mt-0.5 text-[#5f7068] leading-relaxed">{item.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(item.id)}
                aria-label="Dismiss notification"
                title="Dismiss notification"
                className="inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-md text-[#5f7068] hover:bg-black/5 hover:text-[#14221d] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
