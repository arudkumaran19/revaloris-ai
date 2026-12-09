import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, MapPin, Phone, UserCheck } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { StepProgress } from '../../components/EnterprisePrimitives'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { useToast } from '../../components/ui/toastStore'
import type { BusinessType, MembershipRole } from '../../lib/types'
import { useAuth } from '../auth/authContextStore'
import { fetchMyBusinesses, registerBusiness } from './businessApi'

const BUSINESS_TYPES: { value: BusinessType; label: string }[] = [
  { value: 'SUPPLIER', label: 'Supplier (by-product generator)' },
  { value: 'BUYER', label: 'Buyer (industrial re-user)' },
  { value: 'LABORATORY', label: 'Testing laboratory' },
  { value: 'HYBRID', label: 'Hybrid (supplier and buyer)' },
]

const ALL_ROLES: MembershipRole[] = ['SUPPLIER', 'BUYER', 'LABORATORY']

export function OnboardingPage() {
  const { accessToken, profile, refreshProfile } = useAuth()
  const { pushToast } = useToast()
  const queryClient = useQueryClient()

  const [legalName, setLegalName] = useState('')
  const [registrationNumber, setRegistrationNumber] = useState('')
  const [industryCategory, setIndustryCategory] = useState('')
  const [businessType, setBusinessType] = useState<BusinessType>('SUPPLIER')
  const [businessRoles, setBusinessRoles] = useState<MembershipRole[]>(['SUPPLIER'])
  const [membershipRole, setMembershipRole] = useState<MembershipRole>('SUPPLIER')
  const [district, setDistrict] = useState('')
  const [address, setAddress] = useState('')
  const [representativeName, setRepresentativeName] = useState(profile?.full_name ?? '')
  const [contactEmail, setContactEmail] = useState(profile?.email ?? '')
  const [contactNumber, setContactNumber] = useState('')
  const [createdBanner, setCreatedBanner] = useState<string | null>(null)

  const businessesQuery = useQuery({
    queryKey: ['businesses', 'me', accessToken],
    queryFn: () => fetchMyBusinesses(accessToken!),
    enabled: Boolean(accessToken),
  })

  const createMutation = useMutation({
    mutationFn: () =>
      registerBusiness(accessToken!, {
        legal_name: legalName.trim(),
        registration_number: registrationNumber.trim() || null,
        industry_category: industryCategory.trim() || null,
        business_type: businessType,
        business_roles: businessRoles,
        membership_role: membershipRole,
        address: address.trim(),
        district: district.trim(),
        contact_email: contactEmail.trim(),
        contact_number: contactNumber.trim(),
        representative_name: representativeName.trim(),
      }),
    onSuccess: async (result) => {
      const msg = `Registered business (${result.business_id}) with initial status ${result.verification_status}. Draft listings or requirements are permitted while verification is pending; platform admin approval activates publishing and matching.`
      setCreatedBanner(msg)
      pushToast({
        tone: 'success',
        title: 'Organisation submitted',
        description: `Status: ${result.verification_status}`,
      })
      setLegalName('')
      setRegistrationNumber('')
      setIndustryCategory('')
      setAddress('')
      setDistrict('')
      setContactNumber('')
      await queryClient.invalidateQueries({ queryKey: ['businesses', 'me'] })
      await refreshProfile()
    },
    onError: (err) => {
      pushToast({
        tone: 'error',
        title: 'Onboarding submission failed',
        description: err instanceof Error ? err.message : undefined,
      })
    },
  })

  function handleToggleRole(role: MembershipRole) {
    setBusinessRoles((current) => {
      const exists = current.includes(role)
      if (exists && current.length === 1) {
        return current
      }
      const next = exists ? current.filter((item) => item !== role) : [...current, role]
      if (!next.includes(membershipRole)) {
        setMembershipRole(next[0])
      }
      return next
    })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCreatedBanner(null)
    createMutation.mutate()
  }

  const hasBusinesses = (businessesQuery.data?.businesses.length ?? 0) > 0
  const hasActiveBusiness = (businessesQuery.data?.businesses ?? []).some(
    (b) => b.verification_status === 'ACTIVE',
  )

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Overview', to: '/' }, { label: 'Organisations' }]}
        title="Business onboarding &amp; verification status"
        description="Registered entities stay in pending review until approved by a platform administrator. Active status unlocks publishing and buyer enquiries."
      />

      <StepProgress
        steps={[
          {
            label: 'Register entity',
            state: hasBusinesses ? 'done' : 'active',
          },
          {
            label: 'Admin compliance review',
            state: hasActiveBusiness ? 'done' : hasBusinesses ? 'active' : 'pending',
          },
          {
            label: 'Publish & match access',
            state: hasActiveBusiness ? 'done' : 'pending',
          },
        ]}
      />

      {/* Registered Organisations Grid */}
      <section aria-labelledby="registered-businesses-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="registered-businesses-heading" className="text-lg font-semibold text-[#14221d]">
            Your organisations
          </h2>
          {businessesQuery.data && (
            <span className="text-xs font-medium text-[#5f7068] tabular-nums">
              {businessesQuery.data.businesses.length} registered
            </span>
          )}
        </div>

        {businessesQuery.isLoading && (
          <LoadingState variant="cards" label="Loading registered businesses…" />
        )}
        {businessesQuery.isError && (
          <ErrorAlert
            error={businessesQuery.error}
            onRetry={() => void businessesQuery.refetch()}
          />
        )}

        {businessesQuery.data && businessesQuery.data.businesses.length === 0 && (
          <EmptyState
            title="No organisation registered yet"
            description="Submit the onboarding form below to register your supplier, buyer, or laboratory business."
          />
        )}

        {businessesQuery.data && businessesQuery.data.businesses.length > 0 && (
          <div
            className={`grid gap-4 ${
              businessesQuery.data.businesses.length > 1 ? 'md:grid-cols-2' : 'max-w-2xl'
            }`}
          >
            {businessesQuery.data.businesses.map((biz) => (
              <article key={biz.business_id} className="rv-card p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-[#164e36]" aria-hidden="true" />
                      <h3 className="text-sm font-semibold text-[#14221d]">{biz.legal_name}</h3>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-[#5f7068]">{biz.business_id}</p>
                  </div>
                  <TrustBadge
                    variant={biz.verification_status}
                    customLabel={
                      biz.verification_status === 'ACTIVE' ? 'Verified entity' : undefined
                    }
                  />
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 border-t border-[#eef1ee] pt-3 text-xs">
                  <div>
                    <dt className="text-[#5f7068]">Roles</dt>
                    <dd className="mt-0.5 font-medium text-[#14221d]">
                      {biz.business_roles.join(', ')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5f7068]">District</dt>
                    <dd className="mt-0.5 inline-flex items-center gap-1 font-medium text-[#14221d]">
                      <MapPin className="h-3 w-3 text-[#5f7068]" aria-hidden="true" />
                      <span>{biz.district}</span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5f7068]">Representative</dt>
                    <dd className="mt-0.5 inline-flex items-center gap-1 font-medium text-[#14221d]">
                      <UserCheck className="h-3 w-3 text-[#5f7068]" aria-hidden="true" />
                      <span>{biz.representative_name}</span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5f7068]">Contact</dt>
                    <dd className="mt-0.5 inline-flex items-center gap-1 font-medium text-[#14221d]">
                      <Phone className="h-3 w-3 text-[#5f7068]" aria-hidden="true" />
                      <span className="truncate">{biz.contact_number}</span>
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Register New Organisation Form */}
      <section aria-labelledby="onboarding-form-heading" className="rv-card p-6 space-y-5">
        <div>
          <h2 id="onboarding-form-heading" className="text-lg font-semibold text-[#14221d]">
            Register a new organisation
          </h2>
        </div>

        {createdBanner && (
          <div
            role="status"
            className="rounded-lg border border-[#b8dac6] bg-[#ecf6f0] p-4 text-xs text-[#145338]"
          >
            {createdBanner}
          </div>
        )}

        {createMutation.isError && <ErrorAlert error={createMutation.error} />}

        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="biz-legal-name" className="block text-xs font-medium text-[#14221d]">
              Legal organisation name
            </label>
            <input
              id="biz-legal-name"
              type="text"
              required
              minLength={2}
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              placeholder="Lanka Rice Mills (Pvt) Ltd"
              className="rv-input mt-1"
            />
          </div>

          <div>
            <label htmlFor="biz-type" className="block text-xs font-medium text-[#14221d]">
              Primary business type
            </label>
            <select
              id="biz-type"
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value as BusinessType)}
              className="rv-input mt-1"
            >
              {BUSINESS_TYPES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#14221d]">
              Capabilities / Roles requested
            </span>
            <div className="mt-2 flex flex-wrap gap-3">
              {ALL_ROLES.map((role) => (
                <label
                  key={role}
                  className="inline-flex min-h-8 items-center gap-2 rounded-md border border-[#e3e7e3] bg-[#fafbf9] px-2.5 py-1 text-xs font-medium text-[#14221d] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={businessRoles.includes(role)}
                    onChange={() => handleToggleRole(role)}
                    className="h-4 w-4 accent-[#164e36]"
                  />
                  <span>{role}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="biz-member-role" className="block text-xs font-medium text-[#14221d]">
              Your primary membership role
            </label>
            <select
              id="biz-member-role"
              value={membershipRole}
              onChange={(e) => setMembershipRole(e.target.value as MembershipRole)}
              className="rv-input mt-1"
            >
              {businessRoles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="biz-reg-number" className="block text-xs font-medium text-[#14221d]">
              Registration number (optional)
            </label>
            <input
              id="biz-reg-number"
              type="text"
              value={registrationNumber}
              onChange={(e) => setRegistrationNumber(e.target.value)}
              placeholder="PV-00214598"
              className="rv-input mt-1"
            />
          </div>

          <div>
            <label htmlFor="biz-industry" className="block text-xs font-medium text-[#14221d]">
              Industry sector (optional)
            </label>
            <input
              id="biz-industry"
              type="text"
              value={industryCategory}
              onChange={(e) => setIndustryCategory(e.target.value)}
              placeholder="Agro-processing & Rice Milling"
              className="rv-input mt-1"
            />
          </div>

          <div>
            <label htmlFor="biz-district" className="block text-xs font-medium text-[#14221d]">
              District
            </label>
            <input
              id="biz-district"
              type="text"
              required
              minLength={2}
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder="Kurunegala"
              className="rv-input mt-1"
            />
          </div>

          <div>
            <label htmlFor="biz-rep" className="block text-xs font-medium text-[#14221d]">
              Representative full name
            </label>
            <input
              id="biz-rep"
              type="text"
              required
              minLength={2}
              value={representativeName}
              onChange={(e) => setRepresentativeName(e.target.value)}
              placeholder="Anura Jayasinghe"
              className="rv-input mt-1"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="biz-address" className="block text-xs font-medium text-[#14221d]">
              Facility street address
            </label>
            <input
              id="biz-address"
              type="text"
              required
              minLength={5}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Plot 14, Industrial Estate, Kurunegala"
              className="rv-input mt-1"
            />
          </div>

          <div>
            <label htmlFor="biz-email" className="block text-xs font-medium text-[#14221d]">
              Business contact email
            </label>
            <input
              id="biz-email"
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="compliance@lankaricemills.lk"
              className="rv-input mt-1"
            />
          </div>

          <div>
            <label htmlFor="biz-phone" className="block text-xs font-medium text-[#14221d]">
              Contact phone number
            </label>
            <input
              id="biz-phone"
              type="tel"
              required
              minLength={7}
              value={contactNumber}
              onChange={(e) => setContactNumber(e.target.value)}
              placeholder="+94 37 222 4190"
              className="rv-input mt-1"
            />
          </div>

          <div className="sm:col-span-2 flex justify-end pt-2">
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={createMutation.isPending}
              loadingText="Submitting onboarding…"
            >
              Register business
            </Button>
          </div>
        </form>
      </section>
    </div>
  )
}
