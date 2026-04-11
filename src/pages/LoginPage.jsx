import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import AuthLayout from '../components/AuthLayout'
import FormField from '../components/FormField'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { signIn } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { data, error } = await signIn(email, password)
    if (error) { setError(error.message); setLoading(false); return }
    const profileDone = data?.user?.user_metadata?.profile_complete === true
    navigate(profileDone ? '/dashboard' : '/family-setup')
  }

  return (
    <AuthLayout side="login">
      <div className="mb-7">
        <h2 className="text-xl font-semibold mb-1" style={{ color: '#111827' }}>
          Welcome back
        </h2>
        <p className="text-sm" style={{ color: '#9ca3af' }}>
          Sign in to your family health hub
        </p>
      </div>

      {error && (
        <div
          className="mb-6 px-4 py-3 rounded-xl text-sm flex items-start gap-2"
          style={{
            background: 'rgba(239,68,68,0.06)',
            border: '1px solid rgba(239,68,68,0.2)',
            color: '#dc2626',
          }}
        >
          <span className="flex-shrink-0 mt-0.5">⚠</span>
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <FormField
          label="Email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
        <FormField
          label="Password"
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
        />

        <div className="pt-2">
          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-all duration-200 active:scale-[0.98]"
            style={{
              background: loading ? '#bbf7d0' : 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
              border: '1px solid rgba(22,163,74,0.2)',
              color: '#fff',
              boxShadow: loading ? 'none' : '0 4px 14px rgba(22,163,74,0.25)',
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            {loading ? (
              <>
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                Signing in…
              </>
            ) : 'Sign In'}
          </button>
        </div>
      </form>

      <div className="relative my-4">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-slate-200" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-white px-3 text-slate-400 font-medium">or</span>
        </div>
      </div>

      <button
        type="button"
        onClick={async () => {
          setLoading(true)
          setError('')
          try {
            const res = await fetch('/api/demo/quick-login', { method: 'POST' })
            const json = await res.json()
            if (!res.ok) throw new Error(json.error || 'Demo login failed')
            const { supabase } = await import('../lib/supabase')
            const { data: sessionData, error: sessErr } = await supabase.auth.setSession({
              access_token: json.access_token,
              refresh_token: json.refresh_token,
            })
            if (sessErr) throw sessErr
            if (!sessionData?.user?.user_metadata?.profile_complete) {
              await supabase.auth.updateUser({ data: { profile_complete: true } })
            }
            window.location.href = '/daily-feed'
            return
          } catch (err) {
            setError(err.message)
          }
          setLoading(false)
        }}
        disabled={loading}
        className="w-full py-3.5 rounded-2xl font-black text-sm text-white flex items-center justify-center gap-2 transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-60"
        style={{
          background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
          boxShadow: '0 8px 24px rgba(249,115,22,0.35)'
        }}
      >
        <span style={{ fontSize: '1.1em' }}>⚡</span>
        Demo Mode — See Live Sharma Family Plan
      </button>
      <p className="text-center text-[10px] text-slate-400 mt-1">
        Instant access · No registration · Pre-seeded family of 4
      </p>

      <div
        className="mt-6 pt-5 text-center text-xs"
        style={{ borderTop: '1px solid rgba(0,0,0,0.06)', color: '#9ca3af' }}
      >
        No account yet?{' '}
        <Link to="/register" className="font-semibold" style={{ color: '#16a34a' }}>
          Create one free
        </Link>
      </div>
    </AuthLayout>
  )
}
