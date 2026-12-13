import { Button as AstryxButton, type ButtonVariant as AstryxButtonVariant } from '@astryxdesign/core/Button'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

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

const VARIANT_MAP: Record<ButtonVariant, AstryxButtonVariant> = {
  primary: 'primary',
  secondary: 'secondary',
  outline: 'secondary',
  ghost: 'ghost',
  danger: 'destructive',
}

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  loadingText,
  leftIcon,
  rightIcon,
  disabled,
  className,
  children,
  type = 'button',
  onClick,
  name,
  value,
  form,
  'aria-label': ariaLabel,
}: ButtonProps) {
  const textLabel =
    ariaLabel ?? (typeof children === 'string' ? children : loadingText ?? 'Action')
  const visibleContent = isLoading && loadingText ? loadingText : children

  const isFullWidth = typeof className === 'string' && /\bw-full\b/.test(className)

  return (
    <span className={isFullWidth ? `${className} block` : className}>
      <AstryxButton
        type={type}
        variant={VARIANT_MAP[variant]}
        size={size}
        width={isFullWidth ? '100%' : undefined}
        label={textLabel}
        isLoading={isLoading}
        isDisabled={disabled}
        icon={!isLoading ? leftIcon : undefined}
        endContent={!isLoading ? rightIcon : undefined}
        onClick={onClick}
        name={name}
        value={value}
        form={form}
      >
        {visibleContent}
      </AstryxButton>
    </span>
  )
}
