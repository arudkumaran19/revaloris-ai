import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Loader2 } from 'lucide-react'

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  isLoading?: boolean
  loadingText?: string
  leftIcon?: ReactNode
  rightIcon?: ReactNode
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#151916] text-white border border-transparent hover:bg-[#252c27] disabled:opacity-50',
  secondary:
    'bg-[#edf4f0] text-[#144a37] border border-[#c2dacd] hover:bg-[#e1eee6] disabled:opacity-50',
  outline:
    'bg-white text-[#151916] border border-[#cbc3b5] hover:bg-[#f4f0e8] hover:border-[#b3a896] disabled:opacity-50',
  ghost:
    'bg-transparent text-[#454b46] border border-transparent hover:bg-[#ece7dc] hover:text-[#151916] disabled:opacity-50',
  danger:
    'bg-[#a11c36] text-white border border-transparent hover:bg-[#84152b] disabled:opacity-50',
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-3 py-1.5 text-xs gap-1.5 rounded-[4px]',
  md: 'min-h-10 px-4 py-2 text-sm gap-2 rounded-[4px]',
  lg: 'min-h-11 px-5 py-2.5 text-sm gap-2 rounded-[4px]',
}

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  loadingText,
  leftIcon,
  rightIcon,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={`rv-btn inline-flex shrink-0 items-center justify-center whitespace-nowrap font-medium cursor-pointer disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`.trim()}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        leftIcon && <span className="shrink-0">{leftIcon}</span>
      )}
      <span>{isLoading && loadingText ? loadingText : children}</span>
      {!isLoading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
    </button>
  )
}
