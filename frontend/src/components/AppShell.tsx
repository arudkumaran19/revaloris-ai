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
import { NavLink } from 'react-router-dom'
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

  const roles = new Set(profile?.memberships.map((m) => m.role) ?? [])
  const isAdmin = profile?.platform_role === 'ADMIN'
  const hasAnyBusiness = (profile?.memberships.length ?? 0) > 0

  const navItems: NavItem[] = [
    {
      to: '/',
      label: 'Workspace overview',
      icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
      visible: true,
    },
    {
      to: '/onboarding',
      label: 'Business onboarding',
      icon: <Building2 className="h-4 w-4" aria-hidden="true" />,
      visible: true,
    },
    {
      to: '/categories',
      label: 'Material categories',
      icon: <FolderTree className="h-4 w-4" aria-hidden="true" />,
      visible: true,
    },
    {
      to: '/applications',
      label: 'Application knowledge',
      icon: <Compass className="h-4 w-4" aria-hidden="true" />,
      visible: true,
    },
    {
      to: '/materials',
      label: 'Material passports & AI',
      icon: <Package className="h-4 w-4" aria-hidden="true" />,
      visible: roles.has('SUPPLIER') || !hasAnyBusiness || isAdmin,
    },
    {
      to: '/requirements',
      label: 'Requirements & matching',
      icon: <GitCompare className="h-4 w-4" aria-hidden="true" />,
      visible: roles.has('BUYER') || !hasAnyBusiness || isAdmin,
    },
    {
      to: '/value',
      label: 'Circular value estimate',
      icon: <Calculator className="h-4 w-4" aria-hidden="true" />,
      visible: true,
    },
    {
      to: '/enquiries',
      label: 'Enquiries & exchanges',
      icon: <Handshake className="h-4 w-4" aria-hidden="true" />,
      visible: roles.has('BUYER') || roles.has('SUPPLIER') || isAdmin,
    },
    {
      to: '/labs',
      label: 'Laboratory verification',
      icon: <FlaskConical className="h-4 w-4" aria-hidden="true" />,
      visible: roles.has('LABORATORY') || isAdmin,
    },
    {
      to: '/moderation',
      label: 'Platform moderation',
      icon: <ShieldCheck className="h-4 w-4" aria-hidden="true" />,
      visible: isAdmin,
    },
  ].filter((item) => item.visible)

  const linkClasses = ({ isActive }: { isActive: boolean }) =>
    `rv-btn flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium ${
      isActive
        ? 'bg-[#185a3f] text-white'
        : 'text-[#254438] hover:bg-[#e5ede6] hover:text-[#132a22]'
    }`

  return (
    <div className="min-h-screen bg-[#f3f5f1] text-[#132a22]">
      <a href="#workspace-content" className="skip-link">
        Skip to workspace content
      </a>

      <header className="sticky top-0 z-30 border-b border-[#d4ddd6] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Close workspace menu' : 'Open workspace menu'}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md border border-[#d4ddd6] text-[#132a22] lg:hidden"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
            <div className="flex items-center gap-2.5">
              <BrandMark className="h-6 w-6 shrink-0" />
              <span className="text-lg font-bold tracking-tight text-[#132a22]">REVALORIS</span>
              <span className="hidden border-l border-[#d4ddd6] pl-2.5 text-xs font-medium text-[#4a6258] sm:inline">
                Circular Materials Workspace
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {profile && (
              <div className="hidden items-center gap-2 sm:flex">
                <span className="text-xs font-medium text-[#4a6258]">{profile.full_name}</span>
                {isAdmin && <TrustBadge variant="IMPACT_SUPPORTED" customLabel="Platform admin" />}
              </div>
            )}
            <button
              type="button"
              onClick={() => void signOut()}
              className="rv-btn inline-flex items-center gap-1.5 rounded-md border border-[#c3d0c6] bg-white px-3 py-1.5 text-xs font-semibold text-[#132a22] hover:bg-[#f3f5f1]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6 sm:px-6">
        <aside
          className={`${
            mobileOpen ? 'rv-drawer-enter block' : 'hidden'
          } w-full shrink-0 rounded-xl border border-[#d4ddd6] bg-[#f7f9f6] p-3 lg:block lg:w-64 lg:self-start`}
        >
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

          <div className="mt-4 border-t border-[#e5ece6] px-2 pt-3 text-xs text-[#4a6258]">
            Access checks and verification gates are enforced by the FastAPI server.
          </div>
        </aside>

        <main id="workspace-content" tabIndex={-1} className="min-w-0 flex-1 space-y-6">
          {children}
        </main>
      </div>
    </div>
  )
}
