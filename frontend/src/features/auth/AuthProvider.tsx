import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Session } from '@supabase/supabase-js'
import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { apiRequest } from '../../lib/api'
import { isSupabaseConfigured, supabase } from '../../lib/supabase'
import type { UserProfile } from '../../lib/types'
import { AuthContext } from './authContextStore'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState<Session | null>(null)
  const [isSessionLoading, setIsSessionLoading] = useState<boolean>(isSupabaseConfigured)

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
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setIsSessionLoading(false)
      if (!nextSession) {
        queryClient.clear()
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [queryClient])

  const accessToken = session?.access_token ?? null

  const {
    data: profile = null,
    isLoading: isProfileLoading,
    error: profileError,
    refetch,
  } = useQuery<UserProfile>({
    queryKey: ['users', 'me', accessToken],
    queryFn: () => apiRequest<UserProfile>('/api/v1/users/me', accessToken!),
    enabled: Boolean(accessToken),
    retry: false,
  })

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) {
      throw new Error('Supabase Auth environment variables are not configured.')
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      throw new Error(error.message)
    }
  }, [])

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    if (!supabase) {
      throw new Error('Supabase Auth environment variables are not configured.')
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    })
    if (error) {
      throw new Error(error.message)
    }
    if (data.session) {
      return 'Account created and signed in.'
    }
    return 'Account created. Check your email inbox to confirm your address before signing in.'
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    queryClient.clear()
  }, [queryClient])

  const refreshProfile = useCallback(async () => {
    await refetch()
  }, [refetch])

  return (
    <AuthContext.Provider
      value={{
        session,
        accessToken,
        profile,
        isSessionLoading,
        isProfileLoading,
        profileError,
        isConfigured: isSupabaseConfigured,
        signIn,
        signUp,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
