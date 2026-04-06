import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Construction } from 'lucide-react'

const glass = 'bg-white/60 backdrop-blur-xl border border-white/70'
const shadow = 'shadow-[0_8px_32px_rgba(0,0,0,0.08)]'

export default function ComingSoon() {
  const navigate = useNavigate()

  return (
    <div
      className="min-h-screen flex items-center justify-center p-6"
      style={{
        background: 'linear-gradient(135deg, #f0fdf9 0%, #ecfdf5 30%, #f0fdfa 60%, #e0f2fe 100%)',
      }}
    >
      <div className={`${glass} ${shadow} rounded-[20px] p-10 max-w-md w-full text-center`}>
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6"
          style={{ background: 'linear-gradient(135deg, #00C58A20, #00956A20)' }}
        >
          <Construction className="w-8 h-8" style={{ color: '#00C58A' }} />
        </div>

        <h1 className="text-2xl font-bold mb-2" style={{ color: '#111827' }}>
          Coming Soon
        </h1>
        <p className="text-sm mb-8" style={{ color: '#6b7280' }}>
          This feature is under development and will be available shortly.
        </p>

        <button
          onClick={() => navigate('/dashboard')}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
          style={{
            background: 'linear-gradient(135deg, #00C58A, #00956A)',
            color: '#fff',
            boxShadow: '0 4px 14px rgba(0,197,138,0.25)',
          }}
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </button>
      </div>
    </div>
  )
}
