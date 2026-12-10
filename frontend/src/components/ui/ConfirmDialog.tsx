import { useEffect } from 'react'
import { AlertTriangle, ShieldCheck, X } from 'lucide-react'
import { Button } from './Button'

export interface ConfirmDialogProps {
  isOpen: boolean
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  tone?: 'primary' | 'danger'
  isPending?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'primary',
  isPending = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!isOpen) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !isPending) {
        onCancel()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, isPending, onCancel])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#151916]/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rv-confirm-title"
      aria-describedby="rv-confirm-desc"
    >
      <div className="rv-modal-enter w-full max-w-md rounded-[6px] border border-[#e2dcd1] bg-white p-6 shadow-xl overscroll-contain">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] ${
                tone === 'danger'
                  ? 'bg-[#fcf0f2] text-[#a11c36]'
                  : 'bg-[#edf4f0] text-[#144a37]'
              }`}
            >
              {tone === 'danger' ? (
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2
                id="rv-confirm-title"
                className="font-display text-base font-semibold tracking-[-0.015em] text-[#151916]"
              >
                {title}
              </h2>
              <p id="rv-confirm-desc" className="mt-1.5 text-sm leading-relaxed text-[#454b46]">
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isPending}
            aria-label="Close confirmation dialog"
            className="rounded-[4px] p-1.5 text-[#696f68] hover:bg-[#efeae0] hover:text-[#151916] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-2.5 border-t border-[#ede8df] pt-4">
          <Button variant="outline" size="sm" onClick={onCancel} disabled={isPending}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            size="sm"
            isLoading={isPending}
            loadingText="Processing…"
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
