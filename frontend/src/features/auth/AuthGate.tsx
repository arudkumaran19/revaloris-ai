import { AlertCircle, CheckCircle2, Lock } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { BrandMark } from '../../components/BrandMark'
import { TrustBadge, type TrustBadgeVariant } from '../../components/TrustBadge'
import { useAuth } from './authContextStore'

const PROVENANCE_ROWS: Array<{ variant: TrustBadgeVariant; meaning: string }> = [
  {
    variant: 'AI_EXTRACTED',
    meaning: 'Structured draft extracted from supplier notes; requires confirmation.',
  },
  {
    variant: 'SUPPLIER_DECLARED',
    meaning: 'Self-reported batch quantity or property; not independently tested.',
  },
  {
    variant: 'EVIDENCE_ATTACHED',
    meaning: 'Private supporting PDF or image uploaded; awaiting lab certification.',
  },
  {
    variant: 'LAB_VERIFIED',
    meaning: 'Measured method and result submitted by an accredited laboratory.',
  },
  {
    variant: 'PROVISIONAL',
    meaning: 'Passed eligibility gates with unverified critical specifications.',
  },
]

export function AuthGate() {
  const { signIn, signUp, isConfigured } = useAuth()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage(null)
    setStatusMessage(null)
    setSubmitting(true)
    try {
      if (mode === 'signin') {
        await signIn(email.trim(), password)
      } else {
        const msg = await signUp(email.trim(), password, fullName.trim())
        setStatusMessage(msg)
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Authentication failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center bg-[#f2f4f0] px-4 py-8 text-[#132a22] sm:py-12">
      <div className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-xl border border-[#d4ddd6] bg-white lg:grid-cols-12">
        <section className="flex flex-col justify-between space-y-6 bg-[#f7f9f6] p-6 sm:p-8 lg:col-span-7 lg:border-r lg:border-[#e0e8e2]">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-[#dfe6e0] pb-4">
            <div className="flex items-center gap-2.5">
              <BrandMark className="h-6 w-6 shrink-0" />
              <span className="text-lg font-bold tracking-tight text-[#132a22]">REVALORIS</span>
            </div>
            <span className="text-xs font-medium tracking-wide text-[#4a6258] uppercase">
              B2B Circular Materials Exchange
            </span>
          </div>

          <div className="space-y-3">
            <h1 className="text-2xl font-bold leading-tight text-[#132a22] sm:text-3xl">
              Evidence-backed by-product matching for industrial reuse
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-[#4a6258] sm:text-base">
              Register as a supplier, buyer, or accredited testing laboratory to exchange qualified
              agricultural and non-hazardous industrial residues with transparent provenance.
            </p>
          </div>

          <div className="space-y-3 border-t border-[#dfe6e0] pt-5">
            <h2 className="text-sm font-semibold text-[#132a22]">
              Separation of claims, drafts, and verification
            </h2>
            <p className="text-xs leading-relaxed text-[#4a6258] sm:text-sm">
              REVALORIS never equates supplier declarations or AI extraction drafts with laboratory
              certification. Every material attribute and match carries an explicit provenance state:
            </p>
            <dl className="divide-y divide-[#e6ece7] border-t border-[#e6ece7]">
              {PROVENANCE_ROWS.map((row) => (
                <div
                  key={row.variant}
                  className="flex flex-col gap-1.5 py-2.5 sm:grid sm:grid-cols-[260px_1fr] sm:items-center sm:gap-4"
                >
                  <dt className="shrink-0">
                    <TrustBadge variant={row.variant} />
                  </dt>
                  <dd className="text-xs leading-snug text-[#4a6258]">{row.meaning}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="flex flex-col justify-center bg-white p-6 sm:p-8 lg:col-span-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#185a3f]">
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>{mode === 'signin' ? 'Sign in to REVALORIS' : 'Create marketplace account'}</span>
          </div>

          {!isConfigured && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950"
            >
              Public Supabase settings (
              <code className="rounded bg-amber-100/80 px-1 py-0.5 font-mono text-[11px]">
                VITE_SUPABASE_URL
              </code>
              ,{' '}
              <code className="rounded bg-amber-100/80 px-1 py-0.5 font-mono text-[11px]">
                VITE_SUPABASE_ANON_KEY
              </code>
              ) are not configured in your environment. Add them to{' '}
              <code className="rounded bg-amber-100/80 px-1 py-0.5 font-mono text-[11px]">
                frontend/.env.local
              </code>{' '}
              to enable live sign-in against the FastAPI{' '}
              <code className="rounded bg-amber-100/80 px-1 py-0.5 font-mono text-[11px]">
                /api/v1
              </code>{' '}
              API.
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="auth-full-name"
                  className="block text-sm font-medium text-[#132a22]"
                >
                  Full name
                </label>
                <input
                  id="auth-full-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Kavinda Perera"
                  className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm text-[#132a22]"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-[#132a22]">
                Work email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                spellCheck={false}
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operations@company.lk"
                className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm text-[#132a22]"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-sm font-medium text-[#132a22]">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={8}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm text-[#132a22]"
              />
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            {statusMessage && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-md border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{statusMessage}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !isConfigured}
              className="rv-btn w-full rounded-md bg-[#185a3f] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#114430] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {submitting
                ? mode === 'signin'
                  ? 'Signing in...'
                  : 'Creating account...'
                : mode === 'signin'
                  ? 'Sign in'
                  : 'Create account'}
            </button>
          </form>

          <div className="mt-4 border-t border-[#e6ece7] pt-3 text-center text-sm text-[#4a6258]">
            {mode === 'signin' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('signup')
                  setErrorMessage(null)
                  setStatusMessage(null)
                }}
                className="inline-flex min-h-[44px] items-center justify-center rounded-md px-3 py-2 font-medium text-[#185a3f] underline-offset-2 hover:underline"
              >
                Need an account? Register here
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('signin')
                  setErrorMessage(null)
                  setStatusMessage(null)
                }}
                className="inline-flex min-h-[44px] items-center justify-center rounded-md px-3 py-2 font-medium text-[#185a3f] underline-offset-2 hover:underline"
              >
                Already registered? Sign in
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
