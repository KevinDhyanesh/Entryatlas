import { useEffect, useRef, useState } from 'react'
import type { AuthMode, FormNotice } from '../components/AuthPage'
import type { FeatureReport } from '../components/FeatureReportForm'
import { checkReviewerAccess, loadReviewerReports, signOutReviewer } from '../lib/entryAtlasData'
import { friendlyErrorMessage } from '../lib/friendlyError'
import { supabase, supabaseConfigured } from '../lib/supabaseClient'

export type SignedInUser = { id: string; email?: string }

type UseAuthOptions = {
  // Route change without side effects, used after sign-in and sign-up.
  navigate: (route: string) => void
  // The reviewer inbox this session fills and empties.
  setFeatureReports: (reports: FeatureReport[]) => void
  setReviewerMessage: (message: FormNotice | null) => void
}

/** Sign-in, sign-up, sign-out, and whether the signed-in account is a reviewer. */
export function useAuth({ navigate, setFeatureReports, setReviewerMessage }: UseAuthOptions) {
  const [authReady, setAuthReady] = useState(!supabaseConfigured)
  const [authBusy, setAuthBusy] = useState(false)
  const [authMessage, setAuthMessage] = useState<FormNotice | null>(null)
  const [user, setUser] = useState<SignedInUser | null>(null)
  const [reviewerAccess, setReviewerAccess] = useState(false)

  // Each auth change starts a new reviewer check. A check that finishes after a
  // newer one has started (for example, the user signed out mid-check) is stale
  // and must not apply its result.
  const reviewerCheckRef = useRef(0)

  async function syncReviewer(nextUser: SignedInUser | null) {
    const checkId = ++reviewerCheckRef.current
    const isCurrent = () => checkId === reviewerCheckRef.current
    setUser(nextUser)
    setReviewerAccess(false)
    setReviewerMessage(null)
    if (!nextUser || !supabaseConfigured) {
      if (supabaseConfigured) setFeatureReports([])
      setAuthReady(true)
      return
    }
    try {
      const allowed = await checkReviewerAccess(nextUser)
      if (!isCurrent()) return
      setReviewerAccess(allowed)
      if (allowed) {
        const reports = await loadReviewerReports()
        if (!isCurrent()) return
        setFeatureReports(reports)
      }
    } catch (error) {
      if (!isCurrent()) return
      setReviewerMessage({ tone: 'error', text: friendlyErrorMessage(error, 'Could not check reviewer access. Reload the page to try again.') })
    } finally {
      if (isCurrent()) setAuthReady(true)
    }
  }

  useEffect(() => {
    if (!supabaseConfigured || !supabase) {
      setAuthReady(true)
      return
    }
    let active = true
    // onAuthStateChange fires INITIAL_SESSION on subscribe, so a separate
    // getSession() call would only run the reviewer check twice.
    const { data: authData } = supabase.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        if (active) void syncReviewer(session?.user ?? null)
      }, 0)
    })
    return () => {
      active = false
      authData.subscription.unsubscribe()
    }
  }, [])

  async function submitAuth(email: string, password: string, mode: AuthMode) {
    if (!supabase) return
    setAuthBusy(true)
    setAuthMessage(null)
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        navigate('directory')
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}${window.location.pathname}` },
        })
        if (error) throw error
        if (data.session) {
          navigate('directory')
        } else {
          navigate('login')
          setAuthMessage({ tone: 'success', text: 'Account created. Check your email to confirm your address, then sign in.' })
        }
      }
    } catch (error) {
      setAuthMessage({ tone: 'error', text: friendlyErrorMessage(error, mode === 'login' ? 'Could not sign you in. Please try again.' : 'Could not create the account. Please try again.') })
    } finally {
      setAuthBusy(false)
    }
  }

  async function signOut() {
    await signOutReviewer()
    setUser(null)
    setReviewerAccess(false)
    setFeatureReports([])
  }

  return {
    authReady,
    authBusy,
    authMessage,
    setAuthMessage,
    user,
    reviewerAccess,
    submitAuth,
    signOut,
  }
}
