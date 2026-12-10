import { useState, type FormEvent } from 'react'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  MailCheck,
} from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { useAuth } from './authContextStore'

export type AuthMode = 'signin' | 'signup' | 'forgot' | 'recovery'

function formatAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : 'Unable to complete authentication.'
  if (/invalid login credentials/i.test(raw)) {
    return 'Email or password did not match our records. Double-check your details or reset your password.'
  }
  if (/email not confirmed/i.test(raw)) {
    return 'Please confirm your email address using the link sent to your inbox before signing in.'
  }
  if (/already registered/i.test(raw)) {
    return 'An account with this email already exists. Try signing in or resetting your password.'
  }
  return raw
}

export interface AuthFormPanelProps {
  mode: AuthMode
  onModeChange: (nextMode: AuthMode) => void
  showSegmentedTabs?: boolean
}

export function AuthFormPanel({
  mode,
  onModeChange,
  showSegmentedTabs = true,
}: AuthFormPanelProps) {
  const {
    signIn,
    signUp,
    requestPasswordReset,
    completePasswordRecovery,
    cancelPasswordRecovery,
    isConfigured,
    isPasswordRecovery,
  } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [confirmationState, setConfirmationState] = useState<{
    message: string
    targetEmail?: string
  } | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const effectiveMode: AuthMode = isPasswordRecovery ? 'recovery' : mode

  function switchMode(nextMode: AuthMode) {
    setErrorMessage(null)
    setConfirmationState(null)
    if (nextMode !== 'recovery') {
      setPassword('')
      setConfirmPassword('')
      if (isPasswordRecovery && cancelPasswordRecovery) {
        cancelPasswordRecovery()
      }
    }
    onModeChange(nextMode)
  }

  const hasMinLength = password.length >= 8
  const hasLetterAndNumber = /[A-Za-z]/.test(password) && /\d/.test(password)
  const passwordsMatch =
    confirmPassword.length === 0 || password === confirmPassword

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage(null)
    setConfirmationState(null)

    if (effectiveMode === 'recovery' && password !== confirmPassword) {
      setErrorMessage('New password and confirmation do not match.')
      return
    }

    setIsSubmitting(true)
    const normalizedEmail = email.trim().toLowerCase()

    try {
      if (effectiveMode === 'signin') {
        await signIn(normalizedEmail, password)
      } else if (effectiveMode === 'signup') {
        const message = await signUp(normalizedEmail, password, fullName.trim())
        setConfirmationState({ message, targetEmail: normalizedEmail })
        setPassword('')
      } else if (effectiveMode === 'forgot') {
        if (!requestPasswordReset) {
          throw new Error('Password reset is unavailable right now.')
        }
        const message = await requestPasswordReset(normalizedEmail)
        setConfirmationState({ message, targetEmail: normalizedEmail })
      } else {
        if (!completePasswordRecovery) {
          throw new Error('Password recovery is unavailable right now.')
        }
        const message = await completePasswordRecovery(password)
        setConfirmationState({ message })
        setPassword('')
        setConfirmPassword('')
      }
    } catch (err) {
      setErrorMessage(formatAuthError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  const formHeading =
    effectiveMode === 'signin'
      ? 'Sign in to your account'
      : effectiveMode === 'signup'
        ? 'Create an organisation account'
        : effectiveMode === 'forgot'
          ? 'Reset your password'
          : 'Choose a new password'

  const formSubtitle =
    effectiveMode === 'signin'
      ? 'Sign in with your work email to manage materials, buyer requirements, or lab tests.'
      : effectiveMode === 'signup'
        ? 'Create your account first, then register your supplier, buyer, or laboratory organisation.'
        : effectiveMode === 'forgot'
          ? 'Enter your registered email address to receive password reset instructions.'
          : 'Choose a password of at least 8 characters to restore workspace access.'

  if (confirmationState) {
    return (
      <div key="auth-confirm" className="rv-panel-reveal space-y-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-[4px] bg-[#edf4f0] text-[#144a37]">
          {effectiveMode === 'recovery' ? (
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          ) : (
            <MailCheck className="h-5 w-5" aria-hidden="true" />
          )}
        </div>
        <div className="space-y-2">
          <h3 className="font-display text-lg font-semibold text-[#151916]">
            {effectiveMode === 'forgot'
              ? 'Check your email'
              : effectiveMode === 'signup'
                ? 'Account created'
                : 'Password updated'}
          </h3>
          <p role="status" className="text-sm leading-relaxed text-[#454b46]">
            {confirmationState.message}
          </p>
          {confirmationState.targetEmail && (
            <p className="font-mono text-xs text-[#696f68]">{confirmationState.targetEmail}</p>
          )}
        </div>

        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={() => switchMode('signin')}
          className="w-full"
        >
          Back to sign in
        </Button>
      </div>
    )
  }

  return (
    <div key={effectiveMode} className="rv-panel-reveal">
      {showSegmentedTabs &&
        (effectiveMode === 'signin' || effectiveMode === 'signup') && (
          <div
            role="tablist"
            aria-label="Account access mode"
            className="mb-6 grid grid-cols-2 rounded-[4px] bg-[#efeae0] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={effectiveMode === 'signin'}
              onClick={() => switchMode('signin')}
              className={`rounded-[3px] py-2 text-xs font-semibold transition-colors cursor-pointer ${
                effectiveMode === 'signin'
                  ? 'bg-white text-[#151916] border border-[#d8d0c3]'
                  : 'border border-transparent text-[#696f68] hover:text-[#151916]'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveMode === 'signup'}
              onClick={() => switchMode('signup')}
              className={`rounded-[3px] py-2 text-xs font-semibold transition-colors cursor-pointer ${
                effectiveMode === 'signup'
                  ? 'bg-white text-[#151916] border border-[#d8d0c3]'
                  : 'border border-transparent text-[#696f68] hover:text-[#151916]'
              }`}
            >
              Create account
            </button>
          </div>
        )}

      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-lg font-semibold text-[#151916]">{formHeading}</h3>
          {effectiveMode === 'recovery' && (
            <KeyRound className="h-4 w-4 text-[#144a37]" aria-hidden="true" />
          )}
        </div>
        <p className="text-xs leading-relaxed text-[#696f68]">{formSubtitle}</p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-[4px] border border-[#f3c4cd] bg-[#fcf0f2] p-3 text-xs text-[#a11c36]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#a11c36]" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate={false}>
        {effectiveMode === 'signup' && (
          <div>
            <label htmlFor="auth-fullname" className="block text-xs font-medium text-[#151916]">
              Full name
            </label>
            <input
              id="auth-fullname"
              name="fullName"
              type="text"
              required
              minLength={2}
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nimal Perera"
              className="rv-input mt-1"
            />
          </div>
        )}

        {(effectiveMode === 'signin' ||
          effectiveMode === 'signup' ||
          effectiveMode === 'forgot') && (
          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-[#151916]">
              Work email
            </label>
            <input
              id="auth-email"
              name="email"
              type="email"
              inputMode="email"
              required
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="rv-input mt-1"
            />
          </div>
        )}

        {(effectiveMode === 'signin' ||
          effectiveMode === 'signup' ||
          effectiveMode === 'recovery') && (
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#151916]">
                {effectiveMode === 'recovery' ? 'New password' : 'Password'}
              </label>
              {effectiveMode === 'signin' && (
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="text-xs font-medium text-[#454b46] hover:text-[#151916] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <div className="relative mt-1">
              <input
                id="auth-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete={
                  effectiveMode === 'signin' ? 'current-password' : 'new-password'
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="rv-input pr-10"
              />
              <button
                type="button"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                title={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex min-w-10 items-center justify-center px-3 text-[#696f68] hover:text-[#151916] cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>

            {(effectiveMode === 'signup' || effectiveMode === 'recovery') && (
              <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#696f68]">
                <li className="inline-flex items-center gap-1">
                  <Check
                    className={`h-3 w-3 ${hasMinLength ? 'text-[#144a37]' : 'text-[#9a9e96]'}`}
                    aria-hidden="true"
                  />
                  <span className={hasMinLength ? 'text-[#151916] font-medium' : ''}>
                    8+ characters
                  </span>
                </li>
                <li className="inline-flex items-center gap-1">
                  <Check
                    className={`h-3 w-3 ${
                      hasLetterAndNumber ? 'text-[#144a37]' : 'text-[#9a9e96]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className={hasLetterAndNumber ? 'text-[#151916] font-medium' : ''}>
                    Letters &amp; numbers recommended
                  </span>
                </li>
              </ul>
            )}
          </div>
        )}

        {effectiveMode === 'recovery' && (
          <div>
            <label
              htmlFor="auth-password-confirm"
              className="block text-xs font-medium text-[#151916]"
            >
              Confirm new password
            </label>
            <input
              id="auth-password-confirm"
              name="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              autoComplete="new-password"
              aria-invalid={!passwordsMatch}
              aria-describedby={!passwordsMatch ? 'auth-password-mismatch' : undefined}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="rv-input mt-1"
            />
            {!passwordsMatch && (
              <p id="auth-password-mismatch" className="mt-1 text-[11px] text-[#a11c36]">
                Passwords do not match yet.
              </p>
            )}
          </div>
        )}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={!isConfigured || (effectiveMode === 'recovery' && !passwordsMatch)}
          isLoading={isSubmitting}
          loadingText="Processing…"
          className="w-full"
        >
          {effectiveMode === 'signin'
            ? 'Sign in'
            : effectiveMode === 'signup'
              ? 'Create account'
              : effectiveMode === 'forgot'
                ? 'Send reset instructions'
                : 'Save new password'}
        </Button>

        {!isConfigured && (
          <p className="rounded-[4px] border border-[#e2dcd1] bg-[#f4f0e8] px-3.5 py-2.5 text-center text-xs leading-relaxed text-[#696f68]">
            Workspace authentication activates once your deployment identity provider is connected.
          </p>
        )}
      </form>

      <div className="mt-5 border-t border-[#ede8df] pt-4 text-center text-xs text-[#454b46]">
        {effectiveMode === 'signin' ? (
          <button
            type="button"
            onClick={() => switchMode('signup')}
            className="font-medium text-[#151916] underline underline-offset-4 hover:text-[#144a37] cursor-pointer"
          >
            Need an account? Register here
          </button>
        ) : (
          <button
            type="button"
            onClick={() => switchMode('signin')}
            className="font-medium text-[#151916] underline underline-offset-4 hover:text-[#144a37] cursor-pointer"
          >
            Already registered? Sign in instead
          </button>
        )}
      </div>
    </div>
  )
}
