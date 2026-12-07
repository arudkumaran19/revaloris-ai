import { useState, type FormEvent } from 'react'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Leaf,
  Menu,
  X,
} from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { MaterialImage } from '../../components/ui/MaterialImage'
import { TrustBadge } from '../../components/TrustBadge'
import { useAuth } from './authContextStore'

type AuthMode = 'signin' | 'signup' | 'forgot' | 'recovery'

const FEEDSTOCK_SHOWCASE = [
  {
    title: 'Rice Husk',
    categoryCode: 'AG_RICE_HUSK',
    origin: 'Rice milling residue',
    scope: 'Clean dry hulls for industrial boiler fuel, bio-silica ash, and lightweight masonry.',
  },
  {
    title: 'Coconut Coir & Pith',
    categoryCode: 'AG_COCONUT_COIR',
    origin: 'Coconut fibre processing',
    scope: 'Fibrous coir dust and pith for horticultural growing media, erosion mats, and composites.',
  },
  {
    title: 'Pineapple Processing Peel',
    categoryCode: 'AG_PINEAPPLE_PEEL',
    origin: 'Fruit canning residue',
    scope: 'High-moisture fruit peels suited for pectin recovery, enzyme extraction, and biogas.',
  },
  {
    title: 'Dry Mill Sawdust',
    categoryCode: 'IND_WOOD_SAWDUST',
    origin: 'Timber carpentry mills',
    scope: 'Untreated wood shavings for densified biomass pellets, particleboard, and absorbents.',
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
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [infoMessage, setInfoMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const effectiveMode: AuthMode = isPasswordRecovery ? 'recovery' : mode

  function switchMode(nextMode: AuthMode, scrollToPortal = false) {
    setMode(nextMode)
    setErrorMessage(null)
    setInfoMessage(null)
    setMobileNavOpen(false)
    if (nextMode !== 'recovery' && isPasswordRecovery && cancelPasswordRecovery) {
      cancelPasswordRecovery()
    }
    if (scrollToPortal && typeof document !== 'undefined') {
      document.getElementById('portal')?.scrollIntoView({ behavior: 'smooth' })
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
          throw new Error('Password reset is unavailable right now.')
        }
        const message = await requestPasswordReset(email.trim())
        setInfoMessage(message)
      } else {
        if (password !== confirmPassword) {
          throw new Error('New password and confirmation do not match.')
        }
        if (!completePasswordRecovery) {
          throw new Error('Password recovery is unavailable right now.')
        }
        const message = await completePasswordRecovery(password)
        setInfoMessage(message)
        setPassword('')
        setConfirmPassword('')
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to complete sign-in.')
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
      ? 'Access your organisation workspace to manage listings, requirements, and lab tests.'
      : effectiveMode === 'signup'
        ? 'Register your personal account first, then complete organisation verification after sign-in.'
        : effectiveMode === 'forgot'
          ? 'Enter your email address and we will send a password reset link.'
          : 'Enter a new password of at least 8 characters to finish recovery.'

  return (
    <div className="flex min-h-screen flex-col bg-[#f7f8f6] text-[#14221d]">
      {/* Enterprise Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#1f4434] bg-[#0f2e21] text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a href="#top" className="flex items-center gap-2.5 text-white">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1d5e42] text-white">
              <Leaf className="h-4 w-4" aria-hidden="true" />
            </span>
            <span translate="no" className="text-base font-semibold tracking-tight">
              REVALORIS
            </span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#d4e3da]"
          >
            <a href="#how-it-works" className="whitespace-nowrap hover:text-white">
              How it works
            </a>
            <a href="#feedstocks" className="whitespace-nowrap hover:text-white">
              Feedstocks
            </a>
            <a href="#trust-tiers" className="whitespace-nowrap hover:text-white">
              Trust &amp; verification
            </a>
            <a href="#portal" className="whitespace-nowrap hover:text-white">
              Workspace access
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-4">
            <button
              type="button"
              onClick={() => switchMode('signin', true)}
              className="whitespace-nowrap text-sm font-medium text-[#d4e3da] hover:text-white cursor-pointer"
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup', true)}
              className="rv-btn whitespace-nowrap rounded-md bg-white px-4 py-2 text-sm font-medium text-[#0f2e21] hover:bg-[#eef4f0] cursor-pointer"
            >
              Get started
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="flex h-10 w-10 items-center justify-center rounded-md border border-[#295542] text-white md:hidden cursor-pointer"
          >
            {mobileNavOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {mobileNavOpen && (
          <div className="border-t border-[#1f4434] bg-[#0f2e21] px-4 py-4 md:hidden">
            <nav className="flex flex-col gap-3 text-sm font-medium text-[#d4e3da]">
              <a
                href="#how-it-works"
                onClick={() => setMobileNavOpen(false)}
                className="py-1 hover:text-white"
              >
                How it works
              </a>
              <a
                href="#feedstocks"
                onClick={() => setMobileNavOpen(false)}
                className="py-1 hover:text-white"
              >
                Feedstocks
              </a>
              <a
                href="#trust-tiers"
                onClick={() => setMobileNavOpen(false)}
                className="py-1 hover:text-white"
              >
                Trust &amp; verification
              </a>
              <div className="mt-2 flex items-center gap-3 border-t border-[#1f4434] pt-3">
                <button
                  type="button"
                  onClick={() => switchMode('signin', true)}
                  className="flex-1 rounded-md border border-[#2f5d49] py-2 text-center text-sm font-medium text-white cursor-pointer"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signup', true)}
                  className="flex-1 rounded-md bg-white py-2 text-center text-sm font-medium text-[#0f2e21] cursor-pointer"
                >
                  Get started
                </button>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main id="top" className="flex-1">
        {/* Deep Forest Editorial Hero */}
        <section className="bg-[#0f2e21] text-white">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
              <div className="space-y-6 lg:col-span-6">
                <h1 className="text-3xl font-semibold tracking-[-0.025em] text-white sm:text-4xl lg:text-[44px] lg:leading-[1.1]">
                  Turn Resources Into Opportunities.
                </h1>
                <p className="max-w-[54ch] text-base leading-relaxed text-[#d4e3da]">
                  A circular materials marketplace built for agro-processors, industrial
                  manufacturers, and accredited testing laboratories. Source reliable secondary
                  feedstocks backed by documented quality tests rather than unverified claims.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <button
                    type="button"
                    onClick={() => switchMode('signup', true)}
                    className="rv-btn inline-flex min-h-11 items-center gap-2 rounded-md bg-[#d8a14a] px-5 py-2.5 text-sm font-semibold text-[#14221d] hover:bg-[#e3b15e] cursor-pointer"
                  >
                    <span>Join the platform</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <a
                    href="#how-it-works"
                    className="rv-btn inline-flex min-h-11 items-center rounded-md border border-[#2f5d49] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#163d2c]"
                  >
                    How it works
                  </a>
                </div>
              </div>

              <div className="lg:col-span-6">
                <figure className="overflow-hidden rounded-xl border border-[#244c3b] bg-[#143728]">
                  <div className="aspect-[16/10] overflow-hidden">
                    <img
                      src="/images/hero-agriculture.jpg"
                      alt="Green highland plantation in Sri Lanka supplying renewable agricultural biomass streams"
                      width={1600}
                      height={1200}
                      loading="eager"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <figcaption className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs text-[#b9cec2]">
                    <span>Regional agricultural supply chains across South Asia</span>
                    <span>Photo: Bernard Gagnon</span>
                  </figcaption>
                </figure>
              </div>
            </div>
          </div>
        </section>

        {/* Three-Step Operational Process */}
        <section id="how-it-works" className="border-b border-[#e3e7e3] bg-white py-12 lg:py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold tracking-tight text-[#14221d]">
                Built for physical materials trade
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#43534c]">
                Every step separates commercial declarations from independent laboratory
                measurements so buyers evaluate real industrial fitness before committing volume.
              </p>
            </div>

            <div className="grid gap-8 border-t border-[#e3e7e3] pt-8 md:grid-cols-3">
              <div className="space-y-2">
                <span className="font-mono text-xs font-medium text-[#164e36]">01</span>
                <h3 className="text-base font-semibold text-[#14221d]">
                  Document material streams
                </h3>
                <p className="text-sm leading-relaxed text-[#43534c]">
                  Mills and generators list recurring agricultural or timber residues with storage
                  conditions, monthly availability, and handling notes.
                </p>
              </div>

              <div className="space-y-2">
                <span className="font-mono text-xs font-medium text-[#164e36]">02</span>
                <h3 className="text-base font-semibold text-[#14221d]">
                  Verify specifications independently
                </h3>
                <p className="text-sm leading-relaxed text-[#43534c]">
                  Accredited laboratories record physical moisture, ash, and calorific test results
                  directly against material passports alongside prior supplier notes.
                </p>
              </div>

              <div className="space-y-2">
                <span className="font-mono text-xs font-medium text-[#164e36]">03</span>
                <h3 className="text-base font-semibold text-[#14221d]">
                  Match buyers and track samples
                </h3>
                <p className="text-sm leading-relaxed text-[#43534c]">
                  Industrial buyers compare ranked supplier options, request physical samples, and
                  record completed commercial agreements in one auditable workflow.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Authentic Feedstock Photography Grid */}
        <section id="feedstocks" className="py-12 lg:py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <h2 className="text-2xl font-semibold tracking-tight text-[#14221d]">
                  Eligible industrial &amp; agricultural streams
                </h2>
                <p className="mt-2 text-sm text-[#43534c]">
                  Focused strictly on documented non-hazardous biomass and mill by-products.
                  Hazardous, medical, and restricted chemical waste are excluded.
                </p>
              </div>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {FEEDSTOCK_SHOWCASE.map((item) => (
                <article
                  key={item.categoryCode}
                  className="group rv-interactive-card overflow-hidden rounded-xl border border-[#e3e7e3] bg-white"
                >
                  <MaterialImage title={item.title} categoryCode={item.categoryCode} />
                  <div className="p-4 space-y-1.5">
                    <p className="text-xs font-medium text-[#5f7068]">{item.origin}</p>
                    <h3 className="text-base font-semibold text-[#14221d]">{item.title}</h3>
                    <p className="text-xs leading-relaxed text-[#43534c]">{item.scope}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Trust Architecture & Laboratory Evidence */}
        <section id="trust-tiers" className="border-y border-[#e3e7e3] bg-white py-12 lg:py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
              <div className="space-y-5 lg:col-span-7">
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight text-[#14221d]">
                    Separation of claims, drafts, and verification
                  </h2>
                  <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-[#43534c]">
                    A supplier claim is never treated as a laboratory certificate. When critical
                    specifications are missing, matches remain{' '}
                    <span className="font-semibold text-[#8c5008]">Provisional</span> until verified.
                  </p>
                </div>

                <div className="divide-y divide-[#e3e7e3] rounded-xl border border-[#e3e7e3] bg-[#fafbf9]">
                  <div className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="shrink-0">
                      <TrustBadge variant="SUPPLIER_DECLARED" />
                    </div>
                    <p className="text-xs text-[#43534c] sm:text-right">
                      Commercial information entered directly by the supplier organisation.
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="shrink-0">
                      <TrustBadge variant="AI_EXTRACTED" />
                    </div>
                    <p className="text-xs text-[#43534c] sm:text-right">
                      Automated draft fields extracted from documents for human review.
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="shrink-0">
                      <TrustBadge variant="LAB_VERIFIED" />
                    </div>
                    <p className="text-xs text-[#43534c] sm:text-right">
                      Physical measurements submitted by an accredited testing laboratory.
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                <figure className="overflow-hidden rounded-xl border border-[#e3e7e3] bg-[#fafbf9]">
                  <div className="aspect-[16/10] overflow-hidden">
                    <img
                      src="/images/lab-testing.jpg"
                      alt="Analytical testing vials and laboratory instrumentation used for material verification"
                      width={1200}
                      height={642}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <figcaption className="border-t border-[#e3e7e3] p-4 space-y-1">
                    <p className="text-sm font-semibold text-[#14221d]">
                      Traceable laboratory accreditation
                    </p>
                    <p className="text-xs leading-relaxed text-[#43534c]">
                      Approved laboratories submit method-specific physical test records without
                      overwriting historical declarations.
                    </p>
                    <p className="pt-1 text-[11px] text-[#5f7068]">Photo: Martin Schaier · CC BY 4.0</p>
                  </figcaption>
                </figure>
              </div>
            </div>
          </div>
        </section>

        {/* Clean Split Workspace Sign-In & Registration Portal */}
        <section id="portal" className="py-12 lg:py-16">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <div className="overflow-hidden rounded-2xl border border-[#d6ded8] bg-white grid lg:grid-cols-12">
              <div className="flex flex-col justify-between bg-[#0f2e21] p-7 sm:p-9 text-white lg:col-span-5">
                <div className="space-y-4">
                  <h2 className="text-xl font-semibold tracking-tight text-white">
                    Workspace portal
                  </h2>
                  <p className="text-sm leading-relaxed text-[#d4e3da]">
                    Sign in to publish material passports, evaluate buyer requirements, manage lab
                    requests, or oversee compliance approvals.
                  </p>
                </div>

                <dl className="mt-8 space-y-3 border-t border-[#244c3b] pt-6 text-xs">
                  <div>
                    <dt className="font-semibold text-white">Suppliers &amp; mills</dt>
                    <dd className="text-[#b9cec2]">Publish available feedstock &amp; sample history</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-white">Industrial buyers</dt>
                    <dd className="text-[#b9cec2]">Compare verified specs &amp; functional costs</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-white">Testing laboratories</dt>
                    <dd className="text-[#b9cec2]">Submit accredited test certificates &amp; values</dd>
                  </div>
                </dl>
              </div>

              <div className="p-7 sm:p-9 lg:col-span-7">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-semibold text-[#14221d]">{formHeading}</h3>
                    {effectiveMode === 'recovery' && (
                      <KeyRound className="h-4 w-4 text-[#164e36]" aria-hidden="true" />
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-[#5f7068]">{formSubtitle}</p>
                </div>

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
                        placeholder="name@company.com…"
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

                  {!isConfigured && (
                    <p className="text-center text-xs text-[#5f7068]">
                      Account authentication activates once workspace auth keys are configured.
                    </p>
                  )}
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
            </div>
          </div>
        </section>
      </main>

      {/* Complete Multi-Column Enterprise Footer */}
      <footer className="border-t border-[#1f4434] bg-[#0a2117] text-[#c7d7ce]">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              <div className="flex items-center gap-2 text-white">
                <Leaf className="h-4 w-4 text-[#d8a14a]" aria-hidden="true" />
                <span translate="no" className="text-sm font-semibold tracking-tight">
                  REVALORIS
                </span>
              </div>
              <p className="max-w-sm text-xs leading-relaxed text-[#a8bdb1]">
                Circular materials marketplace for verified agricultural and non-hazardous
                industrial by-products. Built around transparent laboratory verification and
                auditable trade records.
              </p>
            </div>

            <div className="space-y-2.5 lg:col-span-2">
              <h2 className="text-xs font-semibold text-white">Platform</h2>
              <ul className="space-y-2 text-xs">
                <li>
                  <a href="#how-it-works" className="hover:text-white">
                    How it works
                  </a>
                </li>
                <li>
                  <a href="#feedstocks" className="hover:text-white">
                    Feedstocks
                  </a>
                </li>
                <li>
                  <a href="#trust-tiers" className="hover:text-white">
                    Trust model
                  </a>
                </li>
                <li>
                  <a href="#portal" className="hover:text-white">
                    Sign in
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 lg:col-span-2">
              <h2 className="text-xs font-semibold text-white">Participants</h2>
              <ul className="space-y-2 text-xs text-[#a8bdb1]">
                <li>Suppliers &amp; mills</li>
                <li>Industrial buyers</li>
                <li>Testing laboratories</li>
                <li>Compliance moderators</li>
              </ul>
            </div>

            <div className="space-y-2.5 lg:col-span-3">
              <h2 className="text-xs font-semibold text-white">Standards</h2>
              <ul className="space-y-2 text-xs text-[#a8bdb1]">
                <li>Non-hazardous scope only</li>
                <li>Lab evidence separation</li>
                <li>Open photography via Wikimedia Commons</li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-2 border-t border-[#193b2c] pt-6 text-xs text-[#8fa89b] sm:flex-row sm:items-center sm:justify-between">
            <p>© 2026 REVALORIS Circular Materials Exchange</p>
            <p>Verified supplier-to-buyer material recovery platform</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
