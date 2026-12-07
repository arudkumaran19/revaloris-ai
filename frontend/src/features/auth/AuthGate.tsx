import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Menu, ShieldCheck, X } from 'lucide-react'
import { BrandMark } from '../../components/BrandMark'
import { MaterialImage } from '../../components/ui/MaterialImage'
import { TrustBadge } from '../../components/TrustBadge'
import { useAuth } from './authContextStore'
import { AuthFormPanel, type AuthMode } from './AuthFormPanel'

type FeedstockGroup = 'ALL' | 'AGRICULTURAL' | 'FOOD_PROCESSING' | 'FORESTRY'

const FEEDSTOCK_SHOWCASE = [
  {
    title: 'Rice Husk',
    categoryCode: 'AG_RICE_HUSK',
    group: 'AGRICULTURAL' as const,
    origin: 'Rice milling residue',
    specCue: 'Typical target moisture < 14%',
    scope: 'Bio-silica extraction, industrial boiler fuel, and lightweight masonry aggregate.',
  },
  {
    title: 'Coconut Coir & Pith',
    categoryCode: 'AG_COCONUT_COIR',
    group: 'AGRICULTURAL' as const,
    origin: 'Coconut fibre processing',
    specCue: 'Low-salinity screened pith & fibre',
    scope: 'Horticultural growing media, geotextile mats, and bio-composite reinforcement.',
  },
  {
    title: 'Pineapple Processing Peel',
    categoryCode: 'AG_PINEAPPLE_PEEL',
    group: 'FOOD_PROCESSING' as const,
    origin: 'Fruit canning line residue',
    specCue: 'Cold-stored organic biomass',
    scope: 'Pectin recovery, bromelain enzyme extraction, and controlled anaerobic digestion.',
  },
  {
    title: 'Dry Mill Sawdust',
    categoryCode: 'IND_WOOD_SAWDUST',
    group: 'FORESTRY' as const,
    origin: 'Timber carpentry mills',
    specCue: 'Untreated fine grain < 4 mm',
    scope: 'Densified biomass fuel pellets, particleboard core, and industrial absorbents.',
  },
] as const

const FEEDSTOCK_FILTERS: Array<{ id: FeedstockGroup; label: string }> = [
  { id: 'ALL', label: 'All streams' },
  { id: 'AGRICULTURAL', label: 'Agricultural' },
  { id: 'FOOD_PROCESSING', label: 'Food processing' },
  { id: 'FORESTRY', label: 'Forestry & mill' },
]

export function AuthGate() {
  const { isPasswordRecovery } = useAuth()
  const [surface, setSurface] = useState<'landing' | 'auth'>('landing')
  const [authMode, setAuthMode] = useState<AuthMode>('signin')
  const [feedstockFilter, setFeedstockFilter] = useState<FeedstockGroup>('ALL')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  const showingDedicatedAuth = isPasswordRecovery || surface === 'auth'

  useEffect(() => {
    if (!showingDedicatedAuth || isPasswordRecovery) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setSurface('landing')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showingDedicatedAuth, isPasswordRecovery])

  function openDedicatedAuth(nextMode: AuthMode) {
    setAuthMode(nextMode)
    setSurface('auth')
    setMobileNavOpen(false)
    if (
      typeof window !== 'undefined' &&
      !/jsdom/i.test(window.navigator.userAgent) &&
      typeof window.scrollTo === 'function'
    ) {
      window.scrollTo({ top: 0, behavior: 'auto' })
    }
  }

  const visibleFeedstocks =
    feedstockFilter === 'ALL'
      ? FEEDSTOCK_SHOWCASE
      : FEEDSTOCK_SHOWCASE.filter((item) => item.group === feedstockFilter)

  if (showingDedicatedAuth) {
    return (
      <div className="min-h-screen bg-[#f7f8f6] text-[#14221d] lg:grid lg:grid-cols-12">
        {/* Left: Clean Dedicated Auth Form Column */}
        <div className="rv-panel-reveal flex min-h-screen flex-col justify-between bg-white px-5 py-6 sm:px-10 lg:col-span-6 lg:px-14">
          <header className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setSurface('landing')}
              className="inline-flex items-center gap-2 text-left text-[#14221d] cursor-pointer"
            >
              <BrandMark className="h-8 w-8 shrink-0" />
              <span translate="no" className="text-base font-semibold tracking-tight">
                REVALORIS
              </span>
            </button>

            {!isPasswordRecovery && (
              <button
                type="button"
                onClick={() => setSurface('landing')}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[#d6ded8] bg-white px-3 py-1.5 text-xs font-medium text-[#43534c] hover:bg-[#f7f8f6] hover:text-[#14221d] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back to overview</span>
              </button>
            )}
          </header>

          <main className="mx-auto my-6 w-full max-w-md">
            <AuthFormPanel
              mode={authMode}
              onModeChange={(next) => setAuthMode(next)}
              showSegmentedTabs
            />
          </main>

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eef1ee] pt-5 text-xs text-[#5f7068]">
            <span>REVALORIS Circular Materials Exchange</span>
            <span className="inline-flex items-center gap-1 text-[#164e36]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Role-verified workspace access</span>
            </span>
          </footer>
        </div>

        {/* Right: Deep Forest & Real Photography Showcase */}
        <aside className="hidden lg:col-span-6 lg:flex lg:flex-col lg:justify-between bg-[#0f2e21] p-10 text-white">
          <div className="space-y-4 max-w-lg">
            <h1 className="font-display text-3xl sm:text-[36px] font-medium tracking-[-0.02em] leading-[1.12] text-white">
              A circular economy built on verified material evidence
            </h1>
            <p className="text-sm leading-relaxed text-[#d4e3da]">
              Connect upstream agro-processing mills, manufacturing buyers, and accredited
              laboratories inside one auditable marketplace.
            </p>
          </div>

          <figure className="my-6 overflow-hidden rounded-xl border border-[#244c3b] bg-[#143728]">
            <div className="aspect-[16/10] overflow-hidden">
              <img
                src="/images/hero-agriculture.jpg"
                alt="Green highland agricultural fields supporting secondary biomass recovery"
                width={1600}
                height={1200}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                className="h-full w-full object-cover outline-1 -outline-offset-1 outline-black/15"
              />
            </div>
            <figcaption className="flex items-center justify-between px-4 py-2.5 text-xs text-[#b9cec2]">
              <span>Regional agro-industrial supply network</span>
              <span>Photo: Bernard Gagnon · CC BY-SA 3.0</span>
            </figcaption>
          </figure>

          <ul className="space-y-2.5 border-t border-[#244c3b] pt-6 text-xs text-[#d4e3da]">
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 shrink-0 text-[#d8a14a]" aria-hidden="true" />
              <span>Laboratory test measurements stay strictly separate from supplier drafts</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 shrink-0 text-[#d8a14a]" aria-hidden="true" />
              <span>Objective compatibility scoring across process fit, moisture, volume &amp; distance</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 shrink-0 text-[#d8a14a]" aria-hidden="true" />
              <span>Non-hazardous agricultural and industrial by-products only</span>
            </li>
          </ul>
        </aside>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f7f8f6] text-[#14221d]">
      <a
        href="#top"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-[#d8a14a] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#14221d]"
      >
        Skip to content
      </a>
      {/* Enterprise Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#1f4434] bg-[#0f2e21] text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a href="#top" className="flex items-center gap-2.5 text-white">
            <BrandMark className="h-8 w-8 shrink-0" />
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
              Trust model
            </a>
            <a href="#portal" className="whitespace-nowrap hover:text-white">
              Portal
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-4">
            <button
              type="button"
              onClick={() => openDedicatedAuth('signin')}
              className="min-h-10 whitespace-nowrap px-2 text-sm font-medium text-[#d4e3da] hover:text-white cursor-pointer"
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => openDedicatedAuth('signup')}
              className="rv-btn min-h-10 whitespace-nowrap rounded-md bg-white px-4 py-2 text-sm font-medium text-[#0f2e21] hover:bg-[#eef4f0] cursor-pointer"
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
                Trust model
              </a>
              <div className="mt-2 flex items-center gap-3 border-t border-[#1f4434] pt-3">
                <button
                  type="button"
                  onClick={() => openDedicatedAuth('signin')}
                  className="flex-1 rounded-md border border-[#2f5d49] py-2.5 text-center text-sm font-medium text-white cursor-pointer"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => openDedicatedAuth('signup')}
                  className="flex-1 rounded-md bg-white py-2.5 text-center text-sm font-medium text-[#0f2e21] cursor-pointer"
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
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
            <div className="rv-hero-enter grid gap-10 lg:grid-cols-12 lg:items-center">
              <div className="space-y-6 lg:col-span-6">
                <h1 className="font-display text-4xl font-medium tracking-[-0.02em] text-white sm:text-5xl lg:text-[52px] lg:leading-[1.06]">
                  Turn Resources Into Opportunities.
                </h1>
                <p className="max-w-[54ch] text-base leading-relaxed text-[#d4e3da]">
                  A circular materials marketplace built for agro-processors, industrial
                  manufacturers, and accredited testing laboratories. Source secondary feedstocks
                  backed by documented quality tests rather than unverified claims.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <button
                    type="button"
                    onClick={() => openDedicatedAuth('signup')}
                    className="group rv-btn inline-flex min-h-11 items-center gap-2 rounded-md bg-[#d8a14a] px-5 py-2.5 text-sm font-semibold text-[#14221d] hover:bg-[#e3b15e] cursor-pointer"
                  >
                    <span>Join the platform</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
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
                      fetchPriority="high"
                      decoding="async"
                      className="h-full w-full object-cover outline-1 -outline-offset-1 outline-black/15"
                    />
                  </div>
                  <figcaption className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs text-[#b9cec2]">
                    <span>Regional agricultural supply chains across South Asia</span>
                    <span>Photo: Bernard Gagnon</span>
                  </figcaption>
                </figure>
              </div>
            </div>

            {/* Quiet Participant Scope Anchor Bar (Real Workflow Roles, Zero Fabricated Stats) */}
            <dl className="mt-12 grid gap-6 border-t border-[#224837] pt-8 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-xs font-semibold text-white">Suppliers &amp; agro-mills</dt>
                <dd className="mt-1 text-xs leading-relaxed text-[#b9cec2]">
                  Publish recurring residue volume, storage conditions, and test certificates.
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-white">Industrial buyers</dt>
                <dd className="mt-1 text-xs leading-relaxed text-[#b9cec2]">
                  Screen candidates by moisture limits, regional haulage, and delivered unit cost.
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-white">Testing laboratories</dt>
                <dd className="mt-1 text-xs leading-relaxed text-[#b9cec2]">
                  Record ISO-attributed analytical results without overwriting supplier notes.
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-white">Compliance governance</dt>
                <dd className="mt-1 text-xs leading-relaxed text-[#b9cec2]">
                  Audit organisation approvals, lab accreditation scope, and safety exclusions.
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Three-Step Operational Process */}
        <section id="how-it-works" className="border-b border-[#e3e7e3] bg-white py-14 lg:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-[-0.015em] text-[#14221d]">
                Built for physical materials trade
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#43534c]">
                Every step separates commercial declarations from independent laboratory
                measurements so buyers evaluate industrial suitability before committing volume.
              </p>
            </div>

            <div className="grid gap-8 border-t border-[#e3e7e3] pt-8 md:grid-cols-3">
              <div className="space-y-2">
                <span className="font-mono text-xs font-medium text-[#164e36]">01</span>
                <h3 className="text-base font-semibold text-[#14221d]">
                  Document material streams
                </h3>
                <p className="text-sm leading-relaxed text-[#43534c]">
                  Mills and generators list agricultural or timber residues with storage details,
                  recurring tonnage, and handling specifications.
                </p>
              </div>

              <div className="space-y-2">
                <span className="font-mono text-xs font-medium text-[#164e36]">02</span>
                <h3 className="text-base font-semibold text-[#14221d]">
                  Verify specifications independently
                </h3>
                <p className="text-sm leading-relaxed text-[#43534c]">
                  Accredited laboratories append physical moisture, ash, and calorific measurements
                  directly alongside initial supplier disclosures.
                </p>
              </div>

              <div className="space-y-2">
                <span className="font-mono text-xs font-medium text-[#164e36]">03</span>
                <h3 className="text-base font-semibold text-[#14221d]">
                  Match buyers and track samples
                </h3>
                <p className="text-sm leading-relaxed text-[#43534c]">
                  Buyers evaluate ranked supplier matches, request dispatch samples, and record
                  attested circular exchanges in one workflow.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Authentic Feedstock Photography Grid */}
        <section id="feedstocks" className="py-14 lg:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-[-0.015em] text-[#14221d]">
                  Eligible industrial &amp; agricultural streams
                </h2>
                <p className="mt-2 text-sm text-[#43534c]">
                  Focused strictly on documented non-hazardous biomass and mill by-products.
                  Hazardous, medical, and restricted chemical waste are excluded.
                </p>
              </div>

              <div
                role="group"
                aria-label="Filter feedstocks by sector"
                className="flex flex-wrap gap-1.5 rounded-lg border border-[#e3e7e3] bg-white p-1"
              >
                {FEEDSTOCK_FILTERS.map((tab) => {
                  const active = feedstockFilter === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFeedstockFilter(tab.id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0f2e21] text-white'
                          : 'text-[#43534c] hover:bg-[#f1f4f1] hover:text-[#14221d]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {visibleFeedstocks.map((item) => (
                <article
                  key={item.categoryCode}
                  className="group rv-interactive-card overflow-hidden rounded-xl border border-[#e3e7e3] bg-white"
                >
                  <MaterialImage title={item.title} categoryCode={item.categoryCode} />
                  <div className="p-4 space-y-1.5">
                    <p className="text-xs font-medium text-[#5f7068]">{item.origin}</p>
                    <h3 className="text-base font-semibold text-[#14221d]">{item.title}</h3>
                    <p className="text-xs leading-relaxed text-[#43534c]">{item.scope}</p>
                    <p className="pt-1 font-mono text-[11px] text-[#164e36]">{item.specCue}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Trust Architecture & Laboratory Evidence */}
        <section id="trust-tiers" className="border-y border-[#e3e7e3] bg-white py-14 lg:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
              <div className="space-y-5 lg:col-span-7">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-[-0.015em] text-[#14221d]">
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
                    <p className="pt-1 text-[11px] text-[#5f7068]">
                      Photo: Martin Schaier · CC BY 4.0
                    </p>
                  </figcaption>
                </figure>
              </div>
            </div>
          </div>
        </section>

        {/* Embedded Split Workspace Portal */}
        <section id="portal" className="py-14 lg:py-16">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <div className="overflow-hidden rounded-2xl border border-[#d6ded8] bg-white grid lg:grid-cols-12">
              <div className="flex flex-col justify-between bg-[#0f2e21] p-7 sm:p-9 text-white lg:col-span-5">
                <div className="space-y-4">
                  <h2 className="text-xl font-semibold tracking-tight text-white">
                    Workspace portal
                  </h2>
                  <p className="text-sm leading-relaxed text-[#d4e3da]">
                    Sign in to publish material listings, evaluate buyer requirements, manage sample
                    dispatch, or record accredited lab test results.
                  </p>
                </div>

                <dl className="mt-8 space-y-3 border-t border-[#244c3b] pt-6 text-xs">
                  <div>
                    <dt className="font-semibold text-white">Suppliers &amp; mills</dt>
                    <dd className="text-[#b9cec2]">
                      Publish available feedstock &amp; sample history
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-white">Industrial buyers</dt>
                    <dd className="text-[#b9cec2]">
                      Compare verified specs &amp; functional unit economics
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-white">Testing laboratories</dt>
                    <dd className="text-[#b9cec2]">
                      Submit accredited test certificates &amp; values
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="p-7 sm:p-9 lg:col-span-7">
                <AuthFormPanel
                  mode={authMode}
                  onModeChange={(next) => setAuthMode(next)}
                  showSegmentedTabs
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Enterprise Multi-Column Footer */}
      <footer className="border-t border-[#1f4434] bg-[#0a2117] text-[#c7d7ce]">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              <div className="flex items-center gap-2 text-white">
                <BrandMark className="h-6 w-6 shrink-0" />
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
                  <button
                    type="button"
                    onClick={() => openDedicatedAuth('signin')}
                    className="hover:text-white cursor-pointer"
                  >
                    Log in
                  </button>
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
