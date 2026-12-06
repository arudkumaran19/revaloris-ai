import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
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
      setCreatedBanner(
        `Registered business (${result.business_id}) with initial status ${result.verification_status}. Draft listings or requirements are permitted while verification is pending; platform admin approval activates publishing and matching.`,
      )
      setLegalName('')
      setRegistrationNumber('')
      setIndustryCategory('')
      setAddress('')
      setDistrict('')
      setContactNumber('')
      await queryClient.invalidateQueries({ queryKey: ['businesses', 'me'] })
      await refreshProfile()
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

  return (
    <div className="space-y-6">
      <header className="rounded-xl border border-[#d4ddd6] bg-white p-6">
        <h1 className="text-2xl font-bold tracking-tight text-[#132a22]">
          Business onboarding &amp; verification status
        </h1>
        <p className="mt-1.5 text-sm text-[#4a6258]">
          New organisations enter{' '}
          <code className="rounded bg-[#ebf0ec] px-1 py-0.5 font-mono text-xs text-[#132a22]">
            PENDING_VERIFICATION
          </code>{' '}
          until reviewed by a platform administrator. Pending suppliers and buyers may save drafts,
          while active status is required before publishing listings, activating requirements, or
          submitting enquiries.
        </p>
      </header>

      <section aria-labelledby="registered-businesses-heading" className="space-y-4">
        <h2
          id="registered-businesses-heading"
          className="text-lg font-semibold text-[#132a22]"
        >
          Your organisations
        </h2>

        {businessesQuery.isLoading && <LoadingState label="Loading registered businesses..." />}
        {businessesQuery.isError && (
          <ErrorAlert error={businessesQuery.error} onRetry={() => void businessesQuery.refetch()} />
        )}

        {businessesQuery.data && businessesQuery.data.businesses.length === 0 && (
          <EmptyState
            title="No organisation registered yet"
            description="Submit the onboarding form below to register your supplier, buyer, or laboratory business."
          />
        )}

        {businessesQuery.data && businessesQuery.data.businesses.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            {businessesQuery.data.businesses.map((biz) => (
              <article
                key={biz.business_id}
                className="rounded-xl border border-[#d4ddd6] bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-[#132a22]">{biz.legal_name}</h3>
                    <p className="text-xs text-[#4a6258]">
                      {biz.business_type} · District: {biz.district}
                    </p>
                  </div>
                  <TrustBadge variant={biz.verification_status} />
                </div>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-[#ebf0ec] pt-3 text-xs">
                  <div>
                    <dt className="text-[#4a6258]">Roles</dt>
                    <dd className="font-medium text-[#132a22]">
                      {biz.business_roles.join(', ')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#4a6258]">Representative</dt>
                    <dd className="font-medium text-[#132a22]">{biz.representative_name}</dd>
                  </div>
                  <div>
                    <dt className="text-[#4a6258]">Contact email</dt>
                    <dd className="font-medium text-[#132a22]">{biz.contact_email}</dd>
                  </div>
                  <div>
                    <dt className="text-[#4a6258]">Registration no.</dt>
                    <dd className="font-medium text-[#132a22]">
                      {biz.registration_number ?? 'Not provided'}
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        )}
      </section>

      <section
        aria-labelledby="register-business-heading"
        className="rounded-xl border border-[#d4ddd6] bg-white p-6"
      >
        <h2 id="register-business-heading" className="text-lg font-semibold text-[#132a22]">
          Register a new business organisation
        </h2>

        {createdBanner && (
          <div
            role="status"
            className="mt-4 rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-950"
          >
            {createdBanner}
          </div>
        )}

        {createMutation.isError && (
          <div className="mt-4">
            <ErrorAlert error={createMutation.error} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="biz-legal-name" className="block text-sm font-medium text-[#132a22]">
              Legal business name
            </label>
            <input
              id="biz-legal-name"
              type="text"
              required
              minLength={2}
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              placeholder="Lanka Rice Mills (Pvt) Ltd"
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="biz-type" className="block text-sm font-medium text-[#132a22]">
              Business type
            </label>
            <select
              id="biz-type"
              value={businessType}
              onChange={(e) => {
                const nextType = e.target.value as BusinessType
                setBusinessType(nextType)
                if (nextType === 'SUPPLIER' || nextType === 'BUYER' || nextType === 'LABORATORY') {
                  setBusinessRoles([nextType])
                  setMembershipRole(nextType)
                } else {
                  setBusinessRoles(['SUPPLIER', 'BUYER'])
                  setMembershipRole('SUPPLIER')
                }
              }}
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            >
              {BUSINESS_TYPES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-sm font-medium text-[#132a22]">Business roles</span>
            <div className="mt-2 flex flex-wrap gap-3">
              {ALL_ROLES.map((role) => (
                <label key={role} className="inline-flex items-center gap-2 text-sm text-[#132a22]">
                  <input
                    type="checkbox"
                    checked={businessRoles.includes(role)}
                    onChange={() => handleToggleRole(role)}
                    className="h-4 w-4 accent-[#185a3f]"
                  />
                  <span>{role}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="biz-member-role" className="block text-sm font-medium text-[#132a22]">
              Your primary membership role
            </label>
            <select
              id="biz-member-role"
              value={membershipRole}
              onChange={(e) => setMembershipRole(e.target.value as MembershipRole)}
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            >
              {businessRoles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="biz-reg-number" className="block text-sm font-medium text-[#132a22]">
              Registration number (optional)
            </label>
            <input
              id="biz-reg-number"
              type="text"
              value={registrationNumber}
              onChange={(e) => setRegistrationNumber(e.target.value)}
              placeholder="PV-00214598"
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="biz-industry" className="block text-sm font-medium text-[#132a22]">
              Industry sector (optional)
            </label>
            <input
              id="biz-industry"
              type="text"
              value={industryCategory}
              onChange={(e) => setIndustryCategory(e.target.value)}
              placeholder="Agro-processing & Rice Milling"
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="biz-district" className="block text-sm font-medium text-[#132a22]">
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
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="biz-rep" className="block text-sm font-medium text-[#132a22]">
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
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="biz-address" className="block text-sm font-medium text-[#132a22]">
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
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="biz-email" className="block text-sm font-medium text-[#132a22]">
              Business contact email
            </label>
            <input
              id="biz-email"
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="compliance@lankaricemills.lk"
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="biz-phone" className="block text-sm font-medium text-[#132a22]">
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
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2 flex justify-end pt-2">
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-md bg-[#185a3f] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#114430] disabled:opacity-55"
            >
              {createMutation.isPending ? 'Submitting onboarding...' : 'Register business'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
