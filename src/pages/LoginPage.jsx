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
