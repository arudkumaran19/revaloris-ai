import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { ErrorAlert, LoadingState } from './components/FeedbackStates'
import { useAuth } from './features/auth/authContextStore'
import { AuthGate } from './features/auth/AuthGate'
import { OnboardingPage } from './features/businesses/OnboardingPage'
import { CategoriesPage, OverviewPage } from './features/categories/OverviewAndCategoriesPage'

function UpcomingSection({ title, description }: { title: string; description: string }) {
  return (
    <section className="rounded-xl border border-[#d4ddd6] bg-white p-6">
      <h1 className="text-xl font-bold text-[#132a22]">{title}</h1>
      <p className="mt-2 text-sm text-[#4a6258]">{description}</p>
    </section>
  )
}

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
        <Route
          path="/applications"
          element={
            <UpcomingSection
              title="Curated application knowledge"
              description="Grounded application recommendations and source citations are wired via GET /api/v1/applications."
            />
          }
        />
        <Route
          path="/materials"
          element={
            <UpcomingSection
              title="Material passports & AI extraction"
              description="AI draft extraction and supplier material passport management workspace."
            />
          }
        />
        <Route
          path="/requirements"
          element={
            <UpcomingSection
              title="Buyer requirements & deterministic matching"
              description="Buyer requirement creation, match generation, and AI match explanation workspace."
            />
          }
        />
        <Route
          path="/value"
          element={
            <UpcomingSection
              title="Circular value estimate calculator"
              description="Functional-unit cost comparison calculator returning labelled ESTIMATE projections."
            />
          }
        />
        <Route
          path="/enquiries"
          element={
            <UpcomingSection
              title="Enquiries, samples & exchanges"
              description="B2B enquiry negotiation, sample tracking, agreements, and completed exchanges."
            />
          }
        />
        <Route
          path="/labs"
          element={
            <UpcomingSection
              title="Laboratory verification"
              description="Laboratory accreditation scope registration and test measurement submission."
            />
          }
        />
        <Route
          path="/moderation"
          element={
            <UpcomingSection
              title="Platform moderation"
              description="Admin verification of pending businesses, laboratories, reports, and audit logs."
            />
          }
        />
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
