import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FlaskConical,
  GitCompare,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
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

const SHOWCASE_SLIDES = [
  {
    title: 'A Smarter Circular Economy for Business',
    detail:
      'Turn agro-industrial residues into verified industrial feedstock with server-enforced organisation boundaries.',
  },
  {
    title: 'Deterministic 6-Factor Compatibility Scoring',
    detail:
      'Mandatory safety gates run before weighted ranking—Gemini explains results only without altering scores.',
  },
  {
    title: 'Independent Laboratory Verification & Evidence',
    detail:
      'Private evidence files require signed backend URLs and immutable lab-submitted attributes stay distinct from claims.',
  },
]

export function AuthGate() {
  const { signIn, signUp, isConfigured } = useAuth()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fullName, setFullName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [slideIdx, setSlideIdx] = useState(0)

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

  function jumpToAuth(targetMode: 'signin' | 'signup') {
    setMode(targetMode)
    setErrorMessage(null)
    setStatusMessage(null)
    const panel = document.getElementById('auth-panel')
    panel?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <div className="min-h-screen bg-[#f2f5f1] text-[#132a22]">
      <section className="relative overflow-hidden bg-gradient-to-br from-[#081f16] via-[#0f3627] to-[#164b36] text-white">
        <div className="mx-auto max-w-6xl px-4 pb-10 pt-5 sm:px-6 lg:pb-12">
          <nav
            aria-label="Public landing navigation"
            className="flex flex-wrap items-center justify-between gap-4 border-b border-white/12 pb-4"
          >
            <div className="flex items-center gap-2.5">
              <BrandMark className="h-7 w-7 shrink-0" />
              <span className="text-lg font-bold tracking-tight text-white">REVALORIS</span>
              <span className="hidden border-l border-white/20 pl-2.5 text-xs font-medium tracking-wide text-[#a7ccb6] uppercase sm:inline">
                B2B Circular Materials Exchange
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => jumpToAuth('signin')}
                className="rv-btn inline-flex min-h-[44px] items-center rounded-lg border border-white/20 bg-white/8 px-4 py-2 text-xs font-semibold text-white hover:bg-white/16"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => jumpToAuth('signup')}
                className="rv-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#d98829] px-4 py-2 text-xs font-semibold text-[#0b1f16] hover:bg-[#e5983b]"
              >
                <span>Get Started</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </nav>

          <div className="mt-8 grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-7">
              <h1 className="text-3xl font-bold leading-[1.12] tracking-tight text-white sm:text-4xl lg:text-[42px]">
                Turn Resources Into Opportunities.
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-[#d2e4d9] sm:text-base">
                Evidence-backed by-product matching for industrial reuse. Connect suppliers,
                procurement buyers, and accredited testing laboratories across structured agricultural
                and non-hazardous secondary material streams.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => jumpToAuth('signup')}
                  className="rv-btn inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#d98829] px-5 py-2.5 text-sm font-semibold text-[#0b1f16] hover:bg-[#e5983b]"
                >
                  <span>Join the Platform</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <a
                  href="#provenance-architecture"
                  className="rv-btn inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/25 bg-white/8 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/16"
                >
                  <span>See How Verification Works</span>
                </a>
              </div>
            </div>

            <div className="hidden lg:col-span-5 lg:flex lg:justify-end">
              <div className="relative flex h-60 w-60 items-center justify-center rounded-full border border-white/15 bg-white/5">
                <svg
                  viewBox="0 0 220 220"
                  className="h-52 w-52"
                  aria-hidden="true"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <circle
                    cx="110"
                    cy="110"
                    r="86"
                    fill="none"
                    stroke="rgba(167,204,182,0.28)"
                    strokeWidth="2"
                    strokeDasharray="6 6"
                  />
                  <path
                    d="M110 28 A82 82 0 0 1 186 78"
                    fill="none"
                    stroke="#5ec492"
                    strokeWidth="9"
                    strokeLinecap="round"
                  />
                  <path
                    d="M188 130 A82 82 0 0 1 92 190"
                    fill="none"
                    stroke="#e09a3c"
                    strokeWidth="9"
                    strokeLinecap="round"
                  />
                  <path
                    d="M44 156 A82 82 0 0 1 68 44"
                    fill="none"
                    stroke="#9edfc0"
                    strokeWidth="9"
                    strokeLinecap="round"
                  />
                  <circle cx="110" cy="110" r="44" fill="rgba(10,36,25,0.85)" stroke="#499873" />
                  <text
                    x="110"
                    y="105"
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="12"
                    fontWeight="700"
                  >
                    VERIFIED
                  </text>
                  <text
                    x="110"
                    y="123"
                    textAnchor="middle"
                    fill="#a7ccb6"
                    fontSize="10"
                    fontWeight="500"
                  >
                    CIRCULARITY
                  </text>
                </svg>
              </div>
            </div>
          </div>

          <div className="mt-8 grid gap-3 border-t border-white/12 pt-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-center gap-2.5 text-xs text-[#d6e7dc]">
              <Sparkles className="h-4 w-4 shrink-0 text-[#f0ae54]" aria-hidden="true" />
              <span>Gemini draft extraction (requires confirmation)</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs text-[#d6e7dc]">
              <GitCompare className="h-4 w-4 shrink-0 text-[#6ed4a1]" aria-hidden="true" />
              <span>Deterministic 6-factor gated matching</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs text-[#d6e7dc]">
              <FlaskConical className="h-4 w-4 shrink-0 text-[#7fcbf0]" aria-hidden="true" />
              <span>Accredited lab verification &amp; immutable logs</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs text-[#d6e7dc]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#6ed4a1]" aria-hidden="true" />
              <span>Private evidence &amp; server RBAC enforcement</span>
            </div>
          </div>
        </div>
      </section>

      <main id="auth-panel" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
        <div className="grid overflow-hidden rounded-xl border border-[#d4ddd6] bg-white lg:grid-cols-12">
          <section className="flex flex-col justify-center bg-white p-6 sm:p-8 lg:col-span-5">
            <div className="flex items-center justify-between gap-2 border-b border-[#e6ece7] pb-3.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#185a3f]">
                <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {mode === 'signin'
                    ? 'Welcome Back — Sign in'
                    : 'Create Your Marketplace Account'}
                </span>
              </div>
            </div>

            {!isConfigured && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950"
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
                    className="mt-1.5 w-full rounded-lg border border-[#c3d0c6] bg-white px-3 py-2 text-sm text-[#132a22]"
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
                  className="mt-1.5 w-full rounded-lg border border-[#c3d0c6] bg-white px-3 py-2 text-sm text-[#132a22]"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-sm font-medium text-[#132a22]">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-[#c3d0c6] bg-white py-2 pl-3 pr-10 text-sm text-[#132a22]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-[#4a6258] hover:text-[#132a22]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {statusMessage && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{statusMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !isConfigured}
                className="rv-btn min-h-[44px] w-full rounded-lg bg-[#185a3f] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#114430] disabled:cursor-not-allowed disabled:opacity-55"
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
                  className="rv-btn inline-flex min-h-[44px] items-center justify-center rounded-md px-3 py-2 font-medium text-[#185a3f] underline-offset-2 hover:underline"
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
                  className="rv-btn inline-flex min-h-[44px] items-center justify-center rounded-md px-3 py-2 font-medium text-[#185a3f] underline-offset-2 hover:underline"
                >
                  Already registered? Sign in
                </button>
              )}
            </div>
          </section>

          <section
            id="provenance-architecture"
            className="flex flex-col justify-between space-y-6 bg-[#f7f9f6] p-6 sm:p-8 lg:col-span-7 lg:border-l lg:border-[#e0e8e2]"
          >
            <div className="rounded-xl bg-gradient-to-br from-[#0e3425] to-[#164a35] p-5 text-white">
              <p className="text-base font-semibold text-white">{SHOWCASE_SLIDES[slideIdx].title}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#cce0d3]">
                {SHOWCASE_SLIDES[slideIdx].detail}
              </p>
              <div className="mt-3 flex items-center gap-1" role="tablist" aria-label="Platform highlights">
                {SHOWCASE_SLIDES.map((s, idx) => (
                  <button
                    key={s.title}
                    type="button"
                    role="tab"
                    aria-selected={slideIdx === idx}
                    aria-label={s.title}
                    onClick={() => setSlideIdx(idx)}
                    className="inline-flex min-h-[28px] min-w-[28px] items-center justify-center rounded-md px-1"
                  >
                    <span
                      className={`h-2 rounded-full transition-opacity ${
                        slideIdx === idx ? 'w-6 bg-[#f0ae54]' : 'w-2 bg-white/45 hover:bg-white/75'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-[#132a22]">
                Separation of claims, drafts, and verification
              </h2>
              <p className="text-xs leading-relaxed text-[#4a6258] sm:text-sm">
                REVALORIS never equates supplier declarations or AI extraction drafts with
                laboratory certification. Every material attribute and match carries an explicit
                provenance state:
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
        </div>
      </main>
    </div>
  )
}
