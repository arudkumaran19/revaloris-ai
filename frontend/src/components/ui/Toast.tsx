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
            ? 'border-[#f3c4cd] bg-[#fcf0f2] text-[#881337]'
            : isSuccess
              ? 'border-[#c2dacd] bg-white text-[#151916]'
              : 'border-[#cbc3b5] bg-white text-[#151916]'

          return (
            <div
              key={item.id}
              role={isError ? 'alert' : 'status'}
              className={`rv-toast-enter pointer-events-auto flex items-start gap-3 rounded-[6px] border p-3.5 shadow-md ${toneClasses}`}
            >
              {isError ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#a11c36]" aria-hidden="true" />
              ) : isSuccess ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#144a37]" aria-hidden="true" />
              ) : (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#454b46]" aria-hidden="true" />
              )}
              <div className="min-w-0 flex-1 text-xs">
                <p className="font-semibold leading-snug">{item.title}</p>
                {item.description && (
                  <p className="mt-0.5 text-[#696f68] leading-relaxed">{item.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(item.id)}
                aria-label="Dismiss notification"
                title="Dismiss notification"
                className="inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-[4px] text-[#696f68] hover:bg-[#efeae0] hover:text-[#151916] cursor-pointer"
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
