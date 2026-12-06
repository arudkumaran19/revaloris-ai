import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { ErrorAlert, LoadingState } from './components/FeedbackStates'
import { ApplicationsPage } from './features/applications/ApplicationsPage'
import { useAuth } from './features/auth/authContextStore'
import { AuthGate } from './features/auth/AuthGate'
import { MfaChallengeCard } from './features/auth/MfaChallengeCard'
import { OnboardingPage } from './features/businesses/OnboardingPage'
import { CategoriesPage, OverviewPage } from './features/categories/OverviewAndCategoriesPage'
import { EnquiriesPage } from './features/enquiries/EnquiriesPage'
import { LabWorkspacePage } from './features/labs/LabWorkspacePage'
import { MaterialsPage } from './features/materials/MaterialsPage'
import { ModerationPage } from './features/moderation/ModerationPage'
import { RequirementsPage } from './features/requirements/RequirementsPage'
import { ValueCalculatorPage } from './features/value/ValueCalculatorPage'
import { ApiClientError } from './lib/api'

function AuthenticatedWorkspace() {
  const { isSessionLoading, isProfileLoading, session, profile, profileError, refreshProfile } =
    useAuth()

  if (isSessionLoading) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <LoadingState label="Checking authentication session..." />
      </div>
    )
  }

  if (!session) {
    return <AuthGate />
  }

  if (isProfileLoading) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <LoadingState label="Loading your REVALORIS profile..." />
      </div>
    )
  }

  if (profileError instanceof ApiClientError && profileError.code === 'MFA_REQUIRED') {
    return <MfaChallengeCard />
  }

  if (profileError || !profile) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <ErrorAlert error={profileError} onRetry={() => void refreshProfile()} />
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

export default function App() {
  return (
    <BrowserRouter>
      <AuthenticatedWorkspace />
    </BrowserRouter>
  )
}
