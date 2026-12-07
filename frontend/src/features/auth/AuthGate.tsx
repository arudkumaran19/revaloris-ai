import { useState, type FormEvent } from 'react'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Leaf,
} from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { MaterialImage } from '../../components/ui/MaterialImage'
import { TrustBadge } from '../../components/TrustBadge'
import { useAuth } from './authContextStore'

type AuthMode = 'signin' | 'signup' | 'forgot' | 'recovery'

const FEEDSTOCK_SHOWCASE = [
  {
    title: 'Rice Husk Silica Feedstock',
    categoryCode: 'AG_RICE_HUSK',
    scope: 'Bio-silica extraction, industrial boiler fuel & lightweight masonry ash.',
  },
  {
    title: 'Coconut Coir Pith & Fibre',
    categoryCode: 'AG_COCONUT_COIR',
    scope: 'Horticultural growing media, geotextiles & bio-composite reinforcement.',
  },
  {
    title: 'Pineapple Agro-Processing Residue',
    categoryCode: 'AG_PINEAPPLE_PEEL',
    scope: 'Pectin recovery, bromelain extraction & controlled anaerobic feedstock.',
  },
  {
    title: 'Kiln-Dry Sawmill Wood Shavings',
    categoryCode: 'IND_WOOD_SAWDUST',
    scope: 'Densified biomass pellets, particleboard & absorbent bedding.',
  },
] as const

export function AuthGate() {
  const {
    signIn,
    signUp,
    requestPasswordReset,
    completePasswordRecovery,
    cancelPasswordRecovery,
    isConfigured,
    isPasswordRecovery,
  } = useAuth()

  const [mode, setMode] = useState<AuthMode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [infoMessage, setInfoMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const effectiveMode: AuthMode = isPasswordRecovery ? 'recovery' : mode

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode)
    setErrorMessage(null)
    setInfoMessage(null)
    if (nextMode !== 'recovery' && isPasswordRecovery && cancelPasswordRecovery) {
      cancelPasswordRecovery()
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage(null)
    setInfoMessage(null)
    setIsSubmitting(true)

    try {
      if (effectiveMode === 'signin') {
        await signIn(email.trim(), password)
      } else if (effectiveMode === 'signup') {
        const message = await signUp(email.trim(), password, fullName.trim())
        setInfoMessage(message)
      } else if (effectiveMode === 'forgot') {
        if (!requestPasswordReset) {
          throw new Error('Password reset is unavailable in this environment.')
        }
        const message = await requestPasswordReset(email.trim())
        setInfoMessage(message)
      } else {
        if (password !== confirmPassword) {
          throw new Error('New password and confirmation do not match.')
        }
        if (!completePasswordRecovery) {
          throw new Error('Password recovery is unavailable in this environment.')
        }
        const message = await completePasswordRecovery(password)
        setInfoMessage(message)
        setPassword('')
        setConfirmPassword('')
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Authentication failed')
    } finally {
      setIsSubmitting(false)
    }
  }

  const formHeading =
    effectiveMode === 'signin'
      ? 'Sign in to workspace'
      : effectiveMode === 'signup'
        ? 'Register organisation member'
        : effectiveMode === 'forgot'
          ? 'Reset account password'
          : 'Set a new password'

  const formSubtitle =
    effectiveMode === 'signin'
      ? 'Authenticated sessions validate roles server-side via Supabase JWT.'
      : effectiveMode === 'signup'
        ? 'Creates a verified browser identity; business membership and RBAC require onboarding.'
        : effectiveMode === 'forgot'
          ? 'Enter your registered email address to receive a time-limited recovery link.'
          : 'Choose a strong password (minimum 8 characters) to complete account recovery.'

  return (
    <div className="min-h-screen bg-[#f7f8f6] text-[#14221d]">
      {/* Quiet Top Bar: brand + nav links + 1 quiet action + 1 primary CTA */}
      <header className="sticky top-0 z-30 border-b border-[#e3e7e3] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#164e36] text-white">
              <Leaf className="h-4 w-4" aria-hidden="true" />
            </span>
            <span translate="no" className="text-sm font-semibold tracking-tight text-[#14221d]">
              REVALORIS
            </span>
          </div>

          <nav className="hidden lg:flex items-center gap-6 text-xs font-medium text-[#43534c]">
            <a href="#feedstocks" className="whitespace-nowrap hover:text-[#14221d]">
              Eligible feedstocks
            </a>
            <a href="#trust-tiers" className="whitespace-nowrap hover:text-[#14221d]">
              Trust model
            </a>
            <a href="#workflow" className="whitespace-nowrap hover:text-[#14221d]">
              Verification workflow
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-4">
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className="whitespace-nowrap text-xs font-medium text-[#43534c] hover:text-[#14221d] cursor-pointer"
            >
              Sign in
            </button>
            <Button
              variant="primary"
              size="sm"
              className="whitespace-nowrap"
              onClick={() => switchMode('signup')}
            >
              Create account
            </Button>
          </div>
        </div>
      </header>

      <main>
        {/* Asymmetric Hero + Clean Access Portal */}
        <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            <div className="space-y-6 lg:col-span-7">
              <div className="space-y-4">
                <h1 className="text-3xl font-semibold tracking-[-0.025em] text-[#14221d] sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
                  Turn Resources Into Opportunities.
                </h1>
                <p className="max-w-[58ch] text-base leading-relaxed text-[#43534c]">
                  REVALORIS connects industrial and agricultural suppliers, secondary-material
                  buyers, and accredited laboratories through deterministic compatibility matching
                  and explicit laboratory evidence provenance.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <a
                  href="#feedstocks"
                  className="rv-btn inline-flex min-h-10 items-center gap-2 rounded-md border border-[#c7d1ca] bg-white px-4 py-2 text-sm font-medium text-[#14221d] hover:bg-[#f1f4f1]"
                >
                  <span>Inspect eligible feedstocks</span>
                  <ArrowRight className="h-4 w-4 text-[#5f7068]" aria-hidden="true" />
                </a>
                <a
                  href="#trust-tiers"
                  className="text-sm font-medium text-[#164e36] hover:underline"
                >
                  How verification works
                </a>
              </div>

              {/* Clean, Unobstructed Real Landscape Photography (No Text Over Photo) */}
              <figure className="overflow-hidden rounded-xl border border-[#e3e7e3] bg-white">
                <div className="aspect-[16/9] overflow-hidden bg-[#eaefeb]">
                  <img
                    src="/images/hero-agriculture.jpg"
                    alt="Terraced agricultural cropland representing regional biomass cultivation and feedstock recovery"
                    width={1400}
                    height={906}
                    loading="eager"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </div>
                <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e3e7e3] bg-[#fafbf9] px-4 py-2.5 text-xs text-[#5f7068]">
                  <span>
                    Agricultural and non-hazardous industrial by-product feedstock supply chains
                  </span>
                  <span className="font-mono text-[11px]">Jialiang Gao · CC BY-SA 3.0</span>
                </figcaption>
              </figure>
            </div>

            {/* Split Workspace Portal */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rv-card p-6 sm:p-7">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-semibold text-[#14221d]">{formHeading}</h2>
                    {effectiveMode === 'recovery' && (
                      <KeyRound className="h-4 w-4 text-[#164e36]" aria-hidden="true" />
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-[#5f7068]">{formSubtitle}</p>
                </div>

                {!isConfigured && (
                  <div
                    role="alert"
                    className="mt-4 rounded-lg border border-[#f0d2a2] bg-[#fef7ec] p-3.5 text-xs text-[#8c5008]"
                  >
                    <p className="font-semibold">Browser Auth Configuration Missing</p>
                    <p className="mt-1 leading-relaxed">
                      Define <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                      <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> to authenticate
                      with Supabase.
                    </p>
                  </div>
                )}

                {errorMessage && (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2 rounded-lg border border-[#fecdd3] bg-[#fff1f2] p-3 text-xs text-[#881337]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#9f1239]" aria-hidden="true" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {infoMessage && (
                  <div
                    role="status"
                    className="mt-4 flex items-start gap-2 rounded-lg border border-[#b8dac6] bg-[#ecf6f0] p-3 text-xs text-[#145338]"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#164e36]" aria-hidden="true" />
                    <span>{infoMessage}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                  {effectiveMode === 'signup' && (
                    <div>
                      <label htmlFor="auth-fullname" className="block text-xs font-medium text-[#14221d]">
                        Full name
                      </label>
                      <input
                        id="auth-fullname"
                        name="fullName"
                        type="text"
                        required
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Nimal Perera…"
                        className="rv-input mt-1"
                      />
                    </div>
                  )}

                  {(effectiveMode === 'signin' ||
                    effectiveMode === 'signup' ||
                    effectiveMode === 'forgot') && (
                    <div>
                      <label htmlFor="auth-email" className="block text-xs font-medium text-[#14221d]">
                        Work email
                      </label>
                      <input
                        id="auth-email"
                        name="email"
                        type="email"
                        required
                        spellCheck={false}
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="operator@organisation.com…"
                        className="rv-input mt-1"
                      />
                    </div>
                  )}

                  {(effectiveMode === 'signin' ||
                    effectiveMode === 'signup' ||
                    effectiveMode === 'recovery') && (
                    <div>
                      <div className="flex items-center justify-between">
                        <label htmlFor="auth-password" className="block text-xs font-medium text-[#14221d]">
                          {effectiveMode === 'recovery' ? 'New password' : 'Password'}
                        </label>
                        {effectiveMode === 'signin' && (
                          <button
                            type="button"
                            onClick={() => switchMode('forgot')}
                            className="text-xs font-medium text-[#164e36] hover:underline cursor-pointer"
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
                          placeholder="Minimum 8 characters…"
                          className="rv-input pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute inset-y-0 right-0 flex items-center px-3 text-[#5f7068] hover:text-[#14221d] cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {effectiveMode === 'recovery' && (
                    <div>
                      <label htmlFor="auth-password-confirm" className="block text-xs font-medium text-[#14221d]">
                        Confirm new password
                      </label>
                      <input
                        id="auth-password-confirm"
                        name="confirmPassword"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password…"
                        className="rv-input mt-1"
                      />
                    </div>
                  )}

                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    disabled={!isConfigured}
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
                </form>

                <div className="mt-5 border-t border-[#eef1ee] pt-4 text-center text-xs text-[#43534c]">
                  {effectiveMode === 'signin' ? (
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className="font-medium text-[#164e36] hover:underline cursor-pointer"
                    >
                      Need an account? Register here
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => switchMode('signin')}
                      className="font-medium text-[#164e36] hover:underline cursor-pointer"
                    >
                      Already registered? Sign in instead
                    </button>
                  )}
                </div>
              </div>

              <dl className="rv-card grid grid-cols-2 gap-x-4 gap-y-2.5 p-4 text-xs">
                <div>
                  <dt className="font-medium text-[#14221d]">Suppliers</dt>
                  <dd className="text-[#5f7068]">Material drafts &amp; COAs</dd>
                </div>
                <div>
                  <dt className="font-medium text-[#14221d]">Industrial buyers</dt>
                  <dd className="text-[#5f7068]">Deterministic matching</dd>
                </div>
                <div>
                  <dt className="font-medium text-[#14221d]">Testing laboratories</dt>
                  <dd className="text-[#5f7068]">ISO-attributed results</dd>
                </div>
                <div>
                  <dt className="font-medium text-[#14221d]">Governance</dt>
                  <dd className="text-[#5f7068]">RBAC &amp; audit logs</dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        {/* Eligible Feedstocks Gallery */}
        <section id="feedstocks" className="border-t border-[#e3e7e3] bg-white py-12">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="max-w-2xl">
              <h2 className="text-xl font-semibold tracking-tight text-[#14221d]">
                Eligible agricultural &amp; non-hazardous industrial streams
              </h2>
              <p className="mt-1.5 text-sm text-[#43534c]">
                Initial taxonomy scope covers documented biomass and mill residues. Hazardous,
                medical, radioactive, and controlled chemical materials are excluded.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {FEEDSTOCK_SHOWCASE.map((item) => (
                <article
                  key={item.categoryCode}
                  className="group rv-interactive-card overflow-hidden rounded-xl border border-[#e3e7e3] bg-[#fafbf9]"
                >
                  <MaterialImage title={item.title} categoryCode={item.categoryCode} />
                  <div className="p-4 space-y-1.5">
                    <span className="font-mono text-[11px] text-[#5f7068]">
                      {item.categoryCode}
                    </span>
                    <h3 className="text-sm font-semibold text-[#14221d]">{item.title}</h3>
                    <p className="text-xs leading-relaxed text-[#43534c]">{item.scope}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Trust Architecture & Laboratory Verification */}
        <section id="trust-tiers" className="border-t border-[#e3e7e3] bg-[#f7f8f6] py-12">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="space-y-5 lg:col-span-7">
                <div>
                  <h2 className="text-xl font-semibold tracking-tight text-[#14221d]">
                    Separation of claims, drafts, and verification
                  </h2>
                  <p className="mt-1.5 max-w-[62ch] text-sm leading-relaxed text-[#43534c]">
                    REVALORIS never conflates unverified supplier claims or document extraction with
                    accredited physical testing. Unknown critical attributes trigger a{' '}
                    <span className="font-semibold text-[#8c5008]">Provisional</span> status rather
                    than automatic approval.
                  </p>
                </div>

                <div className="divide-y divide-[#e3e7e3] rounded-xl border border-[#e3e7e3] bg-white">
                  <div className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="shrink-0">
                      <TrustBadge variant="SUPPLIER_DECLARED" />
                    </div>
                    <p className="text-xs leading-relaxed text-[#43534c] sm:text-right">
                      Commercial declarations entered by verified suppliers.
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="shrink-0">
                      <TrustBadge variant="AI_EXTRACTED" />
                    </div>
                    <p className="text-xs leading-relaxed text-[#43534c] sm:text-right">
                      Draft fields extracted from COAs for manual confirmation.
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="shrink-0">
                      <TrustBadge variant="LAB_VERIFIED" />
                    </div>
                    <p className="text-xs leading-relaxed text-[#43534c] sm:text-right">
                      Method-attributed physical measurements from accredited labs.
                    </p>
                  </div>
                </div>
              </div>

              <div id="workflow" className="lg:col-span-5">
                <figure className="overflow-hidden rounded-xl border border-[#e3e7e3] bg-white">
                  <div className="aspect-[16/10] overflow-hidden bg-[#eaefeb]">
                    <img
                      src="/images/lab-testing.jpg"
                      alt="Analytical chromatography instrumentation inside an accredited testing laboratory"
                      width={1200}
                      height={642}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <figcaption className="border-t border-[#e3e7e3] p-4 space-y-1">
                    <p className="text-xs font-semibold text-[#14221d]">
                      Method-attributed analytical verification
                    </p>
                    <p className="text-xs leading-relaxed text-[#43534c]">
                      Weighted deterministic scoring evaluates process fit, quality, volume,
                      logistics proximity, economics, and source verification without black-box LLM
                      scoring.
                    </p>
                    <p className="pt-1 font-mono text-[11px] text-[#5f7068]">
                      Martin Schaier · CC BY 4.0
                    </p>
                  </figcaption>
                </figure>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#e3e7e3] bg-white py-6 text-xs text-[#5f7068]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p className="font-medium text-[#14221d]">REVALORIS Circular Materials Marketplace</p>
          <p>FastAPI Modular Monolith · Deterministic Matching · Photography via Wikimedia Commons</p>
        </div>
      </footer>
    </div>
  )
}
