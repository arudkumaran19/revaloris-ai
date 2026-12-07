import { useQuery } from '@tanstack/react-query'
import { KeyRound, Leaf, ShieldCheck } from 'lucide-react'
import { type FormEvent, useState } from 'react'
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
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#f7f8f6] px-4 py-12 text-[#14221d]">
      <div className="mb-6 flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#164e36] text-white">
          <Leaf className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="text-sm font-semibold tracking-tight text-[#14221d]">
          REVALORIS
        </span>
      </div>

      <section className="w-full max-w-md space-y-5 rounded-xl border border-[#e3e7e3] bg-white p-7 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#164e36]">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          <span>Administrator MFA Required (aal2)</span>
        </div>

        <p className="text-sm leading-relaxed text-[#43534c]">
          Your administrator account requires multi-factor authentication (
          <code className="rounded bg-[#f1f4f1] px-1.5 py-0.5 font-mono text-xs text-[#14221d]">
            aal2
          </code>
          ) before accessing REVALORIS moderation, audit, or verification APIs.
        </p>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-[#fecdd3] bg-[#fff1f2] p-3 text-xs text-[#881337]"
          >
            {error}
          </div>
        )}

        {factorsQuery.isLoading ? (
          <p className="text-xs text-[#5f7068]">Checking enrolled authenticator factors...</p>
        ) : !activeFactorId ? (
          <div className="space-y-3 rounded-lg border border-[#e3e7e3] bg-[#fafbf9] p-4 text-xs">
            <div className="flex items-center gap-2 font-medium text-[#14221d]">
              <KeyRound className="h-4 w-4 text-[#164e36]" aria-hidden="true" />
              <span>No verified TOTP authenticator found.</span>
            </div>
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
              <div className="space-y-1 rounded-lg border border-[#e3e7e3] bg-[#fafbf9] p-3 text-xs">
                <p className="font-semibold text-[#14221d]">Setup key (add to authenticator app):</p>
                <p className="break-all font-mono text-[11px] text-[#43534c]">{secret}</p>
                {qrUri && <p className="break-all text-[11px] text-[#5f7068]">{qrUri}</p>}
              </div>
            )}

            <div>
              <label htmlFor="mfa-code" className="block text-xs font-medium text-[#14221d]">
                6-digit authenticator code
              </label>
              <input
                id="mfa-code"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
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
              loadingText="Verifying..."
              className="w-full"
            >
              Verify MFA &amp; continue
            </Button>
          </form>
        )}

        <div className="border-t border-[#eef1ee] pt-3 text-right">
          <button
            type="button"
            onClick={() => void signOut()}
            className="text-xs font-medium text-[#5f7068] hover:text-[#14221d] cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </section>
    </main>
  )
}
