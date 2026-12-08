/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { supabase } from '../services/supabase'

const AuthContext = createContext(undefined)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    // Guards against state updates after unmount (also covers React StrictMode's
    // double-mount in development).
    let isActive = true

    // 1. Restore any existing session on application startup.
    const initializeSession = async () => {
      try {
        const { data, error: sessionError } = await supabase.auth.getSession()
        if (!isActive) return

        if (sessionError) throw sessionError
        setSession(data.session)
        setError(null)
      } catch (err) {
        if (!isActive) return
        console.error('Failed to retrieve auth session:', err)
        setSession(null)
        setError(err)
      } finally {
        if (isActive) setLoading(false)
      }
    }

    initializeSession()

    // 2. Keep state in sync with sign-in, sign-out, token refresh, etc.
    //    Keep this callback synchronous: do not await Supabase calls inside it.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (!isActive) return
      setSession(newSession)
      setError(null)
      setLoading(false)
    })

    // 3. Clean up the listener when the provider unmounts.
    return () => {
      isActive = false
      subscription.unsubscribe()
    }
  }, [])

  // Signs the user out. Returns { error } so the caller can show a message.
  // On success, onAuthStateChange above sets the session to null, and
  // ProtectedRoute then redirects to /login automatically.
  const signOut = useCallback(async () => {
    try {
      const { error: signOutError } = await supabase.auth.signOut()
      return { error: signOutError }
    } catch (err) {
      return { error: err }
    }
  }, [])

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      isAuthenticated: Boolean(session?.user),
      loading,
      error,
      signOut,
    }),
    [session, loading, error, signOut]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an <AuthProvider>.')
  }
  return context
}