import { useState, type FormEvent } from 'react'
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Factory,
  FlaskConical,
  KeyRound,
  Leaf,
  PackageSearch,
  ShieldCheck,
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
    scope: 'Bio-silica extraction, industrial boiler fuel & lightweight masonry ash',
  },
  {
    title: 'Coconut Coir Pith & Fibre',
    categoryCode: 'AG_COCONUT_COIR',
    scope: 'Horticultural growing media, geotextiles & bio-composite reinforcement',
  },
  {
    title: 'Pineapple Agro-Processing Residue',
    categoryCode: 'AG_PINEAPPLE_PEEL',
    scope: 'Pectin recovery, bromelain extraction & controlled anaerobic feedstock',
  },
  {
    title: 'Kiln-Dry Sawmill Wood Shavings',
    categoryCode: 'IND_WOOD_SAWDUST',
    scope: 'Densified biomass pellets, particleboard & absorbent bedding',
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

  const [mode, setMode] = useState<AuthMode>(isPasswordRecovery ? 'recovery' : 'signin')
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
      {/* Sticky Enterprise Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#e3e7e3] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#164e36] text-white">
              <Leaf className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold tracking-tight text-[#14221d]">
              REVALORIS
            </span>
            <span className="hidden lg:inline-block whitespace-nowrap rounded-md border border-[#e3e7e3] bg-[#f7f8f6] px-2 py-0.5 text-[11px] font-medium text-[#5f7068]">
              B2B Circular Exchange
            </span>
          </div>

          <nav className="hidden lg:flex items-center gap-6 text-xs font-medium text-[#43534c]">
            <a href="#feedstocks" className="whitespace-nowrap hover:text-[#14221d]">
              Eligible feedstocks
            </a>
            <a href="#workflow" className="whitespace-nowrap hover:text-[#14221d]">
              How it works
            </a>
            <a href="#trust-tiers" className="whitespace-nowrap hover:text-[#14221d]">
              Trust model
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="whitespace-nowrap"
              onClick={() => switchMode('signin')}
            >
              Sign in
            </Button>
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
        {/* Split Hero + Access Portal */}
        <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            {/* Editorial Story + Real Photography Anchor */}
            <div className="space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#c7ddd0] bg-[#eaf2ee] px-3 py-1 text-xs font-medium text-[#164e36]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Verified circular by-product marketplace</span>
              </div>

              <div className="space-y-4">
                <h1 className="text-3xl font-semibold tracking-tight text-[#14221d] sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
                  Turn Resources Into Opportunities.
                </h1>
                <p className="max-w-xl text-base leading-relaxed text-[#43534c]">
                  REVALORIS connects industrial and agricultural suppliers, secondary-material
                  buyers, and accredited testing laboratories through deterministic technical
                  matching and strict evidence provenance.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="#workflow"
                  className="rv-btn inline-flex min-h-10 items-center gap-2 rounded-md border border-[#c7d1ca] bg-white px-4 py-2 text-sm font-medium text-[#14221d] hover:bg-[#f1f4f1]"
                >
                  <span>Explore workflow</span>
                  <ArrowRight className="h-4 w-4 text-[#5f7068]" aria-hidden="true" />
                </a>
                <a
                  href="#trust-tiers"
                  className="text-sm font-medium text-[#164e36] hover:underline"
                >
                  Inspect verification rules
                </a>
              </div>

              {/* Authentic Agricultural Landscape Photograph */}
              <figure className="overflow-hidden rounded-xl border border-[#e3e7e3] bg-white shadow-xs">
                <div className="relative aspect-[16/9] overflow-hidden bg-[#eaefeb]">
                  <img
                    src="/images/hero-agriculture.jpg"
                    alt="Terraced agricultural cropland representing upstream crop cultivation and regional biomass supply chains"
                    loading="eager"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#14221d]/85 via-[#14221d]/25 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 text-white">
                    <p className="text-xs font-medium uppercase tracking-wider text-white/80">
                      Non-hazardous biomass &amp; process residues
                    </p>
                    <p className="mt-0.5 text-sm font-medium">
                      Structured material passports backed by accredited testing — never inferred
                      safety or fabricated climate claims.
                    </p>
                  </div>
                </div>
                <figcaption className="flex items-center justify-between border-t border-[#e3e7e3] bg-[#fafbf9] px-4 py-2 text-[11px] text-[#5f7068]">
                  <span>Regional agricultural feedstock supply ecosystem</span>
                  <span>Photo: Jialiang Gao · CC BY-SA 3.0</span>
                </figcaption>
              </figure>
            </div>

            {/* Right Column: Enterprise Auth Portal */}
            <div className="lg:col-span-5">
              <div className="rv-card p-6 sm:p-8 shadow-sm">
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
                      directly with Supabase.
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
                        type="text"
                        required
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Nimal Perera"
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
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="operator@organisation.com"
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
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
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
                    loadingText="Processing..."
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

              {/* Four Platform Roles Quick Reference */}
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {[
                  {
                    icon: <Factory className="h-4 w-4 text-[#164e36]" aria-hidden="true" />,
                    role: 'Suppliers',
                    text: 'Publish drafts & passports',
                  },
                  {
                    icon: <PackageSearch className="h-4 w-4 text-[#164e36]" aria-hidden="true" />,
                    role: 'Buyers',
                    text: 'Deterministic spec match',
                  },
                  {
                    icon: <FlaskConical className="h-4 w-4 text-[#164e36]" aria-hidden="true" />,
                    role: 'Laboratories',
                    text: 'Append-only ISO test logs',
                  },
                  {
                    icon: <Building2 className="h-4 w-4 text-[#164e36]" aria-hidden="true" />,
                    role: 'Governance',
                    text: 'RBAC & audit moderation',
                  },
                ].map((item) => (
                  <div
                    key={item.role}
                    className="flex items-start gap-2.5 rounded-lg border border-[#e3e7e3] bg-white p-3"
                  >
                    <div className="mt-0.5 rounded-md bg-[#eaf2ee] p-1.5">{item.icon}</div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#14221d]">{item.role}</p>
                      <p className="text-[11px] leading-snug text-[#5f7068]">{item.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Authentic Feedstock Photography Grid */}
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
                    <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#5f7068]">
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

        {/* Trust Architecture & Laboratory Evidence Section */}
        <section id="trust-tiers" className="border-t border-[#e3e7e3] bg-[#f7f8f6] py-12">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="space-y-5 lg:col-span-7">
                <div>
                  <h2 className="text-xl font-semibold tracking-tight text-[#14221d]">
                    Separation of claims, drafts, and verification
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#43534c]">
                    REVALORIS never conflates unverified supplier claims or Gemini document parsing
                    with accredited physical testing. Unknown critical attributes trigger a{' '}
                    <span className="font-semibold text-[#8c5008]">Provisional</span> status rather
                    than automatic approval.
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="rv-card flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="shrink-0">
                      <TrustBadge variant="SUPPLIER_DECLARED" />
                    </div>
                    <p className="text-xs leading-relaxed text-[#43534c] sm:text-right">
                      Originating commercial declarations submitted by verified supplier accounts.
                    </p>
                  </div>
                  <div className="rv-card flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="shrink-0">
                      <TrustBadge variant="AI_EXTRACTED" />
                    </div>
                    <p className="text-xs leading-relaxed text-[#43534c] sm:text-right">
                      Draft attributes extracted from brochures or COAs for human review — never
                      auto-verified.
                    </p>
                  </div>
                  <div className="rv-card flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="shrink-0">
                      <TrustBadge variant="LAB_VERIFIED" />
                    </div>
                    <p className="text-xs leading-relaxed text-[#43534c] sm:text-right">
                      Method-attributed physical measurements appended strictly by accredited
                      laboratories.
                    </p>
                  </div>
                </div>
              </div>

              <div id="workflow" className="lg:col-span-5">
                <figure className="overflow-hidden rounded-xl border border-[#e3e7e3] bg-white shadow-xs">
                  <div className="aspect-[16/10] overflow-hidden bg-[#eaefeb]">
                    <img
                      src="/images/lab-testing.jpg"
                      alt="Analytical chromatography instrumentation inside an accredited testing laboratory"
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
                      Deterministic weighted matching evaluates purity, technical compliance, volume,
                      logistics proximity, economics, and source verification without black-box
                      LLM scoring.
                    </p>
                    <p className="pt-1 text-[11px] text-[#5f7068]">Photo: Martin Schaier · CC BY 4.0</p>
                  </figcaption>
                </figure>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#e3e7e3] bg-white py-6 text-xs text-[#5f7068]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p className="font-medium text-[#14221d]">
            REVALORIS Circular Materials Marketplace
          </p>
          <p>
            FastAPI Modular Monolith · Deterministic Matching · Photography via Wikimedia Commons
            (CC BY-SA / CC BY / GFDL)
          </p>
        </div>
      </footer>
    </div>
  )
}
