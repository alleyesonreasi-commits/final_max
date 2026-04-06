import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import {
  ArrowLeft, Calendar, ChefHat, Clock, Flame, Leaf, AlertTriangle,
  ShoppingCart, Apple, Sparkles, ChevronDown, ChevronUp, Loader2,
  Heart, Shield, Users, Wallet, TrendingUp, UtensilsCrossed,
  CheckCircle2, XCircle, Info, RefreshCw, Star
} from 'lucide-react'

const glass = 'bg-white/60 backdrop-blur-xl border border-white/70'
const shadow = 'shadow-[0_8px_32px_rgba(0,0,0,0.08)]'
const pill = 'rounded-[20px]'
const card = `${glass} ${shadow} ${pill} transition-all duration-300`

const GI_COLORS = { low: 'text-emerald-600 bg-emerald-50', medium: 'text-amber-600 bg-amber-50', high: 'text-red-600 bg-red-50' }

const WEEKDAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']

export default function MealPlanPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const pollRef = useRef(null)
  const savePlanRef = useRef(null)
  const saveInFlightRef = useRef(false)

  const [step, setStep] = useState('context')
  const [family, setFamily] = useState(null)
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)

  const [weeklyContext, setWeeklyContext] = useState({
    weekday_cooking_time: 'under_30',
    weekend_cooking_time: 'no_preference',
    eating_out: 'none',
    special_request: '',
    weekly_budget_override: '',
  })
  const [memberContexts, setMemberContexts] = useState([])
  const [budget, setBudget] = useState({ total_monthly_budget: '' })

  const [jobId, setJobId] = useState(null)
  const [progress, setProgress] = useState(0)
  const [statusMsg, setStatusMsg] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  const [selectedDay, setSelectedDay] = useState(0)
  const [expandedMeal, setExpandedMeal] = useState(null)
  const [activeTab, setActiveTab] = useState('meals')
  const [savedToDb, setSavedToDb] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [loadingPrevious, setLoadingPrevious] = useState(false)

  useEffect(() => {
    if (!user) return
    async function load() {
      setLoading(true)
      const { data: fam } = await supabase
        .from('families')
        .select('*')
        .eq('user_id', user.id)
        .single()
      if (!fam) { setLoading(false); return }
      setFamily(fam)
      const { data: mems } = await supabase
        .from('family_members')
        .select('*')
        .eq('family_id', fam.id)
        .order('created_at')
      setMembers(mems || [])
      setMemberContexts((mems || []).map(m => ({
        member_id: m.id,
        member_name: m.name,
        feeling_this_week: 'normal',
        current_goal_override: '',
        active_medications: '',
        fasting_days_this_week: [],
        ekadashi_this_week: false,
        festival_fast_this_week: false,
      })))
      setBudget({ total_monthly_budget: '' })
      setLoading(false)
    }
    load()
  }, [user])

  const startGeneration = async () => {
    setError(null)
    setStep('generating')
    setProgress(5)
    setStatusMsg('Starting generation...')
    try {
      const res = await fetch('/api/meal-gen/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          family,
          members,
          weeklyContext,
          memberContexts,
          budget: { total_monthly_budget: parseInt(budget.total_monthly_budget) || 12000 },
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Generation failed')
      setJobId(data.jobId)
      pollRef.current = setInterval(() => pollStatus(data.jobId), 2000)
    } catch (e) {
      setError(e.message)
      setStep('context')
    }
  }

  const pollStatus = useCallback(async (id) => {
    try {
      const res = await fetch(`/api/meal-gen/status/${id}`)
      const data = await res.json()
      setProgress(data.progress || 0)
      setStatusMsg(data.message || '')
      if (data.status === 'done') {
        clearInterval(pollRef.current)
        setResult(data.result)
        setSavedToDb(false)
        setStep('result')
        if (savePlanRef.current) savePlanRef.current(data.result)
      } else if (data.status === 'error') {
        clearInterval(pollRef.current)
        setError(data.error || 'Generation failed')
        setStep('context')
      }
    } catch (_) {}
  }, [])

  useEffect(() => {
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [])

  const updateMemberCtx = (idx, field, value) => {
    setMemberContexts(prev => {
      const copy = [...prev]
      copy[idx] = { ...copy[idx], [field]: value }
      return copy
    })
  }

  const toggleFastDay = (idx, day) => {
    setMemberContexts(prev => {
      const copy = [...prev]
      const days = [...(copy[idx].fasting_days_this_week || [])]
      const i = days.indexOf(day)
      if (i >= 0) days.splice(i, 1); else days.push(day)
      copy[idx] = { ...copy[idx], fasting_days_this_week: days }
      return copy
    })
  }

  const getNextMonday = () => {
    const d = new Date()
    const day = d.getDay()
    const diff = day === 0 ? 1 : 8 - day
    d.setDate(d.getDate() + diff)
    return d.toISOString().split('T')[0]
  }

  const savePlanToSupabase = async (genResult) => {
    if (!user || !family) return
    if (saveInFlightRef.current) return
    saveInFlightRef.current = true
    setSaveError(null)
    try {
      const planRow = {
        family_id: family.id,
        user_id: user.id,
        week_start: getNextMonday(),
        days: genResult.mealPlan?.days || [],
        conflicts_resolved: genResult.mealPlan?.conflictsResolved || [],
        nutritional_summary: genResult.mealPlan?.nutritionalSummary || {},
        harmony_score: genResult.harmonyScore?.score ?? null,
        harmony_score_breakdown: genResult.harmonyScore || {},
        member_calorie_targets: genResult.memberCalorieTargets || {},
        weekly_context: weeklyContext,
        budget_input: budget,
        generation_status: 'done',
        special_request: weeklyContext.special_request || null,
      }

      const { data: plan, error: planErr } = await supabase
        .from('meal_plans')
        .insert(planRow)
        .select('id')
        .single()

      if (planErr) throw planErr

      const groceryRows = []
      if (genResult.staplesItems?.length) {
        groceryRows.push({
          meal_plan_id: plan.id,
          family_id: family.id,
          user_id: user.id,
          list_type: 'staples',
          items: genResult.staplesItems,
          total_cost: genResult.staplesItems.reduce((s, i) => s + (i.estimatedCost || 0), 0),
        })
      }
      if (genResult.bufferItems?.length) {
        groceryRows.push({
          meal_plan_id: plan.id,
          family_id: family.id,
          user_id: user.id,
          list_type: 'buffer',
          items: genResult.bufferItems,
          total_cost: genResult.bufferItems.reduce((s, i) => s + (i.estimatedCost || 0), 0),
        })
      }

      if (groceryRows.length > 0) {
        const { error: grocErr } = await supabase.from('grocery_lists').insert(groceryRows)
        if (grocErr) throw grocErr
      }

      setSavedToDb(true)
    } catch (e) {
      console.error('Failed to save meal plan:', e)
      setSaveError(e.message || 'Failed to save plan')
      saveInFlightRef.current = false
    }
  }
  savePlanRef.current = savePlanToSupabase

  useEffect(() => {
    if (!user || !family) return
    let cancelled = false
    async function loadPreviousPlan() {
      setLoadingPrevious(true)
      try {
        const { data: plans } = await supabase
          .from('meal_plans')
          .select('*')
          .eq('family_id', family.id)
          .order('created_at', { ascending: false })
          .limit(1)

        if (cancelled) return
        if (plans && plans.length > 0) {
          const p = plans[0]
          const { data: groceries } = await supabase
            .from('grocery_lists')
            .select('*')
            .eq('meal_plan_id', p.id)

          if (cancelled) return
          const staplesRow = groceries?.find(g => g.list_type === 'staples')
          const bufferRow = groceries?.find(g => g.list_type === 'buffer')

          setResult({
            mealPlan: {
              days: p.days,
              conflictsResolved: p.conflicts_resolved,
              nutritionalSummary: p.nutritional_summary,
            },
            harmonyScore: p.harmony_score_breakdown,
            memberCalorieTargets: p.member_calorie_targets,
            staplesItems: staplesRow?.items || [],
            bufferItems: bufferRow?.items || [],
          })
          setSavedToDb(true)
          setStep('result')
        }
      } catch (_) {}
      if (!cancelled) setLoadingPrevious(false)
    }
    loadPreviousPlan()
    return () => { cancelled = true }
  }, [user, family])

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#00C58A]" />
      </div>
    )
  }

  if (!family || !members.length) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 flex items-center justify-center p-4">
        <div className={`${card} p-8 text-center max-w-md`}>
          <Users className="w-12 h-12 text-[#00C58A] mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-slate-800 mb-2">Family Profile Required</h2>
          <p className="text-slate-500 mb-6">Set up your family profile first to generate personalised meal plans.</p>
          <button onClick={() => navigate('/family-setup')}
            className="px-6 py-3 bg-[#00C58A] text-white rounded-2xl font-medium hover:bg-[#00956A] transition-colors">
            Set Up Family
          </button>
        </div>
      </div>
    )
  }

  if (step === 'generating') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 flex items-center justify-center p-4">
        <div className={`${card} p-8 max-w-lg w-full text-center`}>
          <div className="relative w-24 h-24 mx-auto mb-6">
            <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
              <circle cx="48" cy="48" r="42" fill="none" stroke="#e2e8f0" strokeWidth="6" />
              <circle cx="48" cy="48" r="42" fill="none" stroke="#00C58A" strokeWidth="6"
                strokeDasharray={`${2 * Math.PI * 42}`}
                strokeDashoffset={`${2 * Math.PI * 42 * (1 - progress / 100)}`}
                strokeLinecap="round" className="transition-all duration-500" />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-lg font-bold text-[#00C58A]">
              {progress}%
            </span>
          </div>
          <h2 className="text-xl font-semibold text-slate-800 mb-2">Generating Your Meal Plan</h2>
          <p className="text-slate-500 text-sm mb-4">{statusMsg}</p>
          <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
            <Shield className="w-3.5 h-3.5" />
            <span>ICMR-NIN Guidelines Applied</span>
          </div>
        </div>
      </div>
    )
  }

  if (step === 'result' && result) {
    const days = result.mealPlan?.days || []
    const day = days[selectedDay]
    const harmony = result.harmonyScore || {}
    const calorieTargets = result.memberCalorieTargets || {}

    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50">
        <div className="max-w-4xl mx-auto px-4 py-6">
          <div className="flex items-center gap-3 mb-6">
            <button onClick={() => navigate('/dashboard')}
              className="w-10 h-10 rounded-2xl bg-white/60 backdrop-blur-xl border border-white/70 flex items-center justify-center hover:bg-white/80 transition-colors">
              <ArrowLeft className="w-5 h-5 text-slate-700" />
            </button>
            <div className="flex-1">
              <h1 className="text-xl font-bold text-slate-800">Your Meal Plan</h1>
              <p className="text-xs text-slate-500">ICMR-NIN personalised for your family</p>
            </div>
            <button onClick={() => { setStep('context'); setResult(null); setError(null); setSavedToDb(false); setSaveError(null); saveInFlightRef.current = false }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#00C58A]/10 text-[#00C58A] text-sm font-medium hover:bg-[#00C58A]/20 transition-colors">
              <RefreshCw className="w-4 h-4" /> New Plan
            </button>
          </div>

          {harmony.score != null && (
            <div className={`${card} p-4 mb-4`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                    harmony.score >= 90 ? 'bg-emerald-50 text-emerald-600' :
                    harmony.score >= 75 ? 'bg-blue-50 text-blue-600' :
                    harmony.score >= 60 ? 'bg-amber-50 text-amber-600' : 'bg-red-50 text-red-600'
                  }`}>
                    <Heart className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-800">Family Harmony Score</p>
                    <p className="text-xs text-slate-500">{harmony.tier} — {harmony.summary?.split('—')[1]?.trim().slice(0, 80) || ''}</p>
                  </div>
                </div>
                <span className="text-2xl font-bold text-slate-800">{harmony.score}<span className="text-sm text-slate-400">/100</span></span>
              </div>
            </div>
          )}

          {savedToDb && (
            <div className="mb-3 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <p className="text-xs text-emerald-700">Plan saved to your account</p>
            </div>
          )}

          {saveError && (
            <div className="mb-3 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <p className="text-xs text-amber-700">Could not save plan: {saveError}</p>
            </div>
          )}

          <div className="flex gap-2 mb-4 overflow-x-auto pb-2 scrollbar-hide">
            {['meals', 'staples', 'buffer', 'calories'].map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 rounded-2xl text-sm font-medium whitespace-nowrap transition-colors ${
                  activeTab === tab
                    ? 'bg-[#00C58A] text-white'
                    : 'bg-white/60 text-slate-600 hover:bg-white/80'
                }`}>
                {tab === 'meals' ? 'Weekly Meals' : tab === 'staples' ? 'Monthly Staples' : tab === 'buffer' ? 'Dry Fruits & Fruits' : 'ICMR Targets'}
              </button>
            ))}
          </div>

          {activeTab === 'meals' && (
            <>
              <div className="flex gap-2 mb-4 overflow-x-auto pb-2 scrollbar-hide">
                {days.map((d, i) => (
                  <button key={i} onClick={() => setSelectedDay(i)}
                    className={`px-3 py-2 rounded-2xl text-xs font-medium whitespace-nowrap transition-colors ${
                      selectedDay === i
                        ? 'bg-slate-800 text-white'
                        : 'bg-white/60 text-slate-600 hover:bg-white/80'
                    }`}>
                    {d.dayName?.slice(0, 3)}
                  </button>
                ))}
              </div>

              {day && Object.entries(day.meals || {}).map(([slot, meal]) => (
                <div key={slot} className={`${card} p-4 mb-3`}>
                  <button onClick={() => setExpandedMeal(expandedMeal === slot ? null : slot)}
                    className="w-full flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#00C58A]/20 to-teal-100 flex items-center justify-center">
                        {slot === 'breakfast' ? <Flame className="w-5 h-5 text-[#00C58A]" /> :
                         slot === 'lunch' ? <UtensilsCrossed className="w-5 h-5 text-[#00C58A]" /> :
                         <Star className="w-5 h-5 text-[#00C58A]" />}
                      </div>
                      <div className="text-left">
                        <p className="text-xs text-slate-400 uppercase font-medium">{slot}</p>
                        <p className="text-sm font-semibold text-slate-800">{meal.recipeName}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {meal.icmrGI && (
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${GI_COLORS[meal.icmrGI] || ''}`}>
                          GI: {meal.icmrGI}
                        </span>
                      )}
                      {meal.prepTimeMin > 0 && (
                        <span className="text-[10px] text-slate-400 flex items-center gap-0.5">
                          <Clock className="w-3 h-3" />{meal.prepTimeMin}m
                        </span>
                      )}
                      {expandedMeal === slot ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                    </div>
                  </button>

                  {expandedMeal === slot && meal.memberPlates && (
                    <div className="mt-3 pt-3 border-t border-white/40 space-y-2">
                      {Object.entries(meal.memberPlates).map(([name, plate]) => (
                        <div key={name} className="bg-white/40 rounded-xl p-3">
                          <p className="text-sm font-medium text-slate-700 mb-1">{name}</p>
                          {plate.portionNote && <p className="text-xs text-slate-500">Portion: {plate.portionNote}</p>}
                          {plate.modifications?.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {plate.modifications.map((mod, mi) => (
                                <span key={mi} className="text-[10px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">{mod}</span>
                              ))}
                            </div>
                          )}
                          {plate.additives?.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {plate.additives.map((add, ai) => (
                                <span key={ai} className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">+ {add}</span>
                              ))}
                            </div>
                          )}
                          {plate.pullBefore && <p className="text-[10px] text-purple-600 mt-1">{plate.pullBefore}</p>}
                          {plate.clinicalWarning && (
                            <p className="text-[10px] text-red-600 mt-1 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" />{plate.clinicalWarning}
                            </p>
                          )}
                        </div>
                      ))}
                      {meal.estimatedCost > 0 && (
                        <p className="text-xs text-slate-400 mt-2 flex items-center gap-1">
                          <Wallet className="w-3 h-3" /> Est. cost: ₹{meal.estimatedCost}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}

              {day?.fastingMembers?.length > 0 && (
                <div className={`${card} p-4 mb-3 border-amber-200`}>
                  <div className="flex items-center gap-2 mb-2">
                    <Info className="w-4 h-4 text-amber-600" />
                    <p className="text-sm font-medium text-amber-700">Fasting Today</p>
                  </div>
                  <p className="text-xs text-slate-600">{day.fastingMembers.join(', ')}</p>
                  {day.fastingMealSuggestion && <p className="text-xs text-slate-500 mt-1">{day.fastingMealSuggestion}</p>}
                </div>
              )}

              {result.mealPlan?.conflictsResolved?.length > 0 && (
                <div className={`${card} p-4 mb-3`}>
                  <p className="text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Conflicts Resolved
                  </p>
                  <ul className="space-y-1">
                    {result.mealPlan.conflictsResolved.map((c, i) => (
                      <li key={i} className="text-xs text-slate-600">{c}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {activeTab === 'staples' && (
            <div className={`${card} p-5`}>
              <h3 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-[#00C58A]" /> Monthly Staples
              </h3>
              <div className="space-y-2">
                {(result.staplesItems || []).map((item, i) => (
                  <div key={i} className="flex items-center justify-between bg-white/40 rounded-xl p-3">
                    <div>
                      <p className="text-sm font-medium text-slate-700">{item.name}</p>
                      <p className="text-xs text-slate-400">{item.quantity} — {item.category}</p>
                    </div>
                    <span className="text-sm font-semibold text-slate-700">₹{item.estimatedCost}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'buffer' && (
            <div className={`${card} p-5`}>
              <h3 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
                <Apple className="w-5 h-5 text-[#00C58A]" /> Dry Fruits & Seasonal Fruits
              </h3>
              <div className="space-y-2">
                {(result.bufferItems || []).map((item, i) => (
                  <div key={i} className="flex items-center justify-between bg-white/40 rounded-xl p-3">
                    <div>
                      <p className="text-sm font-medium text-slate-700">{item.name}</p>
                      <p className="text-xs text-slate-400">{item.quantity || ''} {item.benefit || ''}</p>
                    </div>
                    <span className="text-sm font-semibold text-slate-700">₹{item.estimatedCost}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'calories' && (
            <div className={`${card} p-5`}>
              <h3 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-[#00C58A]" /> ICMR Daily Targets
              </h3>
              <div className="space-y-3">
                {Object.entries(calorieTargets).map(([name, t]) => (
                  <div key={name} className="bg-white/40 rounded-xl p-4">
                    <p className="text-sm font-semibold text-slate-700 mb-1">{name}</p>
                    <div className="flex gap-4">
                      <div>
                        <p className="text-xs text-slate-400">Calories</p>
                        <p className="text-lg font-bold text-slate-800">{t.kcal} <span className="text-xs font-normal text-slate-400">kcal</span></p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400">Protein</p>
                        <p className="text-lg font-bold text-slate-800">{t.proteinG}<span className="text-xs font-normal text-slate-400">g</span></p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400">Source</p>
                        <p className="text-xs text-slate-600 mt-1">{t.source === 'profile_calculated' ? 'Profile' : 'ICMR RDA'}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50">
      <div className="max-w-2xl mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => navigate('/dashboard')}
            className="w-10 h-10 rounded-2xl bg-white/60 backdrop-blur-xl border border-white/70 flex items-center justify-center hover:bg-white/80 transition-colors">
            <ArrowLeft className="w-5 h-5 text-slate-700" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-800">Weekly Meal Plan</h1>
            <p className="text-xs text-slate-500">Tell us about this week</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-4 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-3">
            <XCircle className="w-5 h-5 text-red-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-red-700">Generation Error</p>
              <p className="text-xs text-red-600 mt-0.5">{error}</p>
            </div>
          </div>
        )}

        <div className={`${card} p-5 mb-4`}>
          <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#00C58A]" /> Weekly Preferences
          </h3>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Weekday Cooking Time</label>
              <select value={weeklyContext.weekday_cooking_time}
                onChange={e => setWeeklyContext(p => ({ ...p, weekday_cooking_time: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl bg-white/60 border border-white/70 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#00C58A]/30">
                <option value="under_30">Under 30 min</option>
                <option value="30_to_60">30-60 min</option>
                <option value="no_limit">No limit</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Weekend Cooking</label>
              <select value={weeklyContext.weekend_cooking_time}
                onChange={e => setWeeklyContext(p => ({ ...p, weekend_cooking_time: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl bg-white/60 border border-white/70 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#00C58A]/30">
                <option value="no_preference">No preference</option>
                <option value="elaborate">Elaborate cooking</option>
                <option value="simple">Keep it simple</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Eating Out This Week</label>
              <select value={weeklyContext.eating_out}
                onChange={e => setWeeklyContext(p => ({ ...p, eating_out: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl bg-white/60 border border-white/70 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#00C58A]/30">
                <option value="none">None</option>
                <option value="1_to_2_times">1-2 times</option>
                <option value="frequently">Frequently</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Special Request (optional)</label>
              <input type="text" value={weeklyContext.special_request}
                onChange={e => setWeeklyContext(p => ({ ...p, special_request: e.target.value }))}
                placeholder="e.g. More South Indian food this week"
                className="w-full px-3 py-2.5 rounded-xl bg-white/60 border border-white/70 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#00C58A]/30" />
            </div>
          </div>
        </div>

        <div className={`${card} p-5 mb-4`}>
          <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#00C58A]" /> Budget
          </h3>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Monthly Food Budget (₹)</label>
            <input type="number" value={budget.total_monthly_budget}
              onChange={e => setBudget({ total_monthly_budget: e.target.value })}
              placeholder="12000"
              className="w-full px-3 py-2.5 rounded-xl bg-white/60 border border-white/70 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#00C58A]/30" />
          </div>
        </div>

        <div className={`${card} p-5 mb-4`}>
          <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
            <Users className="w-4 h-4 text-[#00C58A]" /> This Week's Context per Member
          </h3>
          <div className="space-y-4">
            {memberContexts.map((ctx, idx) => (
              <div key={idx} className="bg-white/40 rounded-xl p-4">
                <p className="text-sm font-semibold text-slate-700 mb-2">{ctx.member_name}</p>
                <div className="space-y-2">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">How are they feeling?</label>
                    <select value={ctx.feeling_this_week}
                      onChange={e => updateMemberCtx(idx, 'feeling_this_week', e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-white/60 border border-white/70 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#00C58A]/30">
                      <option value="normal">Normal</option>
                      <option value="tired">Tired / Low energy</option>
                      <option value="sick">Under the weather</option>
                      <option value="great">Feeling great</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">Active Medications (optional)</label>
                    <input type="text" value={ctx.active_medications}
                      onChange={e => updateMemberCtx(idx, 'active_medications', e.target.value)}
                      placeholder="e.g. Metformin morning, Thyronorm morning"
                      className="w-full px-3 py-2 rounded-lg bg-white/60 border border-white/70 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#00C58A]/30" />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Fasting Days This Week</label>
                    <div className="flex flex-wrap gap-1">
                      {WEEKDAYS.map(day => (
                        <button key={day} onClick={() => toggleFastDay(idx, day)}
                          className={`text-[10px] px-2 py-1 rounded-lg transition-colors ${
                            ctx.fasting_days_this_week?.includes(day)
                              ? 'bg-[#00C58A] text-white'
                              : 'bg-white/60 text-slate-500 hover:bg-white/80'
                          }`}>
                          {day.slice(0, 3)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer">
                      <input type="checkbox" checked={ctx.ekadashi_this_week}
                        onChange={e => updateMemberCtx(idx, 'ekadashi_this_week', e.target.checked)}
                        className="rounded border-slate-300 text-[#00C58A] focus:ring-[#00C58A]/30" />
                      Ekadashi
                    </label>
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer">
                      <input type="checkbox" checked={ctx.festival_fast_this_week}
                        onChange={e => updateMemberCtx(idx, 'festival_fast_this_week', e.target.checked)}
                        className="rounded border-slate-300 text-[#00C58A] focus:ring-[#00C58A]/30" />
                      Festival Fast
                    </label>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <button onClick={startGeneration}
          className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#00C58A] to-[#00956A] text-white font-semibold text-base shadow-lg hover:shadow-xl transition-all active:scale-[0.98] flex items-center justify-center gap-2">
          <Sparkles className="w-5 h-5" />
          Generate ICMR Meal Plan
        </button>
      </div>
    </div>
  )
}
