import { useState } from 'react'
import { Cloud, LoaderCircle, LogIn, LogOut, X } from 'lucide-react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

export default function AuthModal({ open, onClose, user, onAuthChange }) {
  const [mode, setMode] = useState('login') // login | signup
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  if (!open) return null

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setInfo('')

    if (!isSupabaseConfigured || !supabase) {
      setError('Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable cloud sync.')
      return
    }
    if (!email.trim() || password.length < 6) {
      setError('Use a valid email and password (min 6 characters).')
      return
    }

    setBusy(true)
    try {
      if (mode === 'signup') {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        })
        if (err) throw err
        if (data.session) {
          onAuthChange?.(data.session.user)
          onClose?.()
        } else {
          setInfo('Check your email to confirm the account, then sign in.')
          setMode('login')
        }
      } else {
        const { data, error: err } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (err) throw err
        onAuthChange?.(data.user)
        onClose?.()
      }
    } catch (err) {
      setError(err?.message || 'Authentication failed.')
    } finally {
      setBusy(false)
    }
  }

  const signOut = async () => {
    setBusy(true)
    try {
      await supabase?.auth.signOut()
      onAuthChange?.(null)
      onClose?.()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="w-full max-w-md rounded-t-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <Cloud className="h-5 w-5 text-amber-400" />
            Cloud sync
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!isSupabaseConfigured ? (
          <div className="space-y-3 text-sm text-slate-300">
            <p>
              Supabase is not configured yet. Create a project, run{' '}
              <code className="rounded bg-slate-950 px-1 text-amber-400">supabase/schema.sql</code>,
              then add keys to <code className="rounded bg-slate-950 px-1 text-amber-400">.env</code>:
            </p>
            <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-3 text-[11px] text-slate-400">
{`VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGci...`}
            </pre>
            <p className="text-xs text-slate-500">
              Until then, quotes still save locally on this device.
            </p>
          </div>
        ) : user ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-300">
              Signed in as <span className="font-bold text-amber-400">{user.email}</span>
            </p>
            <p className="text-xs text-slate-500">
              Quotes and branding sync across your devices while you&apos;re signed in.
            </p>
            <button
              type="button"
              onClick={signOut}
              disabled={busy}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950 text-sm font-bold text-slate-200 hover:border-rose-500/40 hover:text-rose-300 disabled:opacity-60"
            >
              {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
              Sign out
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div className="flex rounded-xl border border-slate-800 bg-slate-950 p-1">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`flex-1 rounded-lg py-2 text-xs font-bold ${
                  mode === 'login' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => setMode('signup')}
                className={`flex-1 rounded-lg py-2 text-xs font-bold ${
                  mode === 'signup' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                }`}
              >
                Create account
              </button>
            </div>

            <input
              type="email"
              required
              autoComplete="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-3 text-sm text-white outline-none focus:border-amber-500"
            />
            <input
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              placeholder="Password (min 6 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-3 text-sm text-white outline-none focus:border-amber-500"
            />

            {error ? <p className="text-xs font-medium text-rose-400">{error}</p> : null}
            {info ? <p className="text-xs font-medium text-emerald-400">{info}</p> : null}

            <button
              type="submit"
              disabled={busy}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-500 text-sm font-black text-slate-950 hover:bg-amber-400 disabled:opacity-60"
            >
              {busy ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              {mode === 'signup' ? 'Create account' : 'Sign in & sync'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
