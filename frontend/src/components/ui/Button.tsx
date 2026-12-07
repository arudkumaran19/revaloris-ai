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
    'bg-[#164e36] text-white border border-transparent hover:bg-[#0f3b28] shadow-xs disabled:opacity-55',
  secondary:
    'bg-[#eaf2ee] text-[#145338] border border-[#c7ddd0] hover:bg-[#ddebe4] disabled:opacity-55',
  outline:
    'bg-white text-[#14221d] border border-[#c7d1ca] hover:bg-[#f1f4f1] hover:border-[#aebbb2] disabled:opacity-55',
  ghost:
    'bg-transparent text-[#43534c] border border-transparent hover:bg-[#eef2ee] hover:text-[#14221d] disabled:opacity-50',
  danger:
    'bg-[#9f1239] text-white border border-transparent hover:bg-[#881337] shadow-xs disabled:opacity-55',
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-3 py-1.5 text-xs gap-1.5 rounded-md',
  md: 'min-h-10 px-4 py-2 text-sm gap-2 rounded-md',
  lg: 'min-h-11 px-5 py-2.5 text-sm gap-2 rounded-lg',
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
      className={`rv-btn inline-flex items-center justify-center font-medium cursor-pointer disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`.trim()}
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
