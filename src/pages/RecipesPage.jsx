import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import { ArrowLeft, Clock, Loader2, ChefHat } from 'lucide-react'

const glass = 'bg-white/70 backdrop-blur-xl border border-white/50 rounded-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.08)]'

const SLOT_META = {
  breakfast: { label: 'Breakfast', time: '7-9 AM', color: 'bg-amber-50 text-amber-700 border-amber-100' },
  snacks: { label: 'Snack', time: '4-5 PM', color: 'bg-sky-50 text-sky-700 border-sky-100' },
  lunch: { label: 'Lunch', time: '12-2 PM', color: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
  dinner: { label: 'Dinner', time: '7-9 PM', color: 'bg-indigo-50 text-indigo-700 border-indigo-100' },
}

const GI_BADGE = {
  low: { label: 'Low GI', cls: 'bg-green-50 text-green-700 border-green-100' },
  medium: { label: 'Med GI', cls: 'bg-yellow-50 text-yellow-700 border-yellow-100' },
  high: { label: 'High GI', cls: 'bg-red-50 text-red-700 border-red-100' },
}

function Bg() {
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden"
      style={{ background: 'linear-gradient(135deg,#f0fdf9 0%,#fefce8 50%,#fff7ed 100%)' }}>
      <div className="absolute -top-20 -left-20 w-80 h-80 rounded-full opacity-30"
        style={{ background: 'radial-gradient(circle,#fde68a,transparent 70%)', filter: 'blur(60px)' }} />
      <div className="absolute bottom-0 right-0 w-72 h-72 rounded-full opacity-20"
        style={{ background: 'radial-gradient(circle,#6ee7b7,transparent 70%)', filter: 'blur(50px)' }} />
    </div>
  )
}

export default function RecipesPage() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [todayMeals, setTodayMeals] = useState([])
  const [activeSlot, setActiveSlot] = useState(null)
  const [recipeSteps, setRecipeSteps] = useState({})
  const [loadingSteps, setLoadingSteps] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [family, setFamily] = useState(null)
  const [planId, setPlanId] = useState(null)
  const [dayIndex, setDayIndex] = useState(0)

  useEffect(() => {
    if (user) loadTodayMeals()
  }, [user])

  async function loadTodayMeals() {
    setLoading(true)
    setError('')
    try {
      const { data: fams } = await supabase
        .from('families').select('id')
        .eq('user_id', user.id).limit(1)
      if (!fams?.length) { setError('No family found. Set up your profile first.'); return }
      setFamily(fams[0])

      const { data: plans } = await supabase
        .from('meal_plans').select('id, days')
        .eq('family_id', fams[0].id)
        .eq('generation_status', 'done')
        .order('created_at', { ascending: false }).limit(1)

      const plan = plans?.[0]
      if (!plan?.days?.length) {
        setError('No meal plan found. Generate your plan first.')
        return
      }
      setPlanId(plan.id)

      const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
      const todayName = DAY_NAMES[new Date().getDay()]
      const todayDayIdx = plan.days.findIndex(d => d.dayName === todayName)
      const actualIdx = todayDayIdx >= 0 ? todayDayIdx : 0
      setDayIndex(actualIdx)
      const todayDay = plan.days[actualIdx]

      const meals = Object.entries(todayDay?.meals || {})
        .filter(([, m]) => m?.recipeName)
        .map(([slot, meal]) => ({ slot, ...meal, ...(SLOT_META[slot] || {}) }))
        .sort((a, b) =>
          Object.keys(SLOT_META).indexOf(a.slot) - Object.keys(SLOT_META).indexOf(b.slot)
        )

      setTodayMeals(meals)
      if (meals.length > 0) setActiveSlot(meals[0].slot)

    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function loadSteps(meal) {
    if (recipeSteps[meal.slot]) return
    setLoadingSteps(meal.slot)

    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/recipe-gen', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          recipeName: meal.recipeName,
          familySize: 4,
          mealPlanId: planId,
          dayIndex,
          slot: meal.slot,
        }),
      })
      const detail = await res.json()
      setRecipeSteps(prev => ({ ...prev, [meal.slot]: detail }))
    } catch (err) {
      console.error('Steps fetch failed:', err.message)
    } finally {
      setLoadingSteps(null)
    }
  }

  const activeMeal = todayMeals.find(m => m.slot === activeSlot)
  const gi = activeMeal?.icmrGI ? GI_BADGE[activeMeal.icmrGI] || GI_BADGE.medium : null

  const todayStr = new Date().toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long',
  })

  return (
    <div className="min-h-screen pb-24">
      <Bg />

      <div className="max-w-lg mx-auto px-4 pt-6">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-full bg-white/70 backdrop-blur flex items-center justify-center
                       border border-white/50 shadow-sm hover:bg-white transition-all">
            <ArrowLeft size={18} strokeWidth={2.5} className="text-slate-600" />
          </button>
          <div>
            <h1 className="font-black text-slate-800 text-xl">Cook Today</h1>
            <p className="text-xs text-slate-400">{todayStr}</p>
          </div>
        </div>

        {loading && (
          <div className="flex flex-col items-center gap-3 py-20 text-slate-400">
            <Loader2 size={32} className="animate-spin" />
            <p className="text-sm">Loading today's cooking guide...</p>
          </div>
        )}

        {error && (
          <div className={`${glass} p-5 text-center`}>
            <ChefHat size={40} className="mx-auto text-slate-300 mb-3" />
            <p className="text-slate-500 text-sm">{error}</p>
            <button onClick={() => navigate('/meal-plan')}
              className="mt-4 px-5 py-2 rounded-xl bg-emerald-500 text-white font-bold text-sm">
              Generate Meal Plan
            </button>
          </div>
        )}

        {!loading && !error && todayMeals.length > 0 && (
          <>
            <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
              {todayMeals.map(m => (
                <button
                  key={m.slot}
                  onClick={() => { setActiveSlot(m.slot) }}
                  className={`shrink-0 px-4 py-2 rounded-full text-sm font-bold border transition-all
                    ${activeSlot === m.slot
                      ? 'bg-emerald-500 text-white border-emerald-500 shadow-md'
                      : 'bg-white/70 text-slate-600 border-slate-100'}`}>
                  {m.label}
                  {m._recalibrated && <span className="ml-1 text-[10px]">🔄</span>}
                </button>
              ))}
            </div>

            {activeMeal && (
              <div className={`${glass} p-5 space-y-4`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-black text-slate-800 text-lg leading-tight">
                      {activeMeal.recipeName}
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      <Clock size={11} className="inline mr-1" />
                      {activeMeal.time}
                      {activeMeal.prepTimeMin > 0 && ` · ${activeMeal.prepTimeMin} min prep`}
                    </p>
                  </div>
                  {gi && (
                    <span className={`text-[10px] font-bold px-2 py-1 rounded-full border shrink-0 ${gi.cls}`}>
                      {gi.label}
                    </span>
                  )}
                </div>

                {(activeMeal.protein || activeMeal.carbs || activeMeal.fat) && (
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'Protein', val: activeMeal.protein, unit: 'g', color: 'text-blue-600' },
                      { label: 'Carbs', val: activeMeal.carbs, unit: 'g', color: 'text-amber-600' },
                      { label: 'Fat', val: activeMeal.fat, unit: 'g', color: 'text-rose-500' },
                    ].map(macro => (
                      <div key={macro.label}
                        className="bg-white/50 rounded-xl p-2 text-center border border-white/50">
                        <div className={`font-black text-lg ${macro.color}`}>
                          {macro.val}{macro.unit}
                        </div>
                        <div className="text-[10px] text-slate-400 font-medium">{macro.label}</div>
                      </div>
                    ))}
                  </div>
                )}

                {activeMeal.totalKcal && (
                  <div className="text-center text-sm font-bold text-slate-600">
                    ~{activeMeal.totalKcal} kcal
                  </div>
                )}

                {activeMeal._recalibrated && (
                  <div className="bg-blue-50 border border-blue-100 rounded-xl px-3 py-2 text-xs text-blue-600">
                    This meal was adjusted today to meet your daily calorie goal.
                  </div>
                )}

                {!recipeSteps[activeSlot] && (
                  <button
                    onClick={() => loadSteps(activeMeal)}
                    disabled={loadingSteps === activeSlot}
                    className="w-full py-3 rounded-xl bg-emerald-500 text-white font-bold text-sm
                               hover:bg-emerald-600 active:scale-95 transition-all
                               disabled:opacity-60 flex items-center justify-center gap-2">
                    {loadingSteps === activeSlot ? (
                      <><Loader2 size={16} className="animate-spin" /> Generating steps...</>
                    ) : (
                      'Get Cooking Steps'
                    )}
                  </button>
                )}

                {recipeSteps[activeSlot] && (
                  <div className="space-y-3">
                    <h3 className="font-bold text-slate-700 text-sm">Step-by-step</h3>

                    {recipeSteps[activeSlot].ingredients && (
                      <div className="bg-white/50 rounded-xl p-3 border border-white/50">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-2">Ingredients</p>
                        <div className="flex flex-wrap gap-1.5">
                          {(recipeSteps[activeSlot].ingredients || []).map((ing, i) => (
                            <span key={i} className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-full text-xs font-medium">
                              {typeof ing === 'string' ? ing : ing.text || ing}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {(recipeSteps[activeSlot].steps || recipeSteps[activeSlot].instructions || []).map((step, i) => {
                      const stepText = typeof step === 'string' ? step : (step.text || step.title || '')
                      const warnings = step.warnings || step.memberWarnings || []
                      return (
                        <div key={i}>
                          <div className="flex gap-3">
                            <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700
                                             text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                              {i + 1}
                            </span>
                            <p className="text-sm text-slate-600 leading-relaxed">{stepText}</p>
                          </div>
                          {warnings.length > 0 && (
                            <div className="ml-9 mt-1 space-y-1">
                              {warnings.map((w, j) => (
                                <div key={j} className="text-xs bg-amber-50 border border-amber-100 rounded-lg px-2 py-1 text-amber-700">
                                  {w.text || w}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
