import {
  Building2,
  Calculator,
  Compass,
  FlaskConical,
  FolderTree,
  GitCompare,
  Handshake,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShieldCheck,
  X,
} from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../features/auth/authContextStore'
import { BrandMark } from './BrandMark'
import { TrustBadge } from './TrustBadge'

interface NavItem {
  to: string
  label: string
  icon: ReactNode
  visible: boolean
}

export function AppShell({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()

  const roles = new Set(profile?.memberships.map((m) => m.role) ?? [])
  const isAdmin = profile?.platform_role === 'ADMIN'
  const hasAnyBusiness = (profile?.memberships.length ?? 0) > 0
  const primaryRoleLabel = isAdmin
    ? 'Platform Admin'
    : roles.has('LABORATORY')
      ? 'Laboratory Workspace'
      : roles.has('BUYER') && roles.has('SUPPLIER')
        ? 'Hybrid Organisation'
        : roles.has('BUYER')
          ? 'Buyer Workspace'
          : roles.has('SUPPLIER')
            ? 'Supplier Workspace'
            : 'Onboarding Pending'

  const navItems: NavItem[] = [
    {
      to: '/',
      label: 'Dashboard Overview',
      icon: <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />,
      visible: true,
    },
    {
      to: '/onboarding',
      label: 'Business Profile',
      icon: <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />,
      visible: true,
    },
    {
      to: '/materials',
      label: 'Materials & AI Assistant',
      icon: <Package className="h-4 w-4 shrink-0" aria-hidden="true" />,
      visible: roles.has('SUPPLIER') || !hasAnyBusiness || isAdmin,
    },
    {
      to: '/requirements',
      label: 'Matches & Requirements',
      icon: <GitCompare className="h-4 w-4 shrink-0" aria-hidden="true" />,
      visible: roles.has('BUYER') || !hasAnyBusiness || isAdmin,
    },
    {
      to: '/applications',
      label: 'Suggested Applications',
      icon: <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />,
      visible: true,
    },
    {
      to: '/enquiries',
      label: 'Enquiries & Exchanges',
      icon: <Handshake className="h-4 w-4 shrink-0" aria-hidden="true" />,
      visible: roles.has('BUYER') || roles.has('SUPPLIER') || isAdmin,
    },
    {
      to: '/labs',
      label: 'Samples & Lab Tests',
      icon: <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />,
      visible: roles.has('LABORATORY') || isAdmin,
    },
    {
      to: '/value',
      label: 'Value Calculator',
      icon: <Calculator className="h-4 w-4 shrink-0" aria-hidden="true" />,
      visible: true,
    },
    {
      to: '/categories',
      label: 'Material Taxonomy',
      icon: <FolderTree className="h-4 w-4 shrink-0" aria-hidden="true" />,
      visible: true,
    },
    {
      to: '/moderation',
      label: 'Platform Moderation',
      icon: <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />,
      visible: isAdmin,
    },
  ].filter((item) => item.visible)

  const currentNavTitle =
    navItems.find((item) =>
      item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to),
    )?.label ?? 'REVALORIS Workspace'

  const linkClasses = ({ isActive }: { isActive: boolean }) =>
    `rv-btn flex min-h-[40px] items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium ${
      isActive
        ? 'bg-[#1e6a4b] text-white shadow-xs'
        : 'text-[#d5e4da] hover:bg-white/10 hover:text-white'
    }`

  return (
    <div className="min-h-screen bg-[#f2f5f1] text-[#132a22] lg:flex">
      <a href="#workspace-content" className="skip-link">
        Skip to workspace content
      </a>

      <aside
        aria-label="Workspace sidebar"
        className={`${
          mobileOpen ? 'fixed inset-0 z-40 flex flex-col bg-[#0f3426]' : 'hidden'
        } w-full shrink-0 flex-col justify-between bg-[#0f3426] p-4 text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:border-r lg:border-[#0a251b]`}
      >
        <div className="space-y-5 overflow-y-auto">
          <div className="flex items-center justify-between gap-2 border-b border-white/12 pb-3.5">
            <div className="flex items-center gap-2.5">
              <BrandMark className="h-7 w-7 shrink-0" />
              <div>
                <span className="block text-base font-bold tracking-tight text-white">
                  REVALORIS
                </span>
                <span className="block text-[10px] font-medium tracking-wider text-[#9ec4ae] uppercase">
                  Circular Exchange
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close workspace menu"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md text-[#d5e4da] hover:bg-white/10 lg:hidden"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="rounded-lg border border-white/15 bg-white/8 px-3 py-2.5">
            <p className="text-[11px] font-medium text-[#9ec4ae] uppercase tracking-wide">
              Active scope
            </p>
            <p className="mt-0.5 text-sm font-semibold text-white">{primaryRoleLabel}</p>
            {profile && (
              <p className="truncate text-xs text-[#cde0d4]">{profile.full_name}</p>
            )}
          </div>

          <nav aria-label="Workspace navigation" className="space-y-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={linkClasses}
                onClick={() => setMobileOpen(false)}
              >
                {item.icon}
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="mt-4 space-y-3 border-t border-white/12 pt-3 text-[11px] leading-relaxed text-[#a8cbb6]">
          <p>Server RBAC and verified laboratory evidence gates are enforced via FastAPI.</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[#d9e2da] bg-white/95 backdrop-blur-xs">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-expanded={mobileOpen}
                aria-label="Open workspace menu"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md border border-[#d4ddd6] text-[#132a22] lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <h2 className="text-sm font-semibold text-[#132a22] sm:text-base">
                {currentNavTitle}
              </h2>
            </div>

            <div className="flex items-center gap-3">
              {isAdmin && (
                <div className="hidden sm:block">
                  <TrustBadge variant="IMPACT_SUPPORTED" customLabel="Platform Admin" />
                </div>
              )}
              <button
                type="button"
                onClick={() => void signOut()}
                className="rv-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#c3d0c6] bg-white px-3 py-1.5 text-xs font-semibold text-[#132a22] hover:bg-[#f2f5f1]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </header>

        <main
          id="workspace-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6"
        >
          {children}
        </main>
      </div>
    </div>
  )
}
