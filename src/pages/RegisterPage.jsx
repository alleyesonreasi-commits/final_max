import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import AuthLayout from '../components/AuthLayout'
import FormField from '../components/FormField'

export default function RegisterPage() {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { signUp } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!fullName.trim()) return setError('Please enter your full name.')
    if (password.length < 6) return setError('Password must be at least 6 characters.')
    if (password !== confirmPassword) return setError('Passwords do not match.')
    setLoading(true)
    const { data, error } = await signUp(email, password, fullName.trim())
    if (error) { setError(error.message); setLoading(false); return }
    navigate('/family-setup')
  }

  return (
    <AuthLayout side="register">
      <div className="mb-7">
        <h2 className="text-xl font-semibold mb-1" style={{ color: '#111827' }}>
          Create your account
        </h2>
        <p className="text-sm" style={{ color: '#9ca3af' }}>
          Start your family's health journey — takes 30 seconds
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
        <FormField label="Full Name" type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Rahul Sharma" />
        <FormField label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        <FormField label="Password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" />
        <FormField label="Confirm Password" type="password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Re-enter your password" />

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
                Creating account…
              </>
            ) : 'Create Account'}
          </button>
        </div>
      </form>

      <div
        className="mt-6 pt-5 text-center text-xs"
        style={{ borderTop: '1px solid rgba(0,0,0,0.06)', color: '#9ca3af' }}
      >
        Already have an account?{' '}
        <Link to="/login" className="font-semibold" style={{ color: '#16a34a' }}>
          Sign in
        </Link>
      </div>
    </AuthLayout>
  )
}
