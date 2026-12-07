import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Session } from '@supabase/supabase-js'
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react'
import { apiRequest } from '../../lib/api'
import { isSupabaseConfigured, supabase } from '../../lib/supabase'
import type { UserProfile } from '../../lib/types'
import { AuthContext } from './authContextStore'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState<Session | null>(null)
  const [isSessionLoading, setIsSessionLoading] = useState<boolean>(isSupabaseConfigured)
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false)

  useEffect(() => {
    if (!supabase) {
      return
    }

    let mounted = true
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return
      setSession(data.session ?? null)
      setIsSessionLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession ?? null)
      setIsSessionLoading(false)
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true)
      }
      if (!nextSession) {
        setIsPasswordRecovery(false)
        queryClient.clear()
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [queryClient])

  const accessToken = session?.access_token ?? null

  const profileQuery = useQuery({
    queryKey: ['users', 'me', accessToken],
    queryFn: () => apiRequest<UserProfile>('/api/v1/users/me', accessToken!),
    enabled: Boolean(accessToken),
    retry: 1,
  })

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) {
      throw new Error('Supabase Auth is not configured in the browser environment.')
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      throw error
    }
  }, [])

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    if (!supabase) {
      throw new Error('Supabase Auth is not configured in the browser environment.')
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
        },
      },
    })
    if (error) {
      throw error
    }
    if (!data.session) {
      return 'Account created. Please check your inbox and confirm your email address before signing in.'
    }
    return 'Account created and authenticated.'
  }, [])

  const requestPasswordReset = useCallback(async (email: string) => {
    if (!supabase) {
      throw new Error('Supabase Auth is not configured in the browser environment.')
    }
    const redirectTo =
      typeof window !== 'undefined' ? `${window.location.origin}/` : undefined
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
    if (error) {
      throw error
    }
    return 'If an account matches that email, password reset instructions have been sent.'
  }, [])

  const completePasswordRecovery = useCallback(async (newPassword: string) => {
    if (!supabase) {
      throw new Error('Supabase Auth is not configured in the browser environment.')
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) {
      throw error
    }
    setIsPasswordRecovery(false)
    return 'Password updated successfully.'
  }, [])

  const cancelPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false)
  }, [])

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut()
    }
    setSession(null)
    setIsPasswordRecovery(false)
    queryClient.clear()
  }, [queryClient])

  const refreshProfile = useCallback(async () => {
    await profileQuery.refetch()
  }, [profileQuery])

  const value = useMemo(
    () => ({
      session,
      accessToken,
      profile: profileQuery.data ?? null,
      isSessionLoading,
      isProfileLoading: Boolean(accessToken) && profileQuery.isLoading,
      profileError: profileQuery.error ?? null,
      isConfigured: isSupabaseConfigured,
      isPasswordRecovery,
      signIn,
      signUp,
      requestPasswordReset,
      completePasswordRecovery,
      cancelPasswordRecovery,
      signOut,
      refreshProfile,
    }),
    [
      session,
      accessToken,
      profileQuery.data,
      profileQuery.isLoading,
      profileQuery.error,
      isSessionLoading,
      isPasswordRecovery,
      signIn,
      signUp,
      requestPasswordReset,
      completePasswordRecovery,
      cancelPasswordRecovery,
      signOut,
      refreshProfile,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
