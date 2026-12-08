import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../services/supabase'
import { useAuth } from '../context/AuthContext'

const AFTER_AUTH_PATH = '/'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD_LENGTH = 8

/* ---------- helpers ---------- */

function getFriendlyError(error) {
  const code = error?.code
  const message = (error?.message || '').toLowerCase()

  if (code === 'user_already_exists' || message.includes('already registered')) {
    return 'An account with this email already exists. Try signing in instead.'
  }
  if (code === 'weak_password' || message.includes('password should')) {
    return `Please choose a stronger password (at least ${MIN_PASSWORD_LENGTH} characters).`
  }
  if (code === 'signup_disabled') {
    return 'Sign-ups are currently disabled. Please try again later.'
  }
  if (
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit' ||
    error?.status === 429
  ) {
    return 'Too many attempts. Please wait a moment and try again.'
  }
  if (message.includes('provider is not enabled') || message.includes('unsupported provider')) {
    return 'Google sign-in isn’t set up yet. Please use email and password for now.'
  }
  if (message.includes('failed to fetch') || message.includes('network')) {
    return 'We couldn’t reach the server. Check your connection and try again.'
  }
  return 'Something went wrong. Please try again.'
}

function validate({ email, password, confirmPassword }) {
  const errors = {}
  if (!email.trim()) errors.email = 'Please enter your email address.'
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'That email address doesn’t look right.'

  if (!password) errors.password = 'Please choose a password.'
  else if (password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
  }

  if (!confirmPassword) errors.confirmPassword = 'Please confirm your password.'
  else if (password && confirmPassword !== password) errors.confirmPassword = 'Passwords don’t match.'

  return errors
}

const inputClass = (hasError) =>
  [
    'w-full rounded-xl border bg-white px-4 py-3 text-sm text-stone-800 placeholder:text-stone-400',
    'outline-none transition focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60',
    hasError
      ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-100'
      : 'border-pink-200 focus:border-violet-300 focus:ring-violet-100',
  ].join(' ')

/* ---------- small presentational pieces ---------- */

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="4" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}

function GoogleIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

function PasswordField({ id, label, value, onChange, error, autoComplete, disabled, hint }) {
  const [visible, setVisible] = useState(false)

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-stone-700">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          disabled={disabled}
          placeholder="••••••••"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={`${inputClass(Boolean(error))} pr-12`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-stone-400 transition hover:text-violet-500 focus-visible:text-violet-500 focus-visible:outline-none"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {visible ? (
              <path d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88" />
            ) : (
              <>
                <path d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
                <path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
              </>
            )}
          </svg>
        </button>
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-rose-600">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="mt-1.5 text-xs text-stone-400">
            {hint}
          </p>
        )
      )}
    </div>
  )
}

/* ---------- page ---------- */

export default function Register() {
  const { isAuthenticated, loading: authLoading } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false)

  const busy = submitting || googleLoading

  // Signed in (e.g. email confirmation is turned off, or Google finished): leave this page.
  if (!authLoading && isAuthenticated) {
    return <Navigate to={AFTER_AUTH_PATH} replace />
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (busy) return

    setFormError('')
    const errors = validate({ email, password, confirmPassword })
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSubmitting(true)
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: `${window.location.origin}/login` },
      })
      if (error) throw error

      // With email confirmation on, Supabase hides "already registered" by returning
      // a user with no identities instead of an error.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setFormError('An account with this email already exists. Try signing in instead.')
        return
      }

      // No session means a confirmation email was sent.
      // If a session exists, AuthContext updates and the redirect above handles it.
      if (!data.session) setAwaitingConfirmation(true)
    } catch (err) {
      setFormError(getFriendlyError(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleGoogle() {
    if (busy) return

    setFormError('')
    setGoogleLoading(true)
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}${AFTER_AUTH_PATH}` },
      })
      if (error) throw error
      // Success: the browser is redirected to Google, so keep the loading state.
    } catch (err) {
      setFormError(getFriendlyError(err))
      setGoogleLoading(false)
    }
  }

  /* ----- "check your email" state ----- */
  if (awaitingConfirmation) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-pink-50 via-[#fffaf5] to-violet-100 px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-pink-100 bg-white/80 p-8 text-center shadow-lg shadow-pink-200/40 backdrop-blur">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-violet-100 text-violet-500">
            <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75" />
            </svg>
          </div>
          <h1 className="text-2xl font-semibold text-stone-800">Check your inbox</h1>
          <p className="mt-2 text-sm text-stone-500">
            We sent a confirmation link to{' '}
            <span className="font-medium text-stone-700">{email.trim()}</span>. Open it to activate your
            account, then sign in.
          </p>
          <Link
            to="/login"
            className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-pink-500 to-violet-500 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-pink-200/60 transition hover:from-pink-600 hover:to-violet-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200"
          >
            Go to sign in
          </Link>
        </div>
      </main>
    )
  }

  /* ----- registration form ----- */
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-pink-50 via-[#fffaf5] to-violet-100 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-400 to-violet-400 text-xl font-semibold text-white shadow-md shadow-pink-200/60">
            J
          </div>
          <h1 className="text-2xl font-semibold text-stone-800">Create your account</h1>
          <p className="mt-1 text-sm text-stone-500">Start tracking your journal in a calm, cozy space.</p>
        </div>

        <div className="rounded-3xl border border-pink-100 bg-white/80 p-6 shadow-lg shadow-pink-200/40 backdrop-blur sm:p-8">
          {formError && (
            <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {formError}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogle}
            disabled={busy}
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-violet-200 bg-white px-4 py-3 text-sm font-medium text-stone-700 shadow-sm transition hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {googleLoading ? <Spinner /> : <GoogleIcon />}
            {googleLoading ? 'Redirecting to Google…' : 'Sign up with Google'}
          </button>

          <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wide text-stone-400">
            <span className="h-px flex-1 bg-pink-100" />
            or
            <span className="h-px flex-1 bg-pink-100" />
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div>
              <label htmlFor="register-email" className="mb-1.5 block text-sm font-medium text-stone-700">
                Email
              </label>
              <input
                id="register-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                disabled={busy}
                placeholder="you@example.com"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'register-email-error' : undefined}
                className={inputClass(Boolean(fieldErrors.email))}
              />
              {fieldErrors.email && (
                <p id="register-email-error" className="mt-1.5 text-sm text-rose-600">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <PasswordField
              id="register-password"
              label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
              hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
              autoComplete="new-password"
              disabled={busy}
            />

            <PasswordField
              id="register-confirm-password"
              label="Confirm password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              error={fieldErrors.confirmPassword}
              autoComplete="new-password"
              disabled={busy}
            />

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-pink-500 to-violet-500 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-pink-200/60 transition hover:from-pink-600 hover:to-violet-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && <Spinner />}
              {submitting ? 'Creating account…' : 'Create account'}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-stone-500">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-violet-600 hover:text-violet-700 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  )
}