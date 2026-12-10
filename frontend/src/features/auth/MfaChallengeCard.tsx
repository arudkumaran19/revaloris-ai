import { useQuery } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { BrandMark } from '../../components/BrandMark'
import { Button } from '../../components/ui/Button'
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
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#f4f0e8] px-4 py-12 text-[#151916]">
      <div className="mb-6 flex items-center gap-2.5">
        <BrandMark className="h-6 w-6 shrink-0" />
        <span translate="no" className="font-display text-sm font-bold tracking-[0.06em] text-[#151916]">
          REVALORIS
        </span>
      </div>

      <section className="rv-card w-full max-w-md space-y-5 p-7 sm:p-8">
        <div className="border-b border-[#ede8df] pb-3">
          <p className="font-mono text-[11px] font-medium text-[#144a37]">
            Administrator MFA Required (aal2)
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-[#454b46]">
            Your administrator account requires multi-factor authentication (
            <code className="rounded-[3px] bg-[#efeae0] px-1.5 py-0.5 font-mono text-xs text-[#151916]">
              aal2
            </code>
            ) before accessing REVALORIS moderation, audit, or verification APIs.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-[4px] border border-[#f3c4cd] bg-[#fcf0f2] p-3 text-xs text-[#881337]"
          >
            {error}
          </div>
        )}

        {factorsQuery.isLoading ? (
          <p className="text-xs text-[#696f68]">Checking enrolled authenticator factors…</p>
        ) : !activeFactorId ? (
          <div className="space-y-3 border-l-2 border-[#144a37] pl-3.5 text-xs">
            <p className="font-medium text-[#151916]">No verified TOTP authenticator found.</p>
            <Button
              variant="primary"
              size="sm"
              isLoading={submitting}
              onClick={() => void handleEnrollTotp()}
            >
              Enroll TOTP authenticator
            </Button>
          </div>
        ) : (
          <form onSubmit={handleVerify} className="space-y-4">
            {secret && (
              <div className="space-y-1 border-l-2 border-[#d8d0c3] pl-3.5 text-xs">
                <p className="font-semibold text-[#151916]">Setup key (add to authenticator app):</p>
                <p className="break-all font-mono text-[11px] text-[#454b46]">{secret}</p>
                {qrUri && <p className="break-all text-[11px] text-[#696f68]">{qrUri}</p>}
              </div>
            )}

            <div>
              <label htmlFor="mfa-code" className="block text-xs font-medium text-[#151916]">
                6-digit authenticator code
              </label>
              <input
                id="mfa-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                className="rv-input mt-1.5 font-mono tabular-nums tracking-widest"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={code.trim().length < 6}
              isLoading={submitting}
              loadingText="Verifying…"
              className="w-full"
            >
              Verify MFA &amp; continue
            </Button>
          </form>
        )}

        <div className="border-t border-[#ede8df] pt-3 text-right">
          <button
            type="button"
            onClick={() => void signOut()}
            className="text-xs font-medium text-[#696f68] hover:text-[#151916] cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </section>
    </main>
  )
}
