import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import {
  ChefHat, Wallet, Calendar, Pencil, CheckCircle2,
  Loader2, Users, RefreshCw, ShoppingCart, ArrowRight,
  ChevronDown, ChevronUp, Shield, AlertTriangle, Clock,
  ThumbsUp, ThumbsDown, SkipForward, Star
} from 'lucide-react'

function getCurrentWeekStart() {
  const now = new Date()
  const day = now.getDay()
  const diff = day === 0 ? -6 : 1 - day
  const d = new Date(now)
  d.setDate(now.getDate() + diff)
  d.setHours(0, 0, 0, 0)
  return d.toISOString().split('T')[0]
}
function getCurrentMonthYear() {
  const n = new Date()
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`
}
function getDaysInCurrentMonth() {
  const n = new Date()
  return new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate()
}
function fmt(n) { return `₹${Number(n || 0).toLocaleString('en-IN')}` }

const WEEK_DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
const GOAL_OPTIONS = [
  {v:'maintain',l:'Maintain'},{v:'weight_loss',l:'Weight Loss'},
  {v:'weight_gain',l:'Weight Gain'},{v:'build_muscle',l:'Build Muscle'},
  {v:'manage_condition',l:'Manage Condition'},
]
const DAY_SHORT = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']

const glass    = 'bg-white/70 backdrop-blur-xl border border-white/50 rounded-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.08)]'
const glassDark= 'bg-slate-800/85 backdrop-blur-xl border border-white/10 rounded-[20px]'
const inputCls = 'w-full px-4 py-3 rounded-2xl border border-white/50 bg-white/60 text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C58A]/40'
const btnGreen = 'px-5 py-3 rounded-2xl font-bold text-sm bg-gradient-to-br from-[#00C58A] to-[#00A572] text-white hover:scale-[1.02] hover:shadow-lg active:scale-95 transition-all duration-200 flex items-center justify-center gap-2'
const btnGhost = 'px-5 py-3 rounded-2xl font-bold text-sm bg-white/60 border border-white/50 text-slate-700 hover:bg-white/90 transition-all flex items-center justify-center gap-2'
const chipBase = 'px-4 py-2 rounded-xl text-sm font-semibold border transition-all'
const chipOn  = 'bg-[#00C58A] text-white border-[#00C58A]'
const chipOff = 'bg-white/60 text-slate-600 border-white/50 hover:bg-white'

function StarRating({ rating, tags, feedbackTags, onRate, onTagToggle }) {
  const [showTags, setShowTags] = useState(false)

  return (
    <div className="mt-3 pt-3 border-t border-white/40" onClick={e => e.stopPropagation()}>
      <div className="flex items-center gap-2">
        <p className="text-[10px] text-slate-400 font-semibold mr-1">Rate:</p>
        {[1,2,3,4,5].map(star => (
          <button key={star}
            onClick={e => {
              e.preventDefault()
              onRate(star)
              if (star <= 2 || star >= 4) setShowTags(true)
            }}
            className="transition-transform hover:scale-125 active:scale-90">
            <Star size={20}
              className={star <= rating ? 'text-amber-400 fill-amber-400' : 'text-slate-300'}
              strokeWidth={1.5} />
          </button>
        ))}
        {rating > 0 && (
          <span className="text-xs font-bold text-amber-500 ml-1">{rating}/5</span>
        )}
      </div>
      {(showTags || (tags && tags.length > 0)) && rating > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {feedbackTags.map(tag => {
            const on = (tags || []).includes(tag.id)
            return (
              <button key={tag.id}
                onClick={e => { e.preventDefault(); onTagToggle(tag.id) }}
                className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-all ${
                  on ? 'bg-amber-100 text-amber-700 border-amber-300' : 'bg-white/50 text-slate-400 border-white/40'
                }`}>
                {tag.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

const Bg = () => (
  <div className="fixed inset-0 -z-10 overflow-hidden">
    <div className="absolute inset-0 bg-gradient-to-br from-[#f0fdf9] via-[#e8f8ff] to-[#f5f0ff]"/>
    <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] rounded-full bg-[#00C58A]/10 blur-3xl"/>
    <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full bg-cyan-400/10 blur-3xl"/>
  </div>
)

export default function MealPlanPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [state,        setState]        = useState('loading')
  const [family,       setFamily]       = useState(null)
  const [members,      setMembers]      = useState([])
  const [budget,       setBudget]       = useState(null)
  const [weeklyCtx,    setWeeklyCtx]    = useState(null)
  const [mealPlan,     setMealPlan]     = useState(null)
  const [groceryLists, setGroceryLists] = useState([])
  const [budgetInput,  setBudgetInput]  = useState('')
  const [form,         setForm]         = useState(null)
  const [genStatus,    setGenStatus]    = useState({ progress: 5, message: 'Starting...' })
  const [error,        setError]        = useState('')
  const [saveError,    setSaveError]    = useState('')
  const [expandedMember, setExpandedMember] = useState(null)
  const [activeDay,    setActiveDay]    = useState(0)
  const [feedback,     setFeedback]    = useState({})
  const [feedbackSaving, setFeedbackSaving] = useState({})
  const pollRef    = useRef(null)
  const trickleRef = useRef(null)
  useEffect(() => { if (user) load() }, [user])
  useEffect(() => () => {
    if (pollRef.current)    clearTimeout(pollRef.current)
    if (trickleRef.current) clearInterval(trickleRef.current)
  }, [])

  const FEEDBACK_TAGS = [
    { id: 'too_spicy', label: '🌶️ Too Spicy' },
    { id: 'too_bland', label: '😐 Too Bland' },
    { id: 'too_heavy', label: '🫃 Too Heavy' },
    { id: 'too_light', label: '🪶 Too Light' },
    { id: 'loved_it', label: '😍 Loved It' },
    { id: 'kid_refused', label: '👶 Kid Refused' },
    { id: 'took_too_long', label: '⏰ Took Too Long' },
    { id: 'great_taste', label: '👨‍🍳 Great Taste' },
    { id: 'too_oily', label: '🫒 Too Oily' },
  ]

  async function loadFeedback(planId) {
    try {
      const { data: rows } = await supabase
        .from('meal_feedback')
        .select('*')
        .eq('meal_plan_id', planId)
      const fb = {};
      (rows || []).forEach(f => { fb[`${f.day_index}_${f.meal_type}`] = f })
      setFeedback(fb)
    } catch (_) {}
  }

  async function submitStarRating(dayIndex, mealType, rating, recipeName, dayName, tags = []) {
    const key = `${dayIndex}_${mealType}`
    setFeedback(prev => ({ ...prev, [key]: { ...prev[key], rating, feedback_tags: tags, liked: rating >= 4 } }))
    try {
      const { data: { session } } = await supabase.auth.getSession()
      await fetch('/api/meals/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({
          family_id: family?.id,
          meal_plan_id: mealPlan?.id,
          day_index: dayIndex,
          day_name: dayName || '',
          meal_type: mealType,
          recipe_name: recipeName || '',
          rating,
          feedback_tags: tags,
        }),
      })
    } catch (_) {}
  }
  useEffect(() => () => { if (pollRef.current) clearInterval(pollRef.current) }, [])

  async function load() {
    setState('loading'); setError(''); setSaveError('')

    const { data: famCheck } = await supabase
      .from('families').select('id').eq('user_id', user.id).maybeSingle()
    if (!famCheck) { setState('no_profile'); return }

    const { data: fam, error: famErr } = await supabase
      .from('families').select('*').eq('user_id', user.id).single()
    if (famErr || !fam) { setState('no_profile'); return }
    setFamily(fam)

    const { data: mems } = await supabase
      .from('family_members').select('*').eq('family_id', fam.id).order('age', { ascending: false })
    setMembers(mems || [])

    const { data: bud } = await supabase
      .from('monthly_budgets').select('*')
      .eq('family_id', fam.id).eq('month_year', getCurrentMonthYear())
      .maybeSingle()
    setBudget(bud || null)
    if (!bud) { setState('setup_budget'); return }

    const ws = getCurrentWeekStart()
    const { data: plans } = await supabase
      .from('meal_plans').select('*')
      .eq('family_id', fam.id).eq('week_start', ws).eq('generation_status', 'done')
      .order('created_at', { ascending: false }).limit(1)

    if (plans && plans.length > 0) {
      setMealPlan(plans[0])
      loadFeedback(plans[0].id)
      const { data: lists } = await supabase
        .from('grocery_lists').select('*').eq('meal_plan_id', plans[0].id)
      setGroceryLists(lists || [])
      if (location.pathname.endsWith('/context')) {
        initForm(fam, mems || [])
        setState('context_form')
        return
      }
      setState('view_plan')
      return
    }

    const { data: ctx } = await supabase
      .from('weekly_contexts').select('*')
      .eq('family_id', fam.id).eq('week_start', ws)
      .maybeSingle()
    setWeeklyCtx(ctx || null)

    const wantsContextForm = location.pathname.endsWith('/context')

    if (ctx && !wantsContextForm) { setState('context_review') }
    else { initForm(fam, mems || []); setState('context_form') }
  }

  function initForm(fam, mems) {
    setForm({
      eatingOut:           'none',
      weekdayCookingTime:  'no_limit',
      weekendCookingTime:  'no_preference',
      weeklyBudgetOverride:'',
      specialRequest:      '',
      memberContexts: mems.map(m => ({
        member_id:                    m.id,
        member_name:                  m.name,
        current_goal_override:        m.primary_goal || 'maintain',
        current_weight_kg:            '',
        feeling_this_week:            '',
        active_medications:           '',
        health_conditions_this_week:  m.health_conditions || [],
        fasting_days_this_week:       [],
        ekadashi_this_week:           false,
        festival_fast_this_week:      false,
        non_veg_days_this_week:       m.occasional_nonveg_days || m.occasional_non_veg_days || [],
        non_veg_types_this_week:      m.occasional_nonveg_types || m.occasional_non_veg_types || [],
        tiffin_this_week:             m.tiffin_needed === 'school' || m.tiffin_needed === 'office' || m.tiffin_needed === 'yes_school' || m.tiffin_needed === 'yes_office',
        spice_this_week:              m.spice_tolerance || 'medium',
      }))
    })
  }

  async function saveBudget() {
    const amt = parseFloat(budgetInput)
    if (!amt || amt <= 0) { setError('Please enter a valid budget amount.'); return }
    const memberCount = members.length || 1
    const minPerPerson = 1500
    const minBudget = minPerPerson * memberCount
    const days = getDaysInCurrentMonth()
    const perPersonPerDay = Math.round(amt / memberCount / days)
    if (amt < minBudget) {
      setError(`₹${amt.toLocaleString('en-IN')} is too low for ${memberCount} member${memberCount > 1 ? 's' : ''}. That's only ₹${perPersonPerDay}/person/day — not enough for basic nutrition. Minimum recommended: ₹${minBudget.toLocaleString('en-IN')}/month (₹${minPerPerson}/person).`)
      return
    }
    setError('')
    const staples     = Math.round(amt * 0.40)
    const perishables = Math.round(amt * 0.50)
    const buffer      = Math.round(amt * 0.10)
    const dailyLimit  = Math.round(perishables / days)

    const { data, error: e } = await supabase.from('monthly_budgets').upsert({
      family_id: family.id, month_year: getCurrentMonthYear(),
      total_monthly_budget: amt, staples_budget: staples,
      perishables_budget: perishables, buffer_budget: buffer, daily_perishable_limit: dailyLimit,
    }, { onConflict: 'family_id,month_year' }).select().single()

    if (e) { setError('Could not save budget: ' + e.message); return }
    setBudget(data)
    initForm(family, members)
    setState('context_form')
  }

  async function saveContextAndGenerate() {
    setError('')
    const ws = getCurrentWeekStart()
    const { data, error: e } = await supabase.from('weekly_contexts').upsert({
      family_id:             family.id,
      week_start:            ws,
      eating_out:            form.eatingOut,
      weekday_cooking_time:  form.weekdayCookingTime,
      weekend_cooking_time:  form.weekendCookingTime,
      weekly_budget_override: form.weeklyBudgetOverride ? parseFloat(form.weeklyBudgetOverride) : null,
      special_request:       form.specialRequest || null,
      member_contexts:       form.memberContexts,
    }, { onConflict: 'family_id,week_start' }).select().single()

    if (e) { setError('Could not save weekly context: ' + e.message); return }
    setWeeklyCtx(data)
    startGeneration(data)
  }

  async function startGeneration(ctx) {
    setState('generating'); setError(''); setSaveError('')
    setGenStatus({ progress: 5, message: 'Starting...' })

    const familyMemberCount = members.length
    const conflictCount = members.filter(m =>
      (m.health_conditions || []).filter(c => c && c !== 'none').length > 0
    ).length
    const medCount = members.filter(m => (m.medications || '').trim()).length

    const statusSteps = [
      { progress: 8,  message: `Loading ${familyMemberCount}-member family profile from database...`, delay: 0 },
      { progress: 16, message: `Computing ICMR-NIN daily calorie targets for ${familyMemberCount} members...`, delay: 900 },
      { progress: 24, message: `Running 6-level conflict detection engine...`, delay: 1800 },
      { progress: 32, message: `Conflict engine: ${conflictCount} clinical constraint${conflictCount !== 1 ? 's' : ''} detected`, delay: 2700 },
      { progress: 38, message: `Parsing medication directives for ${medCount} member${medCount !== 1 ? 's' : ''}...`, delay: 3400 },
      { progress: 44, message: `Medication guardrails: absorption windows scheduled`, delay: 4200 },
      { progress: 50, message: `Computing "One Base, Many Plates" modifiers per member...`, delay: 5000 },
      { progress: 56, message: `Plate modifiers ready: pull-before events, additives, withheld items`, delay: 5800 },
      { progress: 62, message: `Calling AI — Generating monthly staples list within budget...`, delay: 6600 },
      { progress: 70, message: `Calling AI — Building 21 personalized meals for 7 days...`, delay: 7400 },
      { progress: 80, message: `Meal plan received — validating JSON structure...`, delay: 8200 },
      { progress: 86, message: `Computing Family Harmony Score...`, delay: 8800 },
      { progress: 92, message: `Generating smart grocery lists (staples + perishables + buffer)...`, delay: 9400 },
      { progress: 97, message: `Saving plan to database...`, delay: 10000 },
    ]

    statusSteps.forEach(({ progress, message, delay }) => {
      setTimeout(() => {
        setGenStatus(prev => {
          if (prev.progress > progress) return prev
          return { progress, message }
        })
      }, delay)
    })

    if (trickleRef.current) clearInterval(trickleRef.current)
    trickleRef.current = setInterval(() => {
      setGenStatus(prev => {
        if (prev.progress >= 98) return prev
        return { ...prev, progress: prev.progress + 0.5 }
      })
    }, 3000)

    const days        = getDaysInCurrentMonth()
    const eatingOut   = ctx.eating_out || 'none'
    let mult = 1.0
    if (eatingOut === '1_to_2_times') mult = 0.88
    else if (eatingOut === 'frequently') mult = 0.72
    const adj             = Math.round(budget.total_monthly_budget * mult)
    const perishables     = Math.round(adj * 0.50)
    const weeklyPerishable= ctx.weekly_budget_override || Math.round((perishables / days) * 7)

    try {
      const { data: { session } } = await supabase.auth.getSession()

      const res = await fetch('/api/meal-plan/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({
          language: ctx.member_contexts?.[0]?.language || 'en',
          special_request: ctx.special_request || '',
        }),
      })

      const text = await res.text()
      if (!text) throw new Error('Server returned empty response (status ' + res.status + ')')
      let body
      try { body = JSON.parse(text) } catch (_) {
        throw new Error('Server error (status ' + res.status + '): ' + text.slice(0, 200))
      }
      if (body.error) throw new Error(body.error)

      if (body.save_error) {
        setSaveError('Plan generated but could not be saved: ' + body.save_error +
          ' — Check that SUPABASE_SERVICE_KEY is set in Replit Secrets.')
      }

      if (trickleRef.current) { clearInterval(trickleRef.current); trickleRef.current = null }
      setGenStatus({ progress: 99, message: 'Done! Loading your plan...' })
      await reloadPlanFromDB()
    } catch (e) {
      if (trickleRef.current) { clearInterval(trickleRef.current); trickleRef.current = null }
      setError('Failed to generate plan: ' + e.message)
      setState('context_review')
    }
  }

  async function reloadPlanFromDB() {
    const ws = getCurrentWeekStart()
    let attempts = 0
    const maxAttempts = 8

    const tryLoad = async () => {
      attempts++
      const { data: plans } = await supabase
        .from('meal_plans').select('*')
        .eq('family_id', family.id).eq('week_start', ws).eq('generation_status', 'done')
        .order('created_at', { ascending: false }).limit(1)

      if (plans && plans.length > 0) {
        setMealPlan(plans[0])
        loadFeedback(plans[0].id)
        const { data: lists } = await supabase
          .from('grocery_lists').select('*').eq('meal_plan_id', plans[0].id)
        setGroceryLists(lists || [])
        setState('view_plan')
        return
      }

      if (attempts < maxAttempts) {
        setTimeout(tryLoad, 2000)
      } else {
        setError('Plan generated but could not be retrieved from database. ' +
          'Check SUPABASE_SERVICE_KEY in Replit Secrets.')
        setState('context_review')
      }
    }

    await tryLoad()
  }

  function updateMemberCtx(idx, field, val) {
    const next = [...form.memberContexts]
    next[idx] = { ...next[idx], [field]: val }
    setForm(f => ({ ...f, memberContexts: next }))
  }

  if (state === 'loading') return (
    <div className="min-h-screen flex items-center justify-center"><Bg/>
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="animate-spin text-[#00C58A]" size={32}/>
        <p className="text-slate-500 text-sm font-medium">Loading meal plan...</p>
      </div>
    </div>
  )

  if (state === 'no_profile') return (
    <div className="min-h-screen flex items-center justify-center p-6"><Bg/>
      <div className={`${glass} p-8 max-w-sm w-full text-center`}>
        <Users className="mx-auto mb-4 text-[#00C58A]" size={40} strokeWidth={1.5}/>
        <h2 className="text-xl font-black text-slate-800 mb-2">Profile Required</h2>
        <p className="text-slate-500 text-sm mb-6">Complete your family profile first to unlock meal plans.</p>
        <button onClick={() => navigate('/family-setup')} className={btnGreen + ' w-full'}>
          Set Up My Family →
        </button>
      </div>
    </div>
  )

  if (state === 'setup_budget') return (
    <div className="min-h-screen flex items-center justify-center p-6"><Bg/>
      <div className={`${glass} p-8 max-w-md w-full`}>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#00C58A] to-[#00A572] flex items-center justify-center">
            <Wallet size={20} className="text-white"/>
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-800">Monthly Grocery Budget</h2>
            <p className="text-xs text-slate-400">Set once per month · locked after confirmation</p>
          </div>
        </div>
        <p className="text-slate-500 text-sm mb-5 leading-relaxed">
          Enter your total monthly grocery budget. We auto-split it:
          <span className="font-semibold text-slate-700"> 40% staples · 50% weekly perishables · 10% dry fruits &amp; buffer.</span>
        </p>
        <div className="relative mb-4">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-lg">₹</span>
          <input type="number" placeholder="e.g. 10000" value={budgetInput}
            onChange={e => setBudgetInput(e.target.value)}
            className="w-full pl-9 pr-4 py-3.5 rounded-2xl border border-white/50 bg-white/60 text-slate-800 font-bold text-xl focus:outline-none focus:ring-2 focus:ring-[#00C58A]/40"/>
        </div>
        {budgetInput && parseFloat(budgetInput) > 0 && (() => {
          const amt = parseFloat(budgetInput)
          const mc = members.length || 1
          const ppd = Math.round(amt / mc / getDaysInCurrentMonth())
          const isLow = amt < 1500 * mc
          const isModest = !isLow && ppd < 80
          return <>
            <div className="bg-white/40 rounded-2xl p-4 mb-4 grid grid-cols-3 gap-3 text-center">
              {[['Staples',0.40],['Perishables',0.50],['Buffer',0.10]].map(([l,p]) => (
                <div key={l}>
                  <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide">{l}</p>
                  <p className="text-sm font-black text-slate-800">{fmt(amt*p)}</p>
                  <p className="text-[10px] text-slate-400">{p*100}%</p>
                </div>
              ))}
            </div>
            <div className={`rounded-2xl p-3 mb-5 text-center ${isLow ? 'bg-red-50 border border-red-200' : isModest ? 'bg-amber-50 border border-amber-200' : 'bg-emerald-50 border border-emerald-200'}`}>
              <p className={`text-xs font-bold ${isLow ? 'text-red-600' : isModest ? 'text-amber-600' : 'text-emerald-600'}`}>
                ₹{ppd}/person/day for {mc} member{mc > 1 ? 's' : ''}
              </p>
              <p className={`text-[10px] mt-0.5 ${isLow ? 'text-red-400' : isModest ? 'text-amber-400' : 'text-emerald-400'}`}>
                {isLow ? '⚠️ Too low for basic nutrition' : isModest ? '⚡ Tight but manageable — simple meals' : '✅ Good budget for balanced meals'}
              </p>
            </div>
          </>
        })()}
        {error && <p className="text-red-500 text-sm mb-3 font-medium">{error}</p>}
        <button onClick={saveBudget} className={btnGreen + ' w-full text-base py-4'}>
          Confirm Budget &amp; Continue →
        </button>
      </div>
    </div>
  )

  if (state === 'context_review') return (
    <div className="min-h-screen flex items-center justify-center p-6"><Bg/>
      <div className={`${glass} p-8 max-w-md w-full`}>
        <Calendar className="mb-4 text-[#00C58A]" size={32} strokeWidth={1.5}/>
        <h2 className="text-xl font-black text-slate-800 mb-1">This Week's Plan</h2>
        <p className="text-slate-400 text-sm mb-6">Week of {getCurrentWeekStart()}</p>
        {weeklyCtx && (
          <div className="bg-white/40 rounded-2xl p-4 mb-6 space-y-2 text-sm text-slate-600">
            <p><span className="font-semibold">Eating out:</span> {weeklyCtx.eating_out || 'none'}</p>
            <p><span className="font-semibold">Weekday cook time:</span> {weeklyCtx.weekday_cooking_time}</p>
            {weeklyCtx.special_request && (
              <p><span className="font-semibold">Special request:</span> {weeklyCtx.special_request}</p>
            )}
          </div>
        )}
        {saveError && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 mb-4 text-amber-700 text-xs font-medium">
            {saveError}
          </div>
        )}
        {error && <p className="text-red-500 text-sm mb-3">{error}</p>}
        <div className="flex flex-col gap-3">
          <button
            onClick={() => weeklyCtx ? startGeneration(weeklyCtx) : (initForm(family, members), setState('context_form'))}
            className={btnGreen + ' w-full text-base py-4'}>
            <ChefHat size={20}/>
            {weeklyCtx ? 'Generate Plan (No Changes)' : 'Set Up This Week'}
          </button>
          <button onClick={() => { initForm(family, members); setState('context_form') }}
            className={btnGhost + ' w-full'}>
            <Pencil size={16}/> Modify This Week's Details
          </button>
        </div>
      </div>
    </div>
  )

  if (state === 'context_form' && form) return (
    <div className="min-h-screen"><Bg/>
      <div className="max-w-2xl mx-auto px-4 py-8 space-y-4">
        <div className={`${glass} p-5`}>
          <h2 className="text-xl font-black text-slate-800">This Week's Details</h2>
          <p className="text-slate-400 text-sm">Week of {getCurrentWeekStart()}</p>
        </div>

        <div className={`${glass} p-6`}>
          <h3 className="font-black text-slate-800 mb-4 text-sm uppercase tracking-wide">Family This Week</h3>
          <div className="space-y-5">
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-2">Eating Out</label>
              <div className="flex gap-2 flex-wrap">
                {[['none','None'],['1_to_2_times','1–2 times'],['frequently','Frequently']].map(([v,l]) => (
                  <button key={v} onClick={() => setForm(f=>({...f,eatingOut:v}))}
                    className={`${chipBase} ${form.eatingOut===v ? chipOn : chipOff}`}>{l}</button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-2">Weekday Cooking Time</label>
              <div className="flex gap-2 flex-wrap">
                {[['under_20_mins','Under 20 min'],['20_40_mins','20–40 min'],['no_limit','No Limit']].map(([v,l]) => (
                  <button key={v} onClick={() => setForm(f=>({...f,weekdayCookingTime:v}))}
                    className={`${chipBase} ${form.weekdayCookingTime===v ? chipOn : chipOff}`}>{l}</button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-2">Weekend Cooking</label>
              <div className="flex gap-2 flex-wrap">
                {[['quick','Quick'],['elaborate','Elaborate'],['no_preference','No Preference']].map(([v,l]) => (
                  <button key={v} onClick={() => setForm(f=>({...f,weekendCookingTime:v}))}
                    className={`${chipBase} ${form.weekendCookingTime===v ? chipOn : chipOff}`}>{l}</button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-2">Special Request (optional)</label>
              <textarea value={form.specialRequest}
                onChange={e => setForm(f=>({...f,specialRequest:e.target.value}))}
                placeholder='e.g. "More protein for Papa", "No rice this week", "Use up the spinach in fridge"'
                rows={2} className={inputCls + ' resize-none'}/>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-2">
                Weekly Budget Override (optional — default: {fmt((budget?.daily_perishable_limit||0)*7)})
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">₹</span>
                <input type="number" value={form.weeklyBudgetOverride}
                  onChange={e => setForm(f=>({...f,weeklyBudgetOverride:e.target.value}))}
                  placeholder="Leave blank to use calculated amount"
                  className={inputCls + ' pl-8'}/>
              </div>
            </div>
          </div>
        </div>

        {members.map((member, idx) => {
          const mCtx   = form.memberContexts[idx] || {}
          const isOpen = expandedMember === idx
          const showWeight = mCtx.current_goal_override === 'weight_loss' || mCtx.current_goal_override === 'weight_gain'
          const isOccNV    = member.dietary_type === 'occasional_non_veg' || member.dietary_type === 'occasional_nonveg'

          return (
            <div key={member.id} className={`${glass} overflow-hidden`}>
              <button className="w-full p-5 flex items-center justify-between"
                onClick={() => setExpandedMember(isOpen ? null : idx)}>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#00C58A]/15 flex items-center justify-center text-lg">
                    {member.gender==='female'?'👩':member.gender==='male'?'👨':'🧑'}
                  </div>
                  <div className="text-left">
                    <p className="font-black text-slate-800 text-sm">{member.name}</p>
                    <p className="text-xs text-slate-400">{member.age}y · {(member.dietary_type||'mixed').replace(/_/g,' ')}</p>
                  </div>
                </div>
                {isOpen ? <ChevronUp size={18} className="text-slate-400"/> : <ChevronDown size={18} className="text-slate-400"/>}
              </button>

              {isOpen && (
                <div className="px-5 pb-5 space-y-4 border-t border-white/30 pt-4">
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-2">Goal This Week</label>
                    <div className="flex gap-2 flex-wrap">
                      {GOAL_OPTIONS.map(({v,l}) => (
                        <button key={v} onClick={() => updateMemberCtx(idx,'current_goal_override',v)}
                          className={`${chipBase} text-xs ${mCtx.current_goal_override===v?chipOn:chipOff}`}>{l}</button>
                      ))}
                    </div>
                  </div>
                  {showWeight && (
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-2">Current Weight (kg) — any update?</label>
                      <input type="number" value={mCtx.current_weight_kg||''}
                        onChange={e => updateMemberCtx(idx,'current_weight_kg',e.target.value)}
                        placeholder={`Last recorded: ${member.weight_kg||'?'} kg`} className={inputCls}/>
                    </div>
                  )}
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-2">How feeling this week? (optional)</label>
                    <input type="text" value={mCtx.feeling_this_week||''}
                      onChange={e => updateMemberCtx(idx,'feeling_this_week',e.target.value)}
                      placeholder="e.g. low energy, bloated, recovering from cold" className={inputCls}/>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-1">Active Medications &amp; Timing</label>
                    <p className="text-[10px] text-slate-400 mb-2">e.g. "Metformin with breakfast, Iron pill at night"</p>
                    <input type="text" value={mCtx.active_medications||''}
                      onChange={e => updateMemberCtx(idx,'active_medications',e.target.value)}
                      placeholder="Type medication name and when taken" className={inputCls}/>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-2">Fasting Days This Week</label>
                    <div className="flex gap-2 flex-wrap">
                      {WEEK_DAYS.map((day,di) => {
                        const on = (mCtx.fasting_days_this_week||[]).includes(day)
                        return (
                          <button key={day} onClick={() => {
                            const curr = mCtx.fasting_days_this_week||[]
                            updateMemberCtx(idx,'fasting_days_this_week', on?curr.filter(d=>d!==day):[...curr,day])
                          }} className={`${chipBase} text-xs ${on?'bg-amber-500 text-white border-amber-500':chipOff}`}>
                            {DAY_SHORT[di]}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-semibold text-slate-700">Ekadashi this week?</label>
                    <button onClick={() => updateMemberCtx(idx,'ekadashi_this_week',!mCtx.ekadashi_this_week)}
                      className={`w-12 h-6 rounded-full transition-colors relative ${mCtx.ekadashi_this_week?'bg-[#00C58A]':'bg-slate-200'}`}>
                      <span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${mCtx.ekadashi_this_week?'translate-x-7':'translate-x-1'}`}/>
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-semibold text-slate-700">Festival fast this week?</label>
                    <button onClick={() => updateMemberCtx(idx,'festival_fast_this_week',!mCtx.festival_fast_this_week)}
                      className={`w-12 h-6 rounded-full transition-colors relative ${mCtx.festival_fast_this_week?'bg-[#00C58A]':'bg-slate-200'}`}>
                      <span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${mCtx.festival_fast_this_week?'translate-x-7':'translate-x-1'}`}/>
                    </button>
                  </div>
                  {isOccNV && (
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-2">Non-Veg Days This Week</label>
                      <div className="flex gap-2 flex-wrap">
                        {WEEK_DAYS.map((day,di) => {
                          const on = (mCtx.non_veg_days_this_week||[]).includes(day)
                          return (
                            <button key={day} onClick={() => {
                              const curr = mCtx.non_veg_days_this_week||[]
                              updateMemberCtx(idx,'non_veg_days_this_week', on?curr.filter(d=>d!==day):[...curr,day])
                            }} className={`${chipBase} text-xs ${on?'bg-orange-500 text-white border-orange-500':chipOff}`}>
                              {DAY_SHORT[di]}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-semibold text-slate-700">Tiffin/Lunchbox this week?</label>
                    <button onClick={() => updateMemberCtx(idx,'tiffin_this_week',!mCtx.tiffin_this_week)}
                      className={`w-12 h-6 rounded-full transition-colors relative ${mCtx.tiffin_this_week?'bg-[#00C58A]':'bg-slate-200'}`}>
                      <span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${mCtx.tiffin_this_week?'translate-x-7':'translate-x-1'}`}/>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        })}

        {error && <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-red-700 text-sm font-medium">{error}</div>}
        <button onClick={saveContextAndGenerate} className={btnGreen + ' w-full text-base py-4'}>
          <ChefHat size={20}/> Save &amp; Generate My 7-Day Plan
        </button>
      </div>
    </div>
  )

  if (state === 'generating') return (
    <div className="min-h-screen flex items-center justify-center p-6"><Bg/>
      <div className={`${glass} p-8 max-w-md w-full`}>
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#00C58A] to-[#00A572] flex items-center justify-center">
            <ChefHat size={24} className="text-white"/>
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-800">Generating Your Plan</h2>
            <p className="text-xs text-slate-400">Clinical AI · saves automatically · 30–90 seconds</p>
          </div>
        </div>
        <div className="h-2 bg-slate-100 rounded-full mb-4 overflow-hidden">
          <div className="h-full bg-gradient-to-r from-[#00C58A] to-cyan-400 rounded-full transition-all duration-1000"
            style={{ width: `${genStatus.progress}%` }}/>
        </div>
        <p className="text-sm text-slate-600 font-semibold mb-6 min-h-[20px]">{genStatus.message}</p>
        <div className="space-y-2.5">
          {[
            [15,'ICMR-NIN calorie targets per member'],
            [25,'6-level conflict detection engine'],
            [35,'Medication absorption windows'],
            [45,'One Base, Many Plates modifiers'],
            [60,'AI — Building 21 personalized meals'],
            [80,'JSON structure validation'],
            [86,'Family Harmony Score calculation'],
            [92,'Smart grocery list generation'],
            [97,'Saving to your account'],
          ].map(([threshold, label]) => {
            const done = genStatus.progress >= threshold
            return (
              <div key={label} className={`flex items-center gap-3 text-sm transition-all ${done?'text-slate-700':'text-slate-300'}`}>
                {done
                  ? <CheckCircle2 size={16} className="text-[#00C58A] shrink-0"/>
                  : <div className="w-4 h-4 rounded-full border-2 border-slate-200 shrink-0"/>}
                <span dangerouslySetInnerHTML={{__html: label}}/>
              </div>
            )
          })}
        </div>
        {error && (
          <div className="mt-5 bg-red-50 rounded-2xl p-4 text-red-700 text-sm font-medium">
            {error}
            <button onClick={() => setState('context_review')} className="block mt-2 text-red-600 underline text-xs">Go back</button>
          </div>
        )}
      </div>
    </div>
  )

  if (state === 'view_plan' && mealPlan) {
    const days      = mealPlan.days || []
    const harmony   = mealPlan.harmony_score_breakdown || {}
    const conflicts = mealPlan.conflicts_resolved || []
    const dayData   = days[activeDay]
    const mealTypes = ['breakfast','lunch','dinner']

    return (
      <div className="min-h-screen pb-24"><Bg/>
        <div className="max-w-2xl mx-auto px-4 pt-6 space-y-4">

          <div className={`${glass} p-5 flex items-center justify-between`}>
            <div>
              <h1 className="text-xl font-black text-slate-800">This Week's Plan</h1>
              <p className="text-xs text-slate-400">Week of {mealPlan.week_start}</p>
            </div>
            <button onClick={() => setState('context_review')}
              className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#00C58A] transition font-bold">
              <RefreshCw size={13}/> Regenerate
            </button>
          </div>

          {saveError && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex gap-3">
              <AlertTriangle size={18} className="text-amber-500 shrink-0 mt-0.5"/>
              <p className="text-amber-700 text-xs font-medium leading-relaxed">{saveError}</p>
            </div>
          )}

          <div className={`${glassDark} p-5`}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Shield size={18} className="text-[#00C58A]"/>
                <span className="text-white font-black text-sm">Family Harmony Score</span>
              </div>
              <span className={`text-xs px-3 py-1 rounded-full font-bold ${
                harmony.tier==='Excellent'?'bg-green-500/20 text-green-400':
                harmony.tier==='Good'?'bg-blue-500/20 text-blue-400':'bg-amber-500/20 text-amber-400'
              }`}>{harmony.tier||'N/A'}</span>
            </div>
            <div className="flex items-center gap-5 mb-4">
              <div className="relative w-16 h-16 shrink-0">
                <svg viewBox="0 0 36 36" className="w-16 h-16 -rotate-90">
                  <circle cx="18" cy="18" r="14" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="3"/>
                  <circle cx="18" cy="18" r="14" fill="none" stroke="#00C58A" strokeWidth="3"
                    strokeDasharray={`${(harmony.score||80)*0.88} 88`} strokeLinecap="round"/>
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-white font-black text-sm">
                  {harmony.score||80}
                </span>
              </div>
              <div className="flex-1">
                <p className="text-white font-black text-sm mb-1">{harmony.tier || 'Good'}</p>
                <p className="text-slate-400 text-xs leading-relaxed">
                  {harmony.summary || `${harmony.score || 80}/100 based on family constraint resolution`}
                </p>
              </div>
            </div>

            {((harmony.deductions||[]).length > 0 || (harmony.additions||[]).length > 0) && (
              <div className="space-y-1.5 border-t border-white/10 pt-3">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2">Score Breakdown</p>
                {(harmony.deductions||[]).map((d,i)=>(
                  <div key={`d${i}`} className="flex items-start gap-2">
                    <span className="text-red-400 font-black text-xs shrink-0 w-8">−{d.points}</span>
                    <p className="text-xs text-slate-300 leading-snug">{d.reason}</p>
                  </div>
                ))}
                {(harmony.additions||[]).map((a,i)=>(
                  <div key={`a${i}`} className="flex items-start gap-2">
                    <span className="text-green-400 font-black text-xs shrink-0 w-8">+{a.points}</span>
                    <p className="text-xs text-slate-300 leading-snug">{a.reason}</p>
                  </div>
                ))}
                <div className="flex items-center justify-between pt-2 border-t border-white/10 mt-2">
                  <p className="text-[10px] text-slate-500">Final score</p>
                  <p className="text-white font-black text-sm">{harmony.score || 80}/100</p>
                </div>
              </div>
            )}
          </div>

          {(Array.isArray(conflicts)?conflicts:conflicts.resolved||[]).length > 0 && (
            <div className={`${glass} p-4`}>
              <p className="text-xs font-black text-[#00C58A] uppercase tracking-wide mb-3">Conflicts Resolved Automatically</p>
              {(Array.isArray(conflicts)?conflicts:conflicts.resolved||[]).map((c,i)=>(
                <div key={i} className="flex items-start gap-2 text-sm text-slate-600 mb-1.5">
                  <CheckCircle2 size={14} className="text-[#00C58A] mt-0.5 shrink-0"/>{typeof c === 'string' ? c : (c.detail || c.message || JSON.stringify(c))}
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-2 overflow-x-auto pb-1">
            {(days.length?days:WEEK_DAYS.map(d=>({dayName:d}))).map((day,i)=>(
              <button key={i} onClick={() => setActiveDay(i)}
                className={`shrink-0 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                  activeDay===i?'bg-[#00C58A] text-white shadow-lg':'bg-white/60 text-slate-600 border border-white/50'
                }`}>
                {(day.dayName||WEEK_DAYS[i]).slice(0,3)}
              </button>
            ))}
          </div>

          {dayData ? mealTypes.map(mealType => {
            const meal = dayData.meals?.[mealType]
            if (!meal?.recipeName) return null
            return (
              <div key={mealType}
                className={`${glass} p-5 w-full text-left hover:scale-[1.01] active:scale-[0.99] transition-all duration-200 cursor-pointer`}
                onClick={() => navigate('/recipe', {
                  state: {
                    mealName: meal.recipeName,
                    memberPlates: meal.memberPlates || {},
                    dayName: dayData.dayName || '',
                    mealType,
                  }
                })}>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <span className="text-[10px] font-black text-[#00C58A] uppercase tracking-widest">{mealType}</span>
                    <h3 className="text-base font-black text-slate-800 leading-tight">{meal.recipeName}</h3>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-400 shrink-0">
                    {meal.prepTimeMin && <span className="flex items-center gap-1"><Clock size={11}/>{meal.prepTimeMin}m</span>}
                    {meal.estimatedCost > 0 && <span>₹{meal.estimatedCost}</span>}
                    <span className="text-[#00C58A] font-bold text-[10px]">Tap for recipe →</span>
                  </div>
                </div>
                {meal.memberPlates && Object.entries(meal.memberPlates).map(([name, plate])=>(
                  <div key={name} className="mt-2 pl-4 border-l-2 border-[#00C58A]/30">
                    <p className="text-xs font-black text-slate-700">
                      {name} <span className="font-normal text-slate-400">{plate.portionNote}</span>
                    </p>
                    {(plate.modifications||[]).length>0 && (
                      <p className="text-xs text-amber-600 mt-0.5">⚠ {plate.modifications.join(' · ')}</p>
                    )}
                    {(plate.additives||[]).length>0 && (
                      <p className="text-xs text-green-600 mt-0.5">+ {plate.additives.join(' · ')}</p>
                    )}
                    {plate.clinicalWarning && (
                      <p className="text-xs text-red-500 mt-0.5 font-semibold">🩺 {plate.clinicalWarning}</p>
                    )}
                  </div>
                ))}
                {(dayData.fastingMembers||[]).length > 0 && (
                  <p className="mt-2 text-xs text-amber-600 bg-amber-50 rounded-xl px-3 py-2">
                    🌙 {dayData.fastingMembers.join(', ')} fasting — {dayData.fastingMealSuggestion}
                  </p>
                )}
                <StarRating
                  rating={feedback[`${activeDay}_${mealType}`]?.rating || 0}
                  tags={feedback[`${activeDay}_${mealType}`]?.feedback_tags || []}
                  feedbackTags={FEEDBACK_TAGS}
                  onRate={star => {
                    const currentTags = feedback[`${activeDay}_${mealType}`]?.feedback_tags || []
                    submitStarRating(activeDay, mealType, star, meal.recipeName, dayData?.dayName, currentTags)
                  }}
                  onTagToggle={tagId => {
                    const key = `${activeDay}_${mealType}`
                    const currentTags = feedback[key]?.feedback_tags || []
                    const next = currentTags.includes(tagId) ? currentTags.filter(t => t !== tagId) : [...currentTags, tagId]
                    const currentRating = feedback[key]?.rating || 3
                    submitStarRating(activeDay, mealType, currentRating, meal.recipeName, dayData?.dayName, next)
                  }}
                />
              </div>
            )
          }) : (
            <div className={`${glass} p-8 text-center text-slate-400`}>
              <p className="font-semibold">No meals for this day.</p>
            </div>
          )}

          {groceryLists.length > 0 && (
            <div className={`${glass} p-5`}>
              <div className="flex items-center gap-2 mb-3">
                <ShoppingCart size={16} className="text-[#00C58A]"/>
                <span className="font-black text-slate-800 text-sm">Grocery Lists Generated</span>
              </div>
              <div className="flex gap-2 flex-wrap mb-4">
                {groceryLists.map(list=>(
                  <div key={list.id} className="bg-white/50 rounded-xl px-3 py-2 text-xs border border-white/60">
                    <span className="font-black capitalize text-slate-700">{list.list_type}</span>
                    <span className="text-slate-400 ml-2">{fmt(list.total_cost)}</span>
                  </div>
                ))}
              </div>
              <button onClick={() => navigate('/grocery')} className={btnGreen + ' w-full'}>
                View Full Grocery List <ArrowRight size={15}/>
              </button>
            </div>
          )}
        </div>

      </div>
    )
  }

  return null
}
