import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

const glass = 'bg-white/70 backdrop-blur-xl border border-white/50 rounded-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.08)]'

export default function LearningProfilePage() {
  const { user } = useAuth()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [hasData, setHasData] = useState(false)

  useEffect(() => { if (user) fetchProfile() }, [user])

  async function fetchProfile() {
    setLoading(true)
    setError('')
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const { data: fam } = await supabase
        .from('families').select('id').eq('user_id', user.id).single()
      if (!fam) { setLoading(false); return }

      const res = await fetch(`/api/meals/preference-profile?familyId=${fam.id}`, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      })
      const body = await res.json()
      setHasData(body.hasData)
      setProfile(body.profile)
    } catch (e) {
      setError(e.message)
    }
    setLoading(false)
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#f0fdf9] via-[#e8f8ff] to-[#f5f0ff]">
      <div className="flex flex-col items-center gap-3">
        <div className="lp-spinner" />
        <p className="text-sm text-slate-500">Loading preference profile...</p>
      </div>
    </div>
  )

  if (error) return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#f0fdf9] via-[#e8f8ff] to-[#f5f0ff]">
      <div className="flex flex-col items-center gap-4 p-6 text-center max-w-sm">
        <p className="text-red-500 font-medium">{error}</p>
        <button
          onClick={fetchProfile}
          className="px-5 py-2.5 bg-[#00C58A] text-white rounded-2xl font-bold text-sm hover:bg-[#00A572] transition-colors">
          Try Again
        </button>
      </div>
    </div>
  )

  if (!hasData || !profile) return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#f0fdf9] via-[#e8f8ff] to-[#f5f0ff] pb-24">
      <div className="flex flex-col items-center gap-4 text-center px-6 max-w-sm">
        <div className="text-6xl">🧠</div>
        <h2 className="text-xl font-bold text-slate-800">AI Hasn't Learned Yet</h2>
        <p className="text-slate-500 text-sm leading-relaxed">Rate meals on your Meal Plan page to help the AI learn your family's preferences.</p>
        <div className="bg-amber-50 border border-amber-100 rounded-2xl px-4 py-3 text-sm text-amber-700 font-medium">
          Go to Meals → Tap ★ stars on any meal → Come back here
        </div>
      </div>
    </div>
  )

  const p = profile
  const strengthColor = p.learningStrength < 30 ? '#f59e0b' : p.learningStrength < 70 ? '#3b82f6' : '#10b981'
  const strengthLabel = p.learningStrength < 30 ? 'Early' : p.learningStrength < 70 ? 'Growing' : 'Strong'
  const circumference = 2 * Math.PI * 16
  const dashArray = `${(p.adherencePercent / 100) * circumference} ${circumference}`

  return (
    <div className="min-h-screen pb-24 bg-gradient-to-br from-[#f0fdf9] via-[#e8f8ff] to-[#f5f0ff]">
      <div className="max-w-lg mx-auto px-4 pt-6 space-y-0">

        <div className="flex justify-between items-start mb-5">
          <div>
            <h1 className="text-2xl font-black text-slate-800">🧠 AI Learning Profile</h1>
            <p className="text-sm text-slate-400">Based on {p.totalRatings} meal rating{p.totalRatings !== 1 ? 's' : ''}</p>
          </div>
          <div className="flex flex-col items-center bg-amber-50 rounded-2xl px-4 py-2.5 min-w-[72px]">
            <span className="text-amber-400 text-xl">★</span>
            <span className="text-2xl font-black text-slate-800 leading-tight">{p.avgRating}</span>
            <span className="text-[10px] text-slate-400">avg</span>
          </div>
        </div>

        <div className={`${glass} p-4 mb-4`}>
          <h3 className="text-sm font-bold text-slate-700 mb-3">📊 Learning Strength</h3>
          <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden mb-2">
            <div className="h-full rounded-full transition-all duration-1000"
              style={{ width: `${p.learningStrength}%`, backgroundColor: strengthColor }} />
          </div>
          <div className="flex justify-between text-xs">
            <span className="font-bold" style={{ color: strengthColor }}>{strengthLabel} ({p.learningStrength}%)</span>
            <span className="text-slate-400">{p.totalRatings} ratings</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {p.learningStrength < 30
              ? 'Rate more meals to help the AI learn your preferences!'
              : p.learningStrength < 70
              ? 'Good progress — the AI is learning your family\'s taste.'
              : 'Excellent! The AI has a strong understanding of your preferences.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
          <div className={`${glass} p-4`}>
            <h3 className="text-sm font-bold text-slate-700 mb-3">❤️ Family Loves</h3>
            {p.lovedRecipes.length > 0 ? (
              <ul className="space-y-1.5">
                {p.lovedRecipes.map((r, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-slate-600">
                    <span className="text-amber-400 text-xs">{'★'.repeat(r.rating)}</span>
                    <span className="truncate">{r.recipe}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-400 italic">Rate meals 4★ or 5★ to see loved recipes</p>
            )}
          </div>

          <div className={`${glass} p-4`}>
            <h3 className="text-sm font-bold text-slate-700 mb-3">🚫 AI Will Avoid</h3>
            {p.avoidedRecipes.length > 0 ? (
              <ul className="space-y-1.5">
                {p.avoidedRecipes.map((r, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-slate-600">
                    <span className="text-red-400 font-bold">✕</span>
                    <span className="truncate">{r.recipe}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-400 italic">Rate meals 1★ or 2★ to flag disliked recipes</p>
            )}
          </div>
        </div>

        {(p.preferIngredients.length > 0 || p.avoidIngredients.length > 0) && (
          <div className={`${glass} p-4 mb-4`}>
            <h3 className="text-sm font-bold text-slate-700 mb-3">🥘 Ingredient Preferences</h3>
            <div className="space-y-2">
              {p.preferIngredients.length > 0 && (
                <div className="flex items-start gap-2 flex-wrap">
                  <span className="text-xs font-bold text-emerald-600 pt-0.5">Prefer:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {p.preferIngredients.map(ing => (
                      <span key={ing} className="px-2.5 py-0.5 bg-emerald-50 text-emerald-700 text-xs rounded-full font-medium">
                        {ing}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {p.avoidIngredients.length > 0 && (
                <div className="flex items-start gap-2 flex-wrap">
                  <span className="text-xs font-bold text-red-600 pt-0.5">Avoid:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {p.avoidIngredients.map(ing => (
                      <span key={ing} className="px-2.5 py-0.5 bg-red-50 text-red-700 text-xs rounded-full font-medium">
                        {ing}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <div className={`${glass} p-4 mb-4`}>
          <h3 className="text-sm font-bold text-slate-700 mb-3">🌶️ Spice Preference</h3>
          <div className="flex bg-slate-100 rounded-xl overflow-hidden mb-2">
            {['mild', 'medium', 'spicy'].map(level => (
              <div key={level}
                className={`flex-1 text-center py-2.5 text-sm transition-all ${
                  p.spicePreference === level
                    ? 'bg-amber-400 text-white font-bold'
                    : 'text-slate-500'
                }`}>
                {level === 'mild' ? '🫑 Mild' : level === 'medium' ? '🌶️ Medium' : '🔥 Spicy'}
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-400">Based on your feedback tags. Next plan will match this preference.</p>
        </div>

        <div className={`${glass} p-4 mb-4`}>
          <h3 className="text-sm font-bold text-slate-700 mb-2">📅 Meal Slot Compliance</h3>
          <p className="text-[11px] text-slate-400 mb-3">How well each meal slot scores</p>
          <div className="space-y-2.5">
            {['breakfast', 'snack', 'lunch', 'dinner'].map(slot => {
              const val = p.slotCompliance?.[slot]
              const barColor = val === null || val === undefined ? '#e5e7eb' : val >= 70 ? '#10b981' : val >= 40 ? '#f59e0b' : '#ef4444'
              return (
                <div key={slot} className="flex items-center gap-3">
                  <span className="text-xs text-slate-600 w-20 capitalize font-medium">{slot}</span>
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    {val !== null && val !== undefined && (
                      <div className="h-full rounded-full transition-all duration-700"
                        style={{ width: `${val}%`, backgroundColor: barColor }} />
                    )}
                  </div>
                  <span className="text-xs font-bold text-slate-600 w-12 text-right">
                    {val !== null && val !== undefined ? `${val}%` : 'No data'}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        <div className={`${glass} p-4 mb-4 flex items-center gap-5`}>
          <div className="w-[90px] shrink-0">
            <svg viewBox="0 0 36 36" className="w-[90px] h-[90px] -rotate-90">
              <circle cx="18" cy="18" r="16" fill="none" stroke="#f3f4f6" strokeWidth="3.5" />
              <circle cx="18" cy="18" r="16" fill="none" stroke="#10b981" strokeWidth="3.5"
                strokeLinecap="round" strokeDasharray={dashArray}
                className="transition-all duration-1000" />
            </svg>
            <p className="text-center text-xl font-black text-slate-800 -mt-14">{p.adherencePercent}%</p>
            <p className="text-center text-[10px] text-slate-400 mt-8">adherence</p>
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-700 mb-1">Meal Plan Adherence</h3>
            <p className="text-xs text-slate-500">
              {p.adherencePercent >= 80
                ? 'Great adherence! The AI will maintain similar complexity.'
                : p.adherencePercent >= 60
                ? 'Good adherence. Keep rating meals to improve predictions.'
                : 'Low adherence signals the AI to generate simpler, quicker meals.'}
            </p>
          </div>
        </div>

        <div className={`${glass} p-4 mb-4`}>
          <h3 className="text-sm font-bold text-slate-700 mb-3">🔄 How the AI Adapts</h3>
          <div className="flex items-center gap-2 flex-wrap mb-3">
            {[
              { num: 1, text: 'You rate meals after eating (★1–5)' },
              { num: 2, text: 'AI builds your family preference profile' },
              { num: 3, text: "Next week's plan avoids disliked meals, adds loved ones" },
            ].map((step, i) => (
              <div key={step.num} className="flex items-center gap-2">
                {i > 0 && <span className="text-slate-300 text-lg">→</span>}
                <div className="flex items-center gap-2 bg-slate-50 rounded-xl px-3 py-2 flex-1 min-w-[120px]">
                  <div className="w-6 h-6 rounded-full bg-indigo-500 text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {step.num}
                  </div>
                  <span className="text-xs text-slate-600">{step.text}</span>
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-400 italic">
            This is adaptive preference learning — the same reward-signal architecture
            used in recommendation AI systems, applied to family nutrition.
          </p>
        </div>

        <div className="text-center mt-5 pb-4">
          <button onClick={fetchProfile}
            className="bg-white border border-slate-200 rounded-xl px-5 py-2.5 text-sm text-slate-600 font-medium hover:bg-slate-50 transition">
            🔄 Refresh Profile
          </button>
        </div>
      </div>
    </div>
  )
}
