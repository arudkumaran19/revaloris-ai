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
import { BrandMark } from './BrandMark'
import { TrustBadge } from './TrustBadge'

interface NavItem {
  to: string
  label: string
  icon: ReactNode
  adminOnly?: boolean
  labFocus?: boolean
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
        icon: <LayoutDashboard className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
      },
      {
        to: '/materials',
        label: 'Materials & AI Drafts',
        icon: <PackageSearch className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
      },
      {
        to: '/applications',
        label: 'Application Discovery',
        icon: <Compass className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
      },
      {
        to: '/categories',
        label: 'Material Taxonomy',
        icon: <Layers className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
      },
    ],
  },
  {
    heading: 'Trade & Verification',
    items: [
      {
        to: '/requirements',
        label: 'Buyer Matching',
        icon: <Scale className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
      },
      {
        to: '/value',
        label: 'Value Calculator',
        icon: <Calculator className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
      },
      {
        to: '/enquiries',
        label: 'Enquiries & Exchanges',
        icon: <ClipboardCheck className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
      },
      {
        to: '/labs',
        label: 'Laboratory Workspace',
        icon: <FlaskConical className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
        labFocus: true,
      },
    ],
  },
  {
    heading: 'Organisation',
    items: [
      {
        to: '/onboarding',
        label: 'Organisations',
        icon: <Building2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
      },
      {
        to: '/moderation',
        label: 'Moderation & Audit',
        icon: <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
        adminOnly: true,
      },
    ],
  },
]

export function AppShell({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const location = useLocation()
  const roles = new Set(profile?.memberships.map((m) => m.role) ?? [])
  const isAdmin = profile?.platform_role === 'ADMIN'
  const isLab = roles.has('LABORATORY')
  const displayRoles = [
    ...(profile?.platform_role ? [profile.platform_role] : []),
    ...Array.from(roles),
  ]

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

  const allVisibleItems = NAV_GROUPS.flatMap((group) =>
    group.items.filter((item) => !item.adminOnly || isAdmin),
  )

  const currentNav = allVisibleItems.find((item) =>
    item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to),
  )

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#fafbf9] text-[#14221d]">
      <div className="flex items-center justify-between border-b border-[#e3e7e3] px-4 py-4">
        <NavLink to="/" className="flex items-center gap-2.5 min-w-0">
          <BrandMark className="h-8 w-8 shrink-0" />
          <span className="min-w-0">
            <span translate="no" className="block truncate text-sm font-semibold tracking-tight text-[#14221d]">
              REVALORIS
            </span>
            <span className="block truncate text-[11px] font-medium text-[#5f7068]">
              Circular Exchange
            </span>
          </span>
        </NavLink>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="flex min-h-11 min-w-11 items-center justify-center rounded-md text-[#5f7068] hover:bg-[#eef2ee] lg:hidden cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <nav
        className="flex-1 overflow-y-auto overscroll-contain px-3 py-4"
        aria-label="Primary workspace navigation"
      >
        {NAV_GROUPS.map((group, groupIdx) => {
          const items = group.items.filter((item) => !item.adminOnly || isAdmin)
          if (items.length === 0) return null
          return (
            <div key={group.heading} className={groupIdx > 0 ? 'mt-6' : ''}>
              <p className="mb-2 px-3 text-[11px] font-medium text-[#5f7068]">
                {group.heading}
              </p>
              <div className="space-y-1">
                {items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-9 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#eaf2ee] text-[#164e36] ring-1 ring-inset ring-[#c7ddd0]'
                          : 'text-[#43534c] hover:bg-[#f1f4f1] hover:text-[#14221d]'
                      }`
                    }
                  >
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                    {item.labFocus && !isLab && !isAdmin && (
                      <span className="ml-auto shrink-0 rounded border border-[#e3e7e3] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#5f7068]">
                        Verify
                      </span>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          )
        })}
      </nav>

      <div className="border-t border-[#e3e7e3] bg-white/80 p-3.5 text-xs space-y-2.5">
        {profile && (
          <div className="space-y-1.5 px-1">
            <div className="truncate font-semibold text-[#14221d]">{profile.full_name}</div>
            <div className="truncate text-[11px] text-[#5f7068]">{profile.email}</div>
            <div className="flex flex-wrap gap-1 pt-0.5">
              {displayRoles.length > 0 ? (
                displayRoles.map((r) => (
                  <span
                    key={r}
                    className="rounded border border-[#dce4dd] bg-[#f4f6f4] px-1.5 py-0.5 text-[10px] font-medium text-[#43534c]"
                  >
                    {r}
                  </span>
                ))
              ) : (
                <span className="rounded border border-[#dce4dd] bg-[#f4f6f4] px-1.5 py-0.5 text-[10px] font-medium text-[#5f7068]">
                  MEMBER
                </span>
              )}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => void signOut()}
          className="rv-btn flex min-h-9 w-full items-center justify-center gap-2 rounded-lg border border-[#d3dbd4] bg-white px-3 py-1.5 text-xs font-medium text-[#14221d] hover:bg-[#f1f4f1] cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5 text-[#5f7068]" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#f7f8f6] text-[#14221d] lg:flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-[#164e36] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to workspace content
      </a>

      {/* Desktop persistent left rail */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-[#e3e7e3]">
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
            className="fixed inset-0 bg-[#14221d]/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="rv-drawer-enter relative z-10 w-72 max-w-[85vw] border-r border-[#e3e7e3] shadow-2xl overscroll-contain">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main viewport container */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-[#e3e7e3] bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-[#d3dbd4] text-[#14221d] hover:bg-[#f1f4f1] lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-xs text-[#5f7068] truncate">
              <span translate="no" className="hidden sm:inline font-medium text-[#5f7068]">
                REVALORIS
              </span>
              <span className="hidden sm:inline text-[#c7d1ca]">/</span>
              <span className="truncate font-semibold text-[#14221d]">
                {currentNav?.label ?? 'Workspace'}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {profile && (
              <TrustBadge
                variant={isAdmin || profile.memberships.length > 0 ? 'ACTIVE' : 'PENDING_VERIFICATION'}
                customLabel={
                  isAdmin
                    ? 'Platform Admin'
                    : profile.memberships.length > 0
                      ? profile.memberships.length === 1
                        ? '1 organisation'
                        : `${profile.memberships.length} organisations`
                      : 'Onboarding pending'
                }
              />
            )}
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
        >
          {children}
        </main>
      </div>
    </div>
  )
}
