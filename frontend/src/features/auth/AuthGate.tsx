import { AlertCircle, CheckCircle2, Lock } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { TrustBadge } from '../../components/TrustBadge'
import { useAuth } from './authContextStore'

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
    <main className="min-h-screen bg-[#f3f5f1] px-4 py-10 text-[#132a22]">
      <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-12 lg:items-start">
        <section className="space-y-6 rounded-xl border border-[#d4ddd6] bg-white p-8 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#e6ece7] pb-4">
            <span className="text-xl font-bold tracking-tight text-[#132a22]">REVALORIS</span>
            <span className="text-sm text-[#4a6258]">B2B Circular Materials Exchange</span>
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl font-bold tracking-tight text-[#132a22]">
              Evidence-backed by-product matching for industrial reuse
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[#4a6258]">
              Register as a supplier, buyer, or accredited testing laboratory to exchange qualified
              agricultural and non-hazardous industrial residues with transparent provenance.
            </p>
          </div>

          <div className="space-y-3 rounded-lg border border-[#e0e8e2] bg-[#f8faf8] p-5">
            <h2 className="text-sm font-semibold text-[#132a22]">
              Separation of claims, drafts, and verification
            </h2>
            <p className="text-sm leading-relaxed text-[#4a6258]">
              REVALORIS never equates supplier declarations or AI extraction drafts with laboratory
              certification. Every material attribute and match carries an explicit provenance state:
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <TrustBadge variant="AI_EXTRACTED" />
              <TrustBadge variant="SUPPLIER_DECLARED" />
              <TrustBadge variant="EVIDENCE_ATTACHED" />
              <TrustBadge variant="LAB_VERIFIED" />
              <TrustBadge variant="PROVISIONAL" />
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-[#d4ddd6] bg-white p-8 lg:col-span-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#185a3f]">
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>{mode === 'signin' ? 'Sign in to REVALORIS' : 'Create marketplace account'}</span>
          </div>

          {!isConfigured && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950"
            >
              Public Supabase settings (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) are not
              configured in your environment. Add them to `frontend/.env.local` to enable live
              sign-in against FastAPI `/api/v1`.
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
              className="w-full rounded-md bg-[#185a3f] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#114430] disabled:cursor-not-allowed disabled:opacity-55"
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

          <div className="mt-5 border-t border-[#e6ece7] pt-4 text-center text-sm text-[#4a6258]">
            {mode === 'signin' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('signup')
                  setErrorMessage(null)
                  setStatusMessage(null)
                }}
                className="font-medium text-[#185a3f] underline-offset-2 hover:underline"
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
                className="font-medium text-[#185a3f] underline-offset-2 hover:underline"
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
