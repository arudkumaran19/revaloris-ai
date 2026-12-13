import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {
  Building2,
  Calculator,
  ClipboardCheck,
  Compass,
  FlaskConical,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageSearch,
  Scale,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useAuth } from '../features/auth/authContextStore'
import type { MembershipRole } from '../lib/types'
import { BrandMark } from './BrandMark'

interface NavItem {
  to: string
  label: string
  icon: ReactNode
  adminOnly?: boolean
  roles?: MembershipRole[]
}

interface NavGroup {
  heading: string
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    heading: 'Marketplace',
    items: [
      {
        to: '/',
        label: 'Overview',
        icon: <LayoutDashboard className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />,
      },
      {
        to: '/materials',
        label: 'Materials & Drafts',
        icon: <PackageSearch className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />,
      },
      {
        to: '/applications',
        label: 'Applications',
        icon: <Compass className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />,
      },
      {
        to: '/categories',
        label: 'Taxonomy',
        icon: <Layers className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />,
      },
    ],
  },
  {
    heading: 'Trade & Verification',
    items: [
      {
        to: '/requirements',
        label: 'Buyer Matching',
        icon: <Scale className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />,
        roles: ['BUYER'],
      },
      {
        to: '/value',
        label: 'Value Calculator',
        icon: <Calculator className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />,
      },
      {
        to: '/enquiries',
        label: 'Enquiries & Exchanges',
        icon: <ClipboardCheck className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />,
        roles: ['SUPPLIER', 'BUYER'],
      },
      {
        to: '/labs',
        label: 'Lab Workspace',
        icon: <FlaskConical className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />,
        roles: ['SUPPLIER', 'BUYER', 'LABORATORY'],
      },
    ],
  },
  {
    heading: 'Organisation',
    items: [
      {
        to: '/onboarding',
        label: 'Organisations',
        icon: <Building2 className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />,
      },
      {
        to: '/moderation',
        label: 'Moderation & Audit',
        icon: <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />,
        adminOnly: true,
      },
    ],
  },
]

export function AppShell({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const location = useLocation()
  const activeMemberships = (profile?.memberships ?? []).filter((m) => m.status === 'ACTIVE')
  const roles = new Set(activeMemberships.map((m) => m.role))
  const isAdmin = profile?.platform_role === 'ADMIN'
  const displayRoles = [
    ...(profile?.platform_role ? [profile.platform_role] : []),
    ...Array.from(roles),
  ]

  function isNavItemVisible(item: NavItem): boolean {
    if (item.adminOnly) return isAdmin
    if (isAdmin) return true
    if (!item.roles) return true
    return item.roles.some((r) => roles.has(r))
  }

  useEffect(() => {
    if (!mobileMenuOpen) return
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [mobileMenuOpen])

  const allVisibleItems = NAV_GROUPS.flatMap((group) => group.items.filter(isNavItemVisible))

  const currentNav = allVisibleItems.find((item) =>
    item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to),
  )

  const headerScopeLabel = !profile
    ? null
    : isAdmin
      ? 'Platform Admin'
      : activeMemberships.length > 0
        ? activeMemberships.length === 1
          ? '1 organisation'
          : `${activeMemberships.length} organisations`
        : profile.memberships.length > 0
          ? 'Membership pending'
          : 'Onboarding pending'

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#f4f0e8] text-[#151916]">
      <div className="flex h-14 items-center justify-between border-b border-[#e2dcd1] px-4">
        <NavLink to="/" className="flex min-w-0 items-center gap-2.5 text-[#151916]">
          <BrandMark className="h-5 w-5 shrink-0" />
          <span translate="no" className="truncate font-display text-sm font-bold tracking-[0.06em]">
            REVALORIS
          </span>
        </NavLink>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="flex min-h-11 min-w-11 items-center justify-center rounded-[4px] text-[#696f68] hover:bg-[#eae3d7] lg:hidden cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <nav
        className="flex-1 overflow-y-auto overscroll-contain px-3 py-5"
        aria-label="Primary workspace navigation"
      >
        {NAV_GROUPS.map((group, groupIdx) => {
          const items = group.items.filter(isNavItemVisible)
          if (items.length === 0) return null
          return (
            <div key={group.heading} className={groupIdx > 0 ? 'mt-6' : ''}>
              <p className="mb-1.5 px-2.5 text-[11px] font-medium text-[#696f68]">
                {group.heading}
              </p>
              <div className="space-y-0.5">
                {items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `group flex min-h-9 items-center justify-between gap-2.5 rounded-[5px] px-2.5 py-1.5 text-[13px] transition-colors ${
                        isActive
                          ? 'bg-[#e7e1d5] font-semibold text-[#151916]'
                          : 'font-medium text-[#454b46] hover:bg-[#ece6db] hover:text-[#151916]'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span className={isActive ? 'text-[#144a37]' : 'text-[#696f68] group-hover:text-[#151916]'}>
                            {item.icon}
                          </span>
                          <span className="truncate">{item.label}</span>
                        </span>
                        {isActive && (
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#144a37]"
                            aria-hidden="true"
                          />
                        )}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          )
        })}
      </nav>

      <div className="border-t border-[#e2dcd1] p-4 text-xs space-y-3">
        {profile && (
          <div className="space-y-1">
            <div className="break-words font-semibold leading-snug text-[#151916]">
              {profile.full_name}
            </div>
            <div className="truncate text-[11px] text-[#696f68]">{profile.email}</div>
            <p className="pt-1 font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-[#144a37]">
              {displayRoles.length > 0 ? displayRoles.join(' · ') : 'MEMBER'}
            </p>
            {activeMemberships.length > 0 ? (
              <p className="truncate text-[11px] text-[#696f68]">
                {activeMemberships.length === 1
                  ? activeMemberships[0].business_name
                  : `${activeMemberships.length} active organisations`}
              </p>
            ) : (
              <NavLink
                to="/onboarding"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-block text-[11px] font-medium text-[#144a37] underline-offset-2 hover:underline"
              >
                Complete organisation setup
              </NavLink>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={() => void signOut()}
          className="rv-btn flex min-h-9 w-full items-center justify-center gap-2 rounded-[4px] border border-[#cbc3b5] bg-white px-3 py-1.5 text-xs font-medium text-[#151916] hover:bg-[#fcfbf8] cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5 text-[#696f68]" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#fcfbf8] text-[#151916] lg:flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[4px] focus:bg-[#151916] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to workspace content
      </a>

      {/* Desktop persistent left rail */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-[256px] lg:flex-col lg:border-r lg:border-[#e2dcd1]">
        {sidebarContent}
      </aside>

      {/* Mobile & Tablet slide-over drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation"
        >
          <div
            className="fixed inset-0 bg-[#111815]/45 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="rv-drawer-enter relative z-10 w-72 max-w-[85vw] border-r border-[#e2dcd1] shadow-2xl overscroll-contain">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main viewport container */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:pl-[256px]">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-[#e2dcd1] bg-[#fcfbf8]/95 px-4 backdrop-blur-sm sm:px-6 lg:px-10">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex min-h-11 min-w-11 items-center justify-center rounded-[4px] border border-[#cbc3b5] text-[#151916] hover:bg-[#f4f0e8] lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 truncate text-xs text-[#696f68]">
              <span translate="no" className="hidden sm:inline font-medium text-[#696f68]">
                REVALORIS
              </span>
              <span className="hidden sm:inline text-[#cbc3b5]">/</span>
              <span className="truncate font-semibold text-[#151916]">
                {currentNav?.label ?? 'Workspace'}
              </span>
            </div>
          </div>

          {headerScopeLabel && (
            <span className="shrink-0 whitespace-nowrap font-mono text-[11px] font-medium text-[#454b46]">
              {headerScopeLabel}
            </span>
          )}
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 py-7 sm:px-6 lg:px-10 lg:py-9"
        >
          {children}
        </main>
      </div>
    </div>
  )
}
