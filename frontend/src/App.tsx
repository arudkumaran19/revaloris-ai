import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { ErrorAlert, LoadingState } from './components/FeedbackStates'
import { ToastProvider } from './components/ui/Toast'
import { ApiClientError } from './lib/api'
import { ApplicationsPage } from './features/applications/ApplicationsPage'
import { AuthGate } from './features/auth/AuthGate'
import { AuthProvider } from './features/auth/AuthProvider'
import { useAuth } from './features/auth/authContextStore'
import { MfaChallengeCard } from './features/auth/MfaChallengeCard'
import { OnboardingPage } from './features/businesses/OnboardingPage'
import { CategoriesPage, OverviewPage } from './features/categories/OverviewAndCategoriesPage'
import { EnquiriesPage } from './features/enquiries/EnquiriesPage'
import { LabWorkspacePage } from './features/labs/LabWorkspacePage'
import { MaterialsPage } from './features/materials/MaterialsPage'
import { ModerationPage } from './features/moderation/ModerationPage'
import { RequirementsPage } from './features/requirements/RequirementsPage'
import { ValueCalculatorPage } from './features/value/ValueCalculatorPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
})

function AuthenticatedWorkspace() {
  const {
    session,
    profile,
    isSessionLoading,
    isProfileLoading,
    profileError,
    isPasswordRecovery,
    refreshProfile,
    signOut,
  } = useAuth()

  if (isSessionLoading) {
    return (
      <div className="min-h-screen bg-[#f7f8f6] flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <LoadingState label="Checking browser session..." />
        </div>
      </div>
    )
  }

  if (!session || isPasswordRecovery) {
    return <AuthGate />
  }

  if (isProfileLoading) {
    return (
      <div className="min-h-screen bg-[#f7f8f6] flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <LoadingState label="Validating RBAC profile via FastAPI..." />
        </div>
      </div>
    )
  }

  if (profileError instanceof ApiClientError && profileError.code === 'MFA_REQUIRED') {
    return <MfaChallengeCard />
  }

  if (profileError || !profile) {
    return (
      <div className="min-h-screen bg-[#f7f8f6] flex items-center justify-center p-6">
        <div className="w-full max-w-lg space-y-4">
          <ErrorAlert error={profileError} onRetry={() => void refreshProfile()} />
          <button
            type="button"
            onClick={() => void signOut()}
            className="text-xs font-medium text-[#164e36] hover:underline cursor-pointer"
          >
            Sign out and switch account
          </button>
        </div>
      </div>
    )
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/categories" element={<CategoriesPage />} />
        <Route path="/applications" element={<ApplicationsPage />} />
        <Route path="/materials" element={<MaterialsPage />} />
        <Route path="/requirements" element={<RequirementsPage />} />
        <Route path="/value" element={<ValueCalculatorPage />} />
        <Route path="/enquiries" element={<EnquiriesPage />} />
        <Route path="/labs" element={<LabWorkspacePage />} />
        <Route path="/moderation" element={<ModerationPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  )
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <AuthenticatedWorkspace />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  )
}

export default App
