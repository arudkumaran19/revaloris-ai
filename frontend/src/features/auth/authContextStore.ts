import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { UserProfile } from '../../lib/types'

export interface AuthContextValue {
  session: Session | null
  accessToken: string | null
  profile: UserProfile | null
  isSessionLoading: boolean
  isProfileLoading: boolean
  profileError: unknown
  isConfigured: boolean
  isPasswordRecovery?: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, fullName: string) => Promise<string>
  requestPasswordReset?: (email: string) => Promise<string>
  completePasswordRecovery?: (newPassword: string) => Promise<string>
  cancelPasswordRecovery?: () => void
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return ctx
}
