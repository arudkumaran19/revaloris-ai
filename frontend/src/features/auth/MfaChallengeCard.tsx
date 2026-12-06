import { useQuery } from '@tanstack/react-query'
import { ShieldCheck } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from './authContextStore'

interface TotpFactorSummary {
  id: string
  friendly_name?: string
  status: string
}

export function MfaChallengeCard() {
  const { refreshProfile, signOut } = useAuth()
  const [selectedFactorId, setSelectedFactorId] = useState<string>('')
  const [qrUri, setQrUri] = useState<string | null>(null)
  const [secret, setSecret] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const factorsQuery = useQuery<TotpFactorSummary[]>({
    queryKey: ['auth', 'mfa', 'factors'],
    queryFn: async () => {
      if (!supabase) return []
      const { data, error } = await supabase.auth.mfa.listFactors()
      if (error) {
        throw new Error(error.message)
      }
      return (data?.totp ?? []).filter((f) => f.status === 'verified')
    },
  })

  const factors = factorsQuery.data ?? []
  const activeFactorId = selectedFactorId || factors[0]?.id || ''
  const error =
    actionError ?? (factorsQuery.error instanceof Error ? factorsQuery.error.message : null)

  async function handleEnrollTotp() {
    if (!supabase) return
    setActionError(null)
    setSubmitting(true)
    try {
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'REVALORIS Admin Authenticator',
      })
      if (enrollError) {
        setActionError(enrollError.message)
        return
      }
      setSelectedFactorId(data.id)
      setQrUri(data.totp.uri)
      setSecret(data.totp.secret)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !activeFactorId) return
    setActionError(null)
    setSubmitting(true)
    try {
      const { data: challenge, error: chErr } = await supabase.auth.mfa.challenge({
        factorId: activeFactorId,
      })
      if (chErr) {
        setActionError(chErr.message)
        return
      }
      const { error: verErr } = await supabase.auth.mfa.verify({
        factorId: activeFactorId,
        challengeId: challenge.id,
        code: code.trim(),
      })
      if (verErr) {
        setActionError(verErr.message)
        return
      }
      await refreshProfile()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#f3f5f1] px-4 py-12 text-[#132a22]">
      <section className="mx-auto max-w-md space-y-5 rounded-xl border border-[#d4ddd6] bg-white p-7">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#185a3f]">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          <span>Administrator MFA Required (aal2)</span>
        </div>

        <p className="text-sm text-[#4a6258]">
          Your administrator account requires multi-factor authentication (
          <code className="rounded bg-[#ebf0ec] px-1 py-0.5 font-mono text-xs text-[#132a22]">
            aal2
          </code>
          ) before accessing REVALORIS moderation, audit, or verification APIs.
        </p>

        {error && (
          <div
            role="alert"
            className="rounded-md border border-red-300 bg-red-50 p-3 text-xs text-red-900"
          >
            {error}
          </div>
        )}

        {factorsQuery.isLoading ? (
          <p className="text-xs text-[#4a6258]">Checking enrolled authenticator factors...</p>
        ) : !activeFactorId ? (
          <div className="space-y-3 rounded-lg border border-[#d4ddd6] bg-[#f8faf8] p-4 text-xs">
            <p className="font-medium text-[#132a22]">No verified TOTP authenticator found.</p>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleEnrollTotp()}
              className="rounded-md bg-[#185a3f] px-3 py-2 text-xs font-semibold text-white hover:bg-[#114430] disabled:opacity-55"
            >
              Enroll TOTP authenticator
            </button>
          </div>
        ) : (
          <form onSubmit={handleVerify} className="space-y-4">
            {secret && (
              <div className="space-y-1 rounded-md border border-[#d4ddd6] bg-[#f8faf8] p-3 text-xs">
                <p className="font-semibold text-[#132a22]">Setup key (add to authenticator app):</p>
                <p className="break-all font-mono text-[11px]">{secret}</p>
                {qrUri && <p className="break-all text-[11px] text-[#4a6258]">{qrUri}</p>}
              </div>
            )}

            <label className="block text-sm font-medium text-[#132a22]">
              <span>6-digit authenticator code</span>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                className="mt-1.5 w-full rounded-md border border-[#c3d0c6] px-3 py-2 text-sm tabular-nums"
              />
            </label>

            <button
              type="submit"
              disabled={submitting || code.trim().length < 6}
              className="w-full rounded-md bg-[#185a3f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#114430] disabled:opacity-55"
            >
              {submitting ? 'Verifying...' : 'Verify MFA & continue'}
            </button>
          </form>
        )}

        <div className="border-t border-[#ebf0ec] pt-3 text-right">
          <button
            type="button"
            onClick={() => void signOut()}
            className="text-xs font-semibold text-[#4a6258] hover:text-[#132a22]"
          >
            Sign out
          </button>
        </div>
      </section>
    </main>
  )
}
