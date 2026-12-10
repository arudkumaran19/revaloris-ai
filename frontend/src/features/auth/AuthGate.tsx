import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Menu, X } from 'lucide-react'
import { BrandMark } from '../../components/BrandMark'
import { MaterialImage } from '../../components/ui/MaterialImage'
import { useAuth } from './authContextStore'
import { AuthFormPanel, type AuthMode } from './AuthFormPanel'
import { CircularExchange3D } from './CircularExchange3D'

type FeedstockGroup = 'ALL' | 'AGRICULTURAL' | 'FOOD_PROCESSING' | 'FORESTRY'

const FEEDSTOCK_SHOWCASE = [
  {
    title: 'Rice Husk',
    categoryCode: 'AG_RICE_HUSK',
    group: 'AGRICULTURAL' as const,
    origin: 'Rice milling residue',
    pathway: 'Bio-silica & boiler fuel',
    specCue: 'Moisture < 14%',
    scope: 'Silica-rich hull streams valorised for industrial steam generation, ash pozzolans, and lightweight masonry.',
  },
  {
    title: 'Coconut Coir & Pith',
    categoryCode: 'AG_COCONUT_COIR',
    group: 'AGRICULTURAL' as const,
    origin: 'Coconut fibre mills',
    pathway: 'Growing media & composites',
    specCue: 'Low-salinity screened',
    scope: 'Natural lignocellulosic husks and pith transformed into export horticulture substrates and geotextile reinforcement.',
  },
  {
    title: 'Pineapple Processing Peel',
    categoryCode: 'AG_PINEAPPLE_PEEL',
    group: 'FOOD_PROCESSING' as const,
    origin: 'Fruit canning lines',
    pathway: 'Pectin & enzyme recovery',
    specCue: 'Cold-stored fibre',
    scope: 'Fresh botanical cannery peels recovered for food-grade pectin, bromelain extraction, and anaerobic digestion.',
  },
  {
    title: 'Dry Mill Sawdust',
    categoryCode: 'IND_WOOD_SAWDUST',
    group: 'FORESTRY' as const,
    origin: 'Timber carpentry mills',
    pathway: 'Densified fuel pellets',
    specCue: 'Untreated < 4 mm',
    scope: 'Uncontaminated kiln-dry wood particulates converted into high-density biomass pellets and composite panels.',
  },
] as const

const FEEDSTOCK_FILTERS: Array<{ id: FeedstockGroup; label: string }> = [
  { id: 'ALL', label: 'All streams' },
  { id: 'AGRICULTURAL', label: 'Agricultural' },
  { id: 'FOOD_PROCESSING', label: 'Food processing' },
  { id: 'FORESTRY', label: 'Forestry & mill' },
]

const MATCHING_WEIGHTS = [
  { code: 'P', label: 'Property compatibility', weight: 30 },
  { code: 'Q', label: 'Quality & verification', weight: 25 },
  { code: 'V', label: 'Volume alignment', weight: 15 },
  { code: 'E', label: 'Unit economics', weight: 15 },
  { code: 'L', label: 'Logistics proximity', weight: 10 },
  { code: 'S', label: 'Supply seasonality', weight: 5 },
] as const

const MANDATORY_GATES = [
  {
    code: 'Gate 01',
    title: 'Non-hazardous material scope',
    detail: 'Medical, radioactive, controlled chemical, and restricted wastes are excluded at intake.',
  },
  {
    code: 'Gate 02',
    title: 'Critical specification ceiling',
    detail: 'Moisture, ash, or contamination limits outside buyer tolerances block eligibility immediately.',
  },
  {
    code: 'Gate 03',
    title: 'Verification provenance floor',
    detail: 'Missing lab results route matches to Provisional status rather than automatic approval.',
  },
] as const

export function AuthGate() {
  const { isPasswordRecovery } = useAuth()
  const [surface, setSurface] = useState<'landing' | 'auth'>('landing')
  const [authMode, setAuthMode] = useState<AuthMode>('signin')
  const [feedstockFilter, setFeedstockFilter] = useState<FeedstockGroup>('ALL')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  const showingDedicatedAuth = isPasswordRecovery || surface === 'auth'

  useEffect(() => {
    if (!mobileNavOpen && (!showingDedicatedAuth || isPasswordRecovery)) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (mobileNavOpen) {
          setMobileNavOpen(false)
        } else if (showingDedicatedAuth && !isPasswordRecovery) {
          setSurface('landing')
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showingDedicatedAuth, isPasswordRecovery, mobileNavOpen])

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
      <div className="flex min-h-screen flex-col justify-between bg-[#f4f0e8] px-5 py-6 text-[#151916] sm:px-10">
        <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setSurface('landing')}
            className="inline-flex shrink-0 items-center gap-2.5 text-left text-[#151916] cursor-pointer"
          >
            <BrandMark className="h-5 w-5 shrink-0" />
            <span translate="no" className="font-display text-sm font-bold tracking-[0.06em]">
              REVALORIS
            </span>
          </button>

          {!isPasswordRecovery && (
            <button
              type="button"
              onClick={() => setSurface('landing')}
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[4px] border border-[#cbc3b5] bg-white px-3 py-1.5 text-xs font-medium text-[#454b46] hover:bg-[#fcfbf8] hover:text-[#151916] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to overview</span>
            </button>
          )}
        </header>

        <main className="rv-panel-reveal mx-auto my-10 w-full max-w-md space-y-4">
          <div className="rounded-[6px] border border-[#e2dcd1] bg-white p-7 sm:p-8">
            <AuthFormPanel
              mode={authMode}
              onModeChange={(next) => setAuthMode(next)}
              showSegmentedTabs
            />
          </div>
          <p className="text-center text-xs leading-relaxed text-[#696f68]">
            Organisation role onboarding (Supplier, Buyer, or Accredited Laboratory) follows account
            confirmation.
          </p>
        </main>

        <footer className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2 border-t border-[#e2dcd1] pt-5 text-xs text-[#696f68]">
          <span>REVALORIS Circular Materials Exchange</span>
          <span className="font-mono text-[11px] text-[#454b46]">
            Role-verified B2B access
          </span>
        </footer>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#fcfbf8] text-[#151916]">
      <a
        href="#top"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[4px] focus:bg-[#151916] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#e2dcd1] bg-[#fcfbf8]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-10">
          <a
            href="#top"
            className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-[#151916]"
          >
            <BrandMark className="h-5 w-5 shrink-0" />
            <span translate="no" className="font-display text-sm font-bold tracking-[0.06em]">
              REVALORIS
            </span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-8 text-sm font-medium text-[#454b46]"
          >
            <a
              href="#how-it-works"
              className="shrink-0 whitespace-nowrap underline-offset-4 hover:text-[#151916] hover:underline"
            >
              How it works
            </a>
            <a
              href="#feedstocks"
              className="shrink-0 whitespace-nowrap underline-offset-4 hover:text-[#151916] hover:underline"
            >
              Feedstocks
            </a>
            <a
              href="#trust-tiers"
              className="shrink-0 whitespace-nowrap underline-offset-4 hover:text-[#151916] hover:underline"
            >
              Trust model
            </a>
            <a
              href="#portal"
              className="shrink-0 whitespace-nowrap underline-offset-4 hover:text-[#151916] hover:underline"
            >
              Portal
            </a>
          </nav>

          <div className="hidden md:flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => openDedicatedAuth('signup')}
              className="rv-btn min-h-9 shrink-0 whitespace-nowrap rounded-[4px] bg-[#151916] px-4 py-2 text-xs font-semibold text-white hover:bg-[#252c27] cursor-pointer"
            >
              Get started
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            aria-expanded={mobileNavOpen}
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="flex h-11 w-11 items-center justify-center rounded-[4px] border border-[#cbc3b5] text-[#151916] md:hidden cursor-pointer"
          >
            {mobileNavOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {mobileNavOpen && (
          <div className="border-t border-[#e2dcd1] bg-[#fcfbf8] px-4 py-4 md:hidden">
            <nav
              aria-label="Mobile navigation"
              className="flex flex-col gap-1 text-sm font-medium text-[#454b46]"
            >
              <a
                href="#how-it-works"
                onClick={() => setMobileNavOpen(false)}
                className="flex min-h-11 items-center rounded-[4px] px-2 hover:bg-[#f4f0e8] hover:text-[#151916]"
              >
                How it works
              </a>
              <a
                href="#feedstocks"
                onClick={() => setMobileNavOpen(false)}
                className="flex min-h-11 items-center rounded-[4px] px-2 hover:bg-[#f4f0e8] hover:text-[#151916]"
              >
                Feedstocks
              </a>
              <a
                href="#trust-tiers"
                onClick={() => setMobileNavOpen(false)}
                className="flex min-h-11 items-center rounded-[4px] px-2 hover:bg-[#f4f0e8] hover:text-[#151916]"
              >
                Trust model
              </a>
              <a
                href="#portal"
                onClick={() => setMobileNavOpen(false)}
                className="flex min-h-11 items-center rounded-[4px] px-2 hover:bg-[#f4f0e8] hover:text-[#151916]"
              >
                Portal
              </a>
              <div className="mt-2 flex items-center gap-3 border-t border-[#e2dcd1] pt-3">
                <button
                  type="button"
                  onClick={() => openDedicatedAuth('signin')}
                  className="min-h-11 flex-1 rounded-[4px] border border-[#cbc3b5] bg-white py-2.5 text-center text-sm font-medium text-[#151916] cursor-pointer"
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => openDedicatedAuth('signup')}
                  className="min-h-11 flex-1 rounded-[4px] bg-[#151916] py-2.5 text-center text-sm font-medium text-white cursor-pointer"
                >
                  Get started
                </button>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main id="top" className="flex-1">
        {/* Section 1: Nature Valorisation Editorial Hero + Interactive 3D Specimen Instrument */}
        <section className="bg-[#fcfbf8] pt-10 pb-14 lg:pt-14 lg:pb-18">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10">
            <div className="rv-hero-enter space-y-12">
              <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
                <div className="space-y-6 lg:col-span-6">
                  <p className="font-mono text-[11px] font-medium text-[#916224]">
                    Nature Valorisation Exchange · Sri Lanka Agricultural &amp; Mill Residues
                  </p>
                  <h1 className="font-display text-4xl font-semibold leading-[1.04] tracking-[-0.035em] text-[#151916] sm:text-5xl lg:text-[56px]">
                    Turn Resources Into Opportunities.
                  </h1>
                  <p className="max-w-[48ch] text-[15px] leading-[1.65] text-[#454b46]">
                    Transform non-hazardous agricultural and industrial by-products into verified
                    circular raw materials. Attach accredited laboratory certificates and evaluate
                    deterministic buyer matches before commercial commitment.
                  </p>

                  <div className="flex flex-wrap items-center gap-5 pt-1">
                    <button
                      type="button"
                      onClick={() => openDedicatedAuth('signup')}
                      className="group rv-btn inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-[4px] bg-[#144a37] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0d3627] cursor-pointer"
                    >
                      <span>Join the platform</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </button>
                    <a
                      href="#how-it-works"
                      className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap text-sm font-medium text-[#151916] underline underline-offset-4 hover:text-[#144a37]"
                    >
                      How it works
                    </a>
                  </div>

                  <p className="border-t border-[#e2dcd1] pt-5 text-xs text-[#696f68]">
                    Suppliers &amp; mills · Industrial buyers · Accredited testing laboratories
                  </p>
                </div>

                <div className="lg:col-span-6">
                  <CircularExchange3D />
                </div>
              </div>

              <dl className="grid grid-cols-1 gap-6 border-y border-[#e2dcd1] py-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-[#e2dcd1]">
                <div className="lg:pr-6">
                  <dt className="font-mono text-[11px] font-medium text-[#916224]">
                    01. Valorisation
                  </dt>
                  <dd className="mt-1.5 text-sm font-medium text-[#151916]">
                    Eligible agricultural and non-hazardous mill residues only
                  </dd>
                </div>
                <div className="lg:px-6">
                  <dt className="font-mono text-[11px] font-medium text-[#916224]">
                    02. Verification
                  </dt>
                  <dd className="mt-1.5 text-sm font-medium text-[#151916]">
                    Independent laboratory custody and signed analytical records
                  </dd>
                </div>
                <div className="lg:px-6">
                  <dt className="font-mono text-[11px] font-medium text-[#916224]">
                    03. Matching
                  </dt>
                  <dd className="mt-1.5 text-sm font-medium text-[#151916]">
                    Deterministic weighted scoring after mandatory safety gates
                  </dd>
                </div>
                <div className="lg:pl-6">
                  <dt className="font-mono text-[11px] font-medium text-[#916224]">
                    04. Stewardship
                  </dt>
                  <dd className="mt-1.5 text-sm font-medium text-[#151916]">
                    Documented circular exchanges separated from open enquiries
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        {/* Section 2: Raw Linen Process Ledger & Deterministic Architecture */}
        <section
          id="how-it-works"
          className="scroll-mt-16 border-y border-[#e2dcd1] bg-[#f4f0e8] py-20 lg:py-24"
        >
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10">
            <div className="grid gap-12 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-4">
                <div>
                  <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[#151916] sm:text-3xl">
                    Built for physical materials trade
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#454b46]">
                    Every natural residue keeps its operational provenance. Supplier declarations
                    stay strictly separated from independent laboratory measurements until buyers
                    review hard specification gates and confirm delivery.
                  </p>
                </div>
                <div className="overflow-hidden rounded-[4px] bg-[#e5dfd4]">
                  <div className="aspect-[16/10] w-full overflow-hidden">
                    <img
                      src="/images/hero-agriculture.jpg"
                      alt="Sunlit industrial biomass storage bays with bulk dry golden rice husks"
                      width={1600}
                      height={1000}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>
              </div>

              <ol className="divide-y divide-[#dad3c6] border-t border-[#dad3c6] lg:col-span-8">
                <li className="grid gap-4 py-7 sm:grid-cols-12 sm:items-baseline">
                  <span className="font-mono text-xs font-medium text-[#144a37] sm:col-span-3">
                    01. Suppliers
                  </span>
                  <div className="space-y-1.5 sm:col-span-9">
                    <h3 className="text-base font-semibold text-[#151916]">
                      Document recurring biological &amp; mill streams
                    </h3>
                    <p className="text-sm leading-relaxed text-[#454b46]">
                      Mills and agro-processors publish organic or timber by-products with recurring
                      tonnage, district origin, storage conditions, and optional AI-assisted draft
                      extraction requiring human review.
                    </p>
                  </div>
                </li>

                <li className="grid gap-4 py-7 sm:grid-cols-12 sm:items-baseline">
                  <span className="font-mono text-xs font-medium text-[#144a37] sm:col-span-3">
                    02. Laboratories
                  </span>
                  <div className="space-y-1.5 sm:col-span-9">
                    <h3 className="text-base font-semibold text-[#151916]">
                      Verify physical and chemical properties independently
                    </h3>
                    <p className="text-sm leading-relaxed text-[#454b46]">
                      Accredited testing facilities track sample custody from dispatch to receipt
                      and record measured moisture, ash, calorific value, and signed analytical
                      certificates.
                    </p>
                  </div>
                </li>

                <li className="grid gap-4 py-7 sm:grid-cols-12 sm:items-baseline">
                  <span className="font-mono text-xs font-medium text-[#144a37] sm:col-span-3">
                    03. Buyers
                  </span>
                  <div className="space-y-1.5 sm:col-span-9">
                    <h3 className="text-base font-semibold text-[#151916]">
                      Evaluate deterministic matches and record exchanges
                    </h3>
                    <p className="text-sm leading-relaxed text-[#454b46]">
                      Industrial buyers screen streams against hard specification gates, compare
                      deterministic weighted match scores, request physical samples, and attest
                      completed exchanges only after delivery is documented.
                    </p>
                  </div>
                </li>
              </ol>
            </div>

            {/* Deterministic Matching Architecture & Pre-Score Gates */}
            <div className="mt-16 border-t border-[#dad3c6] pt-12">
              <div className="grid gap-10 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-7">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#151916]">
                      Deterministic compatibility scoring
                    </h3>
                    <span className="font-mono text-[11px] text-[#696f68]">
                      Rule-based engine · Never LLM-scored
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-5 border-t border-[#dad3c6] pt-5 sm:grid-cols-3">
                    {MATCHING_WEIGHTS.map((factor) => (
                      <div key={factor.code} className="space-y-2">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-mono text-[11px] font-medium text-[#696f68]">
                            {factor.code}
                          </span>
                          <span className="font-display text-xl font-semibold tracking-[-0.02em] text-[#151916] tabular-nums">
                            {factor.weight}%
                          </span>
                        </div>
                        <div className="h-[3px] w-full bg-[#e2dcd1]" aria-hidden="true">
                          <div
                            className="h-full bg-[#144a37]"
                            style={{ width: `${(factor.weight / 30) * 100}%` }}
                          />
                        </div>
                        <p className="text-xs text-[#454b46]">{factor.label}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-4 border-t border-[#dad3c6] pt-8 lg:col-span-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#151916]">
                      Mandatory pre-score gates
                    </h3>
                    <span className="font-mono text-[11px] text-[#144a37]">Run before ranking</span>
                  </div>
                  <dl className="divide-y divide-[#dad3c6] border-t border-[#dad3c6]">
                    {MANDATORY_GATES.map((gate) => (
                      <div key={gate.code} className="py-3.5 first:pt-4 last:pb-0">
                        <dt className="flex items-baseline gap-2.5 text-xs font-semibold text-[#151916]">
                          <span className="font-mono text-[11px] font-medium text-[#916224]">
                            {gate.code}
                          </span>
                          <span>{gate.title}</span>
                        </dt>
                        <dd className="mt-1 text-xs leading-relaxed text-[#454b46]">
                          {gate.detail}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Nature Valorisation Specimen Archive */}
        <section id="feedstocks" className="scroll-mt-16 bg-[#fcfbf8] py-20 lg:py-24">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10 space-y-10">
            <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[#e2dcd1] pb-6">
              <div className="max-w-xl">
                <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[#151916] sm:text-3xl">
                  Nature valorisation pathways
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#454b46]">
                  Giving agricultural and forestry by-products a documented second industrial life.
                  Hazardous, medical, radioactive, and controlled chemical wastes remain excluded.
                </p>
              </div>

              <div
                role="group"
                aria-label="Filter feedstocks by sector"
                className="flex flex-wrap gap-1 rounded-[4px] bg-[#efeae0] p-1"
              >
                {FEEDSTOCK_FILTERS.map((tab) => {
                  const active = feedstockFilter === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFeedstockFilter(tab.id)}
                      className={`min-h-9 shrink-0 whitespace-nowrap rounded-[3px] px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-white text-[#151916] border border-[#d8d0c3]'
                          : 'border border-transparent text-[#454b46] hover:text-[#151916]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {visibleFeedstocks.map((item) => (
                <article key={item.categoryCode} className="group flex flex-col">
                  <MaterialImage
                    title={item.title}
                    categoryCode={item.categoryCode}
                    aspectClass="aspect-[4/3]"
                    className="rounded-[4px]"
                  />
                  <div className="mt-4 flex flex-1 flex-col justify-between space-y-4">
                    <div className="space-y-1.5">
                      <p className="font-mono text-[11px] text-[#696f68]">{item.categoryCode}</p>
                      <h3 className="font-display text-base font-semibold tracking-[-0.015em] text-[#151916] transition-colors group-hover:text-[#144a37]">
                        {item.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-[#454b46]">{item.scope}</p>
                    </div>
                    <dl className="space-y-1.5 border-t border-[#e2dcd1] pt-3 text-xs">
                      <div className="flex items-baseline justify-between gap-2">
                        <dt className="text-[#696f68]">Pathway</dt>
                        <dd className="text-right font-medium text-[#144a37]">{item.pathway}</dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <dt className="text-[#696f68]">Spec cue</dt>
                        <dd className="text-right font-mono text-[11px] text-[#916224]">
                          {item.specCue}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Section 4: Deep Botanical Basalt Provenance & Laboratory Band */}
        <section id="trust-tiers" className="scroll-mt-16 bg-[#111815] py-20 text-white lg:py-24">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10">
            <div className="grid gap-12 lg:grid-cols-12 lg:items-stretch">
              <div className="flex flex-col justify-between space-y-8 lg:col-span-6">
                <div className="space-y-3">
                  <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-white sm:text-3xl">
                    Separation of claims, drafts, and verification
                  </h2>
                  <p className="max-w-[54ch] text-sm leading-relaxed text-[#b9c0ba]">
                    Every material attribute preserves its original provenance. Listings missing
                    verified laboratory measurements remain{' '}
                    <span className="font-semibold text-[#dcb874]">Provisional</span> until
                    accredited testing completes.
                  </p>
                </div>

                <dl className="divide-y divide-white/12 border-y border-white/12">
                  <div className="grid gap-2 py-5 sm:grid-cols-12 sm:items-baseline">
                    <dt className="font-mono text-xs font-medium text-[#e0dcd3] sm:col-span-5">
                      Supplier declared (unverified)
                    </dt>
                    <dd className="text-xs leading-relaxed text-[#a3aba4] sm:col-span-7">
                      Entered by the supplier organisation. Treated as commercial declaration only
                      and never promoted to certified specification.
                    </dd>
                  </div>
                  <div className="grid gap-2 py-5 sm:grid-cols-12 sm:items-baseline">
                    <dt className="font-mono text-xs font-medium text-[#dcb874] sm:col-span-5">
                      AI extracted (draft)
                    </dt>
                    <dd className="text-xs leading-relaxed text-[#a3aba4] sm:col-span-7">
                      Structured draft extracted from operational notes or documents. Requires
                      explicit human confirmation before publication.
                    </dd>
                  </div>
                  <div className="grid gap-2 py-5 sm:grid-cols-12 sm:items-baseline">
                    <dt className="font-mono text-xs font-medium text-[#83cfa9] sm:col-span-5">
                      Laboratory verified
                    </dt>
                    <dd className="text-xs leading-relaxed text-[#a3aba4] sm:col-span-7">
                      Recorded directly by an accredited testing laboratory with sample custody and
                      traceable certificate metadata.
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="lg:col-span-6">
                <div className="h-full min-h-[280px] overflow-hidden rounded-[4px] bg-[#1a221e]">
                  <img
                    src="/images/lab-testing.jpg"
                    alt="Accredited materials testing laboratory bench with precision analytical scale and organic biomass crucibles"
                    width={1600}
                    height={900}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: Architectural Workspace Portal */}
        <section
          id="portal"
          className="scroll-mt-16 border-b border-[#e2dcd1] bg-[#f4f0e8] py-20 lg:py-24"
        >
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10">
            <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
              <div className="space-y-6 lg:col-span-5 lg:pt-2">
                <div className="space-y-3">
                  <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[#151916] sm:text-3xl">
                    Workspace portal
                  </h2>
                  <p className="text-sm leading-relaxed text-[#454b46]">
                    Sign in or register an organisation account to publish material passports,
                    configure buyer requirements, manage sample custody, or log laboratory test
                    certificates.
                  </p>
                </div>

                <dl className="divide-y divide-[#dad3c6] border-t border-[#dad3c6] text-xs">
                  <div className="flex items-baseline justify-between gap-4 py-3">
                    <dt className="font-medium text-[#151916]">Access control</dt>
                    <dd className="text-right text-[#454b46]">Server-enforced organisation RBAC</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 py-3">
                    <dt className="font-medium text-[#151916]">Auditability</dt>
                    <dd className="text-right text-[#454b46]">
                      Immutable log across trade &amp; lab actions
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 py-3">
                    <dt className="font-medium text-[#151916]">Supported roles</dt>
                    <dd className="text-right text-[#454b46]">
                      Suppliers · Buyers · Accredited Labs
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="lg:col-span-6 lg:col-start-7">
                <div className="rounded-[6px] border border-[#e2dcd1] bg-white p-7 sm:p-8">
                  <AuthFormPanel
                    mode={authMode}
                    onModeChange={(next) => setAuthMode(next)}
                    showSegmentedTabs
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Architectural Footer */}
      <footer className="bg-[#fcfbf8] text-[#454b46]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-10">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              <div className="flex items-center gap-2.5 text-[#151916]">
                <BrandMark className="h-5 w-5 shrink-0" />
                <span translate="no" className="font-display text-sm font-bold tracking-[0.06em]">
                  REVALORIS
                </span>
              </div>
              <p className="max-w-sm text-xs leading-relaxed text-[#696f68]">
                B2B nature valorisation marketplace turning eligible agricultural and non-hazardous
                industrial by-products into laboratory-verified circular raw materials.
              </p>
            </div>

            <div className="space-y-2.5 lg:col-span-2">
              <h2 className="text-xs font-semibold text-[#151916]">Platform</h2>
              <ul className="space-y-2 text-xs text-[#696f68]">
                <li>
                  <a href="#how-it-works" className="hover:text-[#151916]">
                    How it works
                  </a>
                </li>
                <li>
                  <a href="#feedstocks" className="hover:text-[#151916]">
                    Feedstocks
                  </a>
                </li>
                <li>
                  <a href="#trust-tiers" className="hover:text-[#151916]">
                    Trust model
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openDedicatedAuth('signin')}
                    className="hover:text-[#151916] cursor-pointer"
                  >
                    Sign in
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 lg:col-span-2">
              <h2 className="text-xs font-semibold text-[#151916]">Participants</h2>
              <ul className="space-y-2 text-xs text-[#696f68]">
                <li>Suppliers &amp; mills</li>
                <li>Industrial buyers</li>
                <li>Testing laboratories</li>
                <li>Compliance moderators</li>
              </ul>
            </div>

            <div className="space-y-2.5 lg:col-span-3">
              <h2 className="text-xs font-semibold text-[#151916]">Governance</h2>
              <ul className="space-y-2 text-xs text-[#696f68]">
                <li>Non-hazardous by-product scope</li>
                <li>Laboratory evidence separation</li>
                <li>Deterministic specification scoring</li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-2 border-t border-[#e2dcd1] pt-6 text-xs text-[#696f68] sm:flex-row sm:items-center sm:justify-between">
            <p>© 2026 REVALORIS Circular Materials Exchange</p>
            <p>Verified agricultural &amp; industrial nature valorisation platform</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
