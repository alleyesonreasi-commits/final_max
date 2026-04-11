import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import {
  Home, UtensilsCrossed, MessageCircle, ShoppingCart, User,
  Sparkles, ChevronRight, TrendingUp, AlertCircle, Leaf,
  Activity, Heart, Flame, Target, Calendar,
  Stethoscope, BarChart2, RefreshCw, Baby, GraduationCap,
  Users, Shield, Zap, Clock, BookOpen, Camera, Package, Scan,
  Share2, Loader2
} from 'lucide-react'

const glass = 'bg-white/60 backdrop-blur-xl border border-white/70'
const glassDeep = 'bg-white/80 backdrop-blur-2xl border border-white/80'
const glassDark = 'bg-slate-900/80 backdrop-blur-xl border border-white/10'
const shadow = 'shadow-[0_8px_32px_rgba(0,0,0,0.08)]'
const shadowHover = 'hover:shadow-[0_16px_48px_rgba(0,0,0,0.13)]'
const pill = 'rounded-[20px]'
const card = `${glass} ${shadow} ${pill} transition-all duration-300`

const LABEL_MAP = {
  weight_loss:'Weight Loss', weight_gain:'Weight Gain', maintain:'Maintain Weight',
  build_muscle:'Build Muscle', manage_condition:'Manage Condition', no_goal:'No Goal',
  early_childhood_nutrition:'Early Childhood', healthy_growth:'Healthy Growth',
  senior_nutrition:'Senior Nutrition', strictly_vegetarian:'Strictly Veg',
  strictly_veg:'Strictly Veg', jain_vegetarian:'Jain Veg', jain_veg:'Jain Veg',
  eggetarian:'Eggetarian', non_vegetarian:'Non-Veg', non_veg:'Non-Veg',
  occasional_non_veg:'Occ. Non-Veg', occasional_nonveg:'Occ. Non-Veg',
  sedentary:'Sedentary', lightly_active:'Lightly Active',
  moderately_active:'Moderately Active', very_active:'Very Active',
  diabetes:'Diabetes', hypertension:'Hypertension', anaemia:'Anaemia',
  obesity:'Obesity', high_cholesterol:'High Cholesterol',
  hypothyroid:'Hypothyroid', pcos:'PCOS', kidney_issues:'Kidney Issues',
}
const toLabel = k => LABEL_MAP[k] || (k ? k.replace(/_/g,' ') : '')

function todayStr() {
  return new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'})
}
function greet() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}
const memberIcon = m => {
  const age = parseInt(m.age)||0
  if (age < 5)  return Baby
  if (age < 18) return GraduationCap
  if (age >= 60) return Heart
  return User
}
const DIET_COLOR = {
  strictly_vegetarian: 'text-emerald-600 bg-emerald-50/80',
  strictly_veg:        'text-emerald-600 bg-emerald-50/80',
  jain_vegetarian:     'text-stone-600 bg-stone-50/80',
  jain_veg:            'text-stone-600 bg-stone-50/80',
  eggetarian:          'text-amber-600 bg-amber-50/80',
  non_vegetarian:      'text-rose-600 bg-rose-50/80',
  non_veg:             'text-rose-600 bg-rose-50/80',
  occasional_non_veg:  'text-orange-600 bg-orange-50/80',
  occasional_nonveg:   'text-orange-600 bg-orange-50/80',
}
const COND_STYLE = {
  diabetes:        'bg-red-50/80 text-red-600 border-red-100',
  hypertension:    'bg-orange-50/80 text-orange-600 border-orange-100',
  anaemia:         'bg-yellow-50/80 text-yellow-700 border-yellow-100',
  obesity:         'bg-purple-50/80 text-purple-600 border-purple-100',
  high_cholesterol:'bg-amber-50/80 text-amber-700 border-amber-100',
  hypothyroid:     'bg-blue-50/80 text-blue-600 border-blue-100',
  pcos:            'bg-pink-50/80 text-pink-600 border-pink-100',
  kidney_issues:   'bg-indigo-50/80 text-indigo-600 border-indigo-100',
}
const condStyle = c => COND_STYLE[c] || 'bg-slate-50/80 text-slate-500 border-slate-100'

function Sk({ w = 'w-full', h = 'h-8', r = 'rounded-[16px]' }) {
  return (
    <div className={`${w} ${h} ${r} overflow-hidden relative bg-white/40`}>
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite]
        bg-gradient-to-r from-transparent via-white/60 to-transparent" />
    </div>
  )
}

function HarmonyRing({ score, hasPlan }) {
  const [displayed, setDisplayed] = useState(0)
  const R    = 54
  const circ = 2 * Math.PI * R
  const safe = Math.min(Math.max(score, 0), 100)
  const fill = hasPlan ? (safe / 100) * circ : 0

  useEffect(() => {
    if (!hasPlan) return
    let raf
    const start = performance.now()
    const dur   = 1400
    const tick  = now => {
      const t = Math.min((now - start) / dur, 1)
      const ease = 1 - Math.pow(1 - t, 3)
      setDisplayed(Math.round(safe * ease))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [hasPlan, safe])

  const color = safe >= 80 ? '#00C58A' : safe >= 60 ? '#F59E0B' : '#EF4444'

  return (
    <div className="relative w-36 h-36 flex items-center justify-center flex-shrink-0">
      <svg width="144" height="144" viewBox="0 0 144 144" className="absolute inset-0">
        <defs>
          <filter id="ringGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="blur"/>
            <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
          <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={color}/>
            <stop offset="100%" stopColor={color} stopOpacity="0.7"/>
          </linearGradient>
        </defs>
        <circle cx="72" cy="72" r="67" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="1"/>
        <circle cx="72" cy="72" r={R} fill="none" stroke="rgba(0,0,0,0.06)" strokeWidth="10"/>
        {hasPlan && (
          <circle
            cx="72" cy="72" r={R} fill="none"
            stroke="url(#ringGrad)" strokeWidth="10"
            strokeDasharray={`${fill} ${circ}`}
            strokeLinecap="round"
            transform="rotate(-90 72 72)"
            filter="url(#ringGlow)"
            style={{transition:'stroke-dasharray 1.4s cubic-bezier(0.34,1.56,0.64,1)'}}
          />
        )}
      </svg>
      <div className="relative flex flex-col items-center justify-center">
        {hasPlan ? (
          <>
            <span className="font-black text-3xl leading-none tracking-tight"
              style={{color}}>
              {displayed}
            </span>
            <span className="text-[10px] font-semibold text-slate-400 tracking-widest uppercase mt-0.5">
              /100
            </span>
          </>
        ) : (
          <>
            <Shield size={22} className="text-slate-300 mb-1"/>
            <span className="text-[9px] font-bold text-slate-400 tracking-wider uppercase text-center leading-tight">
              Not Yet
            </span>
          </>
        )}
      </div>
    </div>
  )
}

function MemberCard({ m }) {
  const Icon  = memberIcon(m)
  const conds = (Array.isArray(m.health_conditions)
    ? m.health_conditions
    : []).filter(c => c && c !== 'none')
  const shown = conds.slice(0, 2)
  const extra = conds.length - 2

  return (
    <div className={`flex-shrink-0 w-48 md:w-auto ${card} p-4 flex flex-col gap-3
      hover:scale-[1.02] cursor-default snap-start md:snap-align-none`}>
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#00C58A]/20 to-teal-100
          flex items-center justify-center flex-shrink-0 border border-[#00C58A]/20">
          <Icon size={20} className="text-[#00C58A]" strokeWidth={1.8}/>
        </div>
        <div className="min-w-0">
          <p className="font-bold text-slate-800 text-sm truncate tracking-tight">
            {m.name || 'Member'}
          </p>
          <p className="text-[11px] text-slate-400 font-medium">
            {m.age}y · {m.gender
              ? m.gender.charAt(0).toUpperCase() + m.gender.slice(1)
              : '—'}
          </p>
        </div>
      </div>

      {m.dietary_type && (
        <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl self-start
          ${DIET_COLOR[m.dietary_type] || 'bg-slate-50/80 text-slate-500'}`}>
          <Leaf size={11} strokeWidth={2}/>
          <span className="text-[11px] font-semibold">{toLabel(m.dietary_type)}</span>
        </div>
      )}

      {m.primary_goal && (
        <div className="flex items-center gap-1.5">
          <Target size={12} className="text-slate-400 flex-shrink-0" strokeWidth={2}/>
          <span className="text-[11px] text-slate-500 font-medium leading-tight">
            {toLabel(m.primary_goal)}
          </span>
        </div>
      )}

      {m.daily_calorie_target && (
        <div className="flex items-center gap-1.5 bg-[#00C58A]/10 rounded-xl px-2.5 py-1.5">
          <Flame size={12} className="text-[#00C58A] flex-shrink-0" strokeWidth={2}/>
          <span className="text-[11px] font-bold text-[#00956A]">
            {Math.round(m.daily_calorie_target).toLocaleString('en-IN')} kcal
          </span>
        </div>
      )}

      {conds.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {shown.map(c => (
            <span key={c}
              className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${condStyle(c)}`}>
              {toLabel(c)}
            </span>
          ))}
          {extra > 0 && (
            <span className="text-[10px] px-2 py-0.5 rounded-full border
              bg-slate-50/80 text-slate-400 border-slate-100 font-semibold">
              +{extra}
            </span>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-1.5">
          <Shield size={11} className="text-[#00C58A]" strokeWidth={2}/>
          <span className="text-[11px] text-[#00956A] font-semibold">All clear</span>
        </div>
      )}
    </div>
  )
}

function ActionCard({ Icon, label, sub, gradient, onClick, disabled, badge }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`relative overflow-hidden ${pill} p-4 text-left w-full
        transition-all duration-300
        ${disabled
          ? 'opacity-40 cursor-not-allowed'
          : `hover:scale-[1.04] hover:shadow-[0_20px_50px_rgba(0,0,0,0.18)]
             active:scale-[0.97] cursor-pointer ${shadowHover}`}
        shadow-[0_8px_24px_rgba(0,0,0,0.12)] ${gradient}`}>
      {badge && (
        <span className="absolute top-3 right-3 bg-white/25 backdrop-blur-sm
          text-white text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
          {badge}
        </span>
      )}
      <div className="w-9 h-9 rounded-2xl bg-white/20 flex items-center justify-center mb-3
        backdrop-blur-sm border border-white/20">
        <Icon size={18} className="text-white" strokeWidth={1.8}/>
      </div>
      <p className="font-bold text-white text-sm leading-tight tracking-tight">{label}</p>
      {sub && <p className="text-[11px] text-white/70 mt-0.5 leading-tight">{sub}</p>}
    </button>
  )
}

const NAV = [
  { Icon: Home,          label: 'Home',    path: '/' },
  { Icon: UtensilsCrossed, label: 'Meals', path: '/meal-plan' },
  { Icon: MessageCircle, label: 'Chat',    path: '/chat' },
  { Icon: ShoppingCart,  label: 'Grocery', path: '/grocery' },
  { Icon: User,          label: 'Profile', path: '/profile' },
]

function FloatingNav() {
  const navigate  = useNavigate()
  const location  = useLocation()

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-auto
      lg:left-0 lg:top-0 lg:bottom-0 lg:translate-x-0 lg:w-20 xl:w-56 lg:flex lg:items-stretch">
      <div className={`${glassDark} rounded-[28px] px-2 py-2
        shadow-[0_24px_64px_rgba(0,0,0,0.25),0_0_0_1px_rgba(255,255,255,0.05)]
        flex items-center gap-1
        lg:flex-col lg:rounded-none lg:rounded-r-3xl lg:px-3 lg:py-6 lg:gap-2 lg:w-full lg:justify-start`}>
        <div className="hidden lg:flex items-center justify-center xl:justify-start gap-2 px-2 mb-6">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center text-sm
            text-white font-black" style={{background:'linear-gradient(135deg, #00C58A, #00956A)'}}>
            N
          </div>
          <span className="hidden xl:block text-white/90 font-bold text-sm tracking-tight">NutriNext</span>
        </div>
        {NAV.map(({ Icon, label, path }) => {
          const active = location.pathname === path
          return (
            <button key={path} onClick={() => navigate(path)}
              className={`flex flex-col items-center px-3.5 py-2 rounded-[22px] gap-1
                transition-all duration-200
                lg:flex-row lg:w-full lg:px-3 lg:py-3 lg:gap-3 lg:rounded-xl
                xl:justify-start
                ${active
                  ? 'bg-[#00C58A]/90 text-white shadow-[0_4px_16px_rgba(0,197,138,0.4)]'
                  : 'text-slate-400 hover:text-white hover:bg-white/10'}`}>
              <Icon size={18} strokeWidth={active ? 2.2 : 1.8}
                className={`${active ? 'text-white' : ''} lg:flex-shrink-0`}/>
              <span className={`text-[9px] font-bold tracking-wider uppercase leading-none
                lg:text-xs lg:tracking-wide lg:normal-case
                ${active ? 'text-white' : 'text-slate-500'}
                hidden xl:block lg:hidden`}>
                {label}
              </span>
              <span className={`text-[9px] font-bold tracking-wider uppercase leading-none
                ${active ? 'text-white' : 'text-slate-500'}
                lg:hidden`}>
                {label}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function StatPill({ Icon, label, value, color = 'text-slate-700' }) {
  return (
    <div className={`${glass} ${shadow} rounded-2xl px-4 py-3 flex items-center gap-3`}>
      <div className="w-9 h-9 rounded-xl bg-white/70 flex items-center justify-center flex-shrink-0
        border border-white/80">
        <Icon size={16} className={color} strokeWidth={1.8}/>
      </div>
      <div>
        <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">{label}</p>
        <p className={`text-sm font-bold leading-tight ${color}`}>{value}</p>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [loading,    setLoading]    = useState(true)
  const [family,     setFamily]     = useState(null)
  const [members,    setMembers]    = useState([])
  const [latestPlan, setLatestPlan] = useState(null)
  const [error,      setError]      = useState('')
  const [fastingToday, setFastingToday] = useState(null)
  const [weeklyReport, setWeeklyReport] = useState(null)
  const [reportLoading, setReportLoading] = useState(false)

  useEffect(() => { if (user) loadData() }, [user])

  const loadData = async () => {
    setLoading(true); setError('')
    try {
      const { data: fams, error: e1 } = await supabase
        .from('families').select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }).limit(1)
      if (e1) throw e1
      if (!fams || fams.length === 0) {
        if (!user?.user_metadata?.profile_complete) { navigate('/family-setup', { replace: true }) }
        else { setError('Family profile not found.') }
        setLoading(false); return
      }
      const fam = fams[0]
      setFamily(fam)

      const { data: mems, error: e2 } = await supabase
        .from('family_members').select('*')
        .eq('family_id', fam.id).order('age', { ascending: false })
      if (e2) throw e2
      setMembers(mems || [])

      try {
        const { data: plans } = await supabase
          .from('meal_plans')
          .select('id,harmony_score,harmony_score_breakdown,generation_status,created_at')
          .eq('family_id', fam.id)
          .order('created_at', { ascending: false }).limit(1)
        if (plans && plans.length > 0) setLatestPlan(plans[0])
      } catch (_) {}

      try {
        const fRes = await fetch(`/api/analytics/fasting-today?region=${encodeURIComponent(fam.state_region || '')}`)
        if (fRes.ok) {
          const fData = await fRes.json()
          if (fData.fasting) setFastingToday(fData.fasting)
        }
      } catch (_) {}

    } catch (err) {
      setError(err.message || 'Failed to load data.')
    } finally {
      setLoading(false)
    }
  }

  const hasPlan      = !!latestPlan
  const harmonyScore = latestPlan?.harmony_score ?? 0
  const userName     = user?.user_metadata?.name || user?.email?.split('@')[0] || 'Friend'
  const familyLabel  = family?.name || (family?.state_region ? `${family.state_region} Family` : 'My Family')

  async function generateWeeklyReport() {
    if (!family || reportLoading) return
    setReportLoading(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/analytics/weekly-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ familyId: family.id }),
      })
      if (!res.ok) throw new Error((await res.json()).error || 'Failed')
      setWeeklyReport(await res.json())
    } catch (err) {
      console.error('[WeeklyReport]', err.message)
    } finally {
      setReportLoading(false)
    }
  }

  function shareOnWhatsApp() {
    if (!weeklyReport) return
    const text = [
      `*NutriNext Weekly Report Card*`,
      `Grade: ${weeklyReport.grade}`,
      `${weeklyReport.gradeNote}`,
      ``,
      `Wins:`,
      ...(weeklyReport.wins || []).map(w => `  ${w}`),
      ``,
      `To Improve:`,
      ...(weeklyReport.improvements || []).map(i => `  ${i}`),
      weeklyReport.conditionNote ? `\n${weeklyReport.conditionNote}` : '',
      weeklyReport.motivationalNote ? `\n${weeklyReport.motivationalNote}` : '',
      ``,
      `Harmony Score: ${weeklyReport.stats?.harmonyScore || 0}/100`,
      `Adherence: ${weeklyReport.stats?.adherencePercent || 0}%`,
      ``,
      `Powered by NutriNext / ParivarSehat AI`,
    ].filter(Boolean).join('\n')

    const url = `https://wa.me/?text=${encodeURIComponent(text)}`
    window.open(url, '_blank')
  }

  if (loading) return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-emerald-50 to-teal-50 p-4 pb-36 lg:pl-24 xl:pl-60">
      <style>{`@keyframes shimmer{0%{transform:translateX(-100%)}100%{transform:translateX(100%)}}`}</style>
      <div className="max-w-lg md:max-w-2xl lg:max-w-4xl mx-auto pt-20 space-y-4">
        <Sk h="h-7" w="w-52" r="rounded-2xl"/>
        <Sk h="h-4" w="w-36" r="rounded-xl"/>
        <Sk h="h-52"/>
        <Sk h="h-48"/>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Sk h="h-32"/><Sk h="h-32"/><Sk h="h-32"/><Sk h="h-32"/>
        </div>
      </div>
    </div>
  )

  if (error) return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-emerald-50 to-teal-50
      flex items-center justify-center p-4">
      <div className={`${glassDeep} ${shadow} rounded-3xl p-8 text-center max-w-sm w-full`}>
        <AlertCircle size={40} className="text-red-400 mx-auto mb-3" strokeWidth={1.5}/>
        <p className="text-slate-700 font-semibold text-sm">{error}</p>
        <button onClick={loadData}
          className="mt-5 flex items-center gap-2 bg-[#00C58A] text-white px-6 py-2.5
            rounded-2xl text-sm font-bold hover:bg-[#00956A] transition-colors mx-auto">
          <RefreshCw size={14}/> Try Again
        </button>
      </div>
    </div>
  )

  return (
    <>
      <style>{`
        @keyframes shimmer { 0%{transform:translateX(-100%)} 100%{transform:translateX(100%)} }
        @keyframes fadeUp  { from{opacity:0;transform:translateY(18px)} to{opacity:1;transform:translateY(0)} }
        .fade-up { animation: fadeUp 0.5s cubic-bezier(0.22,1,0.36,1) both }
        .fade-up-1 { animation-delay: 0.05s }
        .fade-up-2 { animation-delay: 0.12s }
        .fade-up-3 { animation-delay: 0.19s }
        .fade-up-4 { animation-delay: 0.26s }
        .fade-up-5 { animation-delay: 0.33s }
        .fade-up-6 { animation-delay: 0.40s }
        ::-webkit-scrollbar { display: none }
      `}</style>

      <div className="fixed inset-0 -z-10 overflow-hidden"
        style={{background:'linear-gradient(135deg, #f0fdf9 0%, #ecfdf5 30%, #f0fdfa 60%, #e0f2fe 100%)'}}>
        <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full opacity-40"
          style={{background:'radial-gradient(circle, #6ee7b7, transparent 70%)', filter:'blur(60px)'}}/>
        <div className="absolute top-1/3 -right-24 w-80 h-80 rounded-full opacity-30"
          style={{background:'radial-gradient(circle, #a5f3fc, transparent 70%)', filter:'blur(50px)'}}/>
        <div className="absolute -bottom-16 left-1/4 w-72 h-72 rounded-full opacity-25"
          style={{background:'radial-gradient(circle, #bbf7d0, transparent 70%)', filter:'blur(55px)'}}/>
      </div>

      <header className={`sticky top-0 z-20 ${glass}
        shadow-[0_1px_0_rgba(255,255,255,0.8),0_4px_16px_rgba(0,0,0,0.06)]
        lg:pl-20 xl:pl-56`}>
        <div className="max-w-lg md:max-w-2xl lg:max-w-4xl xl:max-w-5xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <div>
            <p className="text-[10px] text-[#00956A] font-black uppercase tracking-[0.2em]">
              NutriNext
            </p>
            <p className="text-sm font-bold text-slate-800 leading-tight tracking-tight">
              {familyLabel}
            </p>
          </div>
          <button onClick={() => navigate('/profile')}
            className="w-10 h-10 rounded-2xl flex items-center justify-center font-black text-sm
              text-white shadow-[0_4px_12px_rgba(0,197,138,0.4)] hover:opacity-90 transition-opacity"
            style={{background:'linear-gradient(135deg, #00C58A, #00956A)'}}>
            {userName.charAt(0).toUpperCase()}
          </button>
        </div>
      </header>

      <div className="max-w-lg md:max-w-2xl lg:max-w-4xl xl:max-w-5xl mx-auto px-4 pt-6 pb-36 space-y-6
        lg:pl-24 xl:pl-60">

        <div className="fade-up fade-up-1">
          <h1 className="text-3xl font-black text-slate-800 tracking-tight leading-tight">
            {greet()},
          </h1>
          <h2 className="text-3xl font-black tracking-tight leading-tight"
            style={{background:'linear-gradient(135deg, #00C58A, #0891b2)',
              WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent'}}>
            {userName}
          </h2>
          <p className="text-xs text-slate-400 mt-2 font-semibold tracking-wide">{todayStr()}</p>
        </div>

        {fastingToday && (
          <div className="fade-up fade-up-1 bg-gradient-to-r from-amber-50 to-orange-50
            border border-amber-200 rounded-[20px] p-4 flex items-center gap-3
            shadow-[0_4px_16px_rgba(251,191,36,0.15)]">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 flex items-center justify-center shrink-0">
              <Calendar size={18} className="text-amber-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-black text-amber-700 uppercase tracking-wide">Fasting Day</p>
              <p className="text-sm font-bold text-slate-800 leading-tight mt-0.5">{fastingToday.name}</p>
              <p className="text-[11px] text-amber-600 mt-0.5">
                {fastingToday.permittedFoods === 'saatvik'
                  ? 'Saatvik food only — no onion, garlic, non-veg'
                  : fastingToday.permittedFoods === 'fruits_dairy'
                    ? 'Fruits & dairy only'
                    : 'Follow traditional fasting guidelines'}
              </p>
            </div>
          </div>
        )}

        <div className="fade-up fade-up-1 grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatPill
            Icon={Users} label="Members" value={`${members.length} member${members.length !== 1 ? 's' : ''}`}
            color="text-[#00C58A]"
          />
          <StatPill
            Icon={Activity} label="Plan Status"
            value={hasPlan ? 'Active' : 'Not set up'}
            color={hasPlan ? 'text-[#00C58A]' : 'text-slate-400'}
          />
        </div>

        <div className={`fade-up fade-up-2 ${card} overflow-hidden`}>
          <div className="p-5 flex items-center gap-5">
            <HarmonyRing score={harmonyScore} hasPlan={hasPlan}/>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400 mb-1.5">
                Family Harmony Score
              </p>
              {hasPlan ? (
                <>
                  <p className="text-slate-700 text-sm font-semibold leading-snug">
                    Based on resolved family constraints in your active meal plan.
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    <span className={`text-xs px-3 py-1 rounded-full font-bold border
                      ${harmonyScore >= 80
                        ? 'bg-emerald-50/80 text-emerald-700 border-emerald-100'
                        : harmonyScore >= 60
                          ? 'bg-amber-50/80 text-amber-700 border-amber-100'
                          : 'bg-red-50/80 text-red-600 border-red-100'}`}>
                      {harmonyScore >= 80 ? 'Excellent' : harmonyScore >= 60 ? 'Good' : 'Needs Work'}
                    </span>
                  </div>
                  {latestPlan?.harmony_score_breakdown?.summary && (
                    <p className="text-[11px] text-slate-500 mt-2.5 leading-relaxed">
                      {latestPlan.harmony_score_breakdown.summary}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="text-slate-600 text-sm font-semibold leading-snug">
                    Generate your first meal plan to unlock your family's Harmony Score.
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
                    Our AI resolves all family constraints and scores the result deterministically.
                  </p>
                </>
              )}
            </div>
          </div>

          {!hasPlan ? (
            <div className="mx-4 mb-4 rounded-2xl overflow-hidden">
              <div className="p-4 flex items-center justify-between"
                style={{background:'linear-gradient(135deg, #00C58A, #0891b2)'}}>
                <div>
                  <p className="text-white font-bold text-sm tracking-tight">
                    Ready for your first plan?
                  </p>
                  <p className="text-white/70 text-[11px] mt-0.5">
                    AI generates in under 90 seconds
                  </p>
                </div>
                <button onClick={() => navigate('/meal-plan/context')}
                  className="bg-white text-[#00956A] font-black text-sm px-4 py-2 rounded-xl
                    hover:bg-emerald-50 transition-colors flex items-center gap-1.5 flex-shrink-0">
                  Generate <ChevronRight size={14}/>
                </button>
              </div>
            </div>
          ) : (
            <div className="border-t border-white/60 mx-4 mb-4 pt-3 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-slate-400">
                <Clock size={12} strokeWidth={2}/>
                <p className="text-[11px] font-medium">
                  {new Date(latestPlan.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'short'})}
                </p>
              </div>
              <button onClick={() => navigate('/meal-plan')}
                className="text-[#00956A] font-bold text-xs flex items-center gap-1 hover:text-[#00C58A] transition-colors">
                View Meal Plan <ChevronRight size={12}/>
              </button>
            </div>
          )}
        </div>

        <div className="fade-up fade-up-3">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-black text-slate-800 tracking-tight">Family</h2>
            <span className="text-xs font-bold text-[#00956A] bg-[#00C58A]/10
              px-2.5 py-1 rounded-full">
              {members.length} member{members.length !== 1 ? 's' : ''}
            </span>
          </div>

          {members.length === 0 ? (
            <div className={`${card} p-8 text-center`}>
              <Users size={32} className="text-slate-200 mx-auto mb-3" strokeWidth={1.5}/>
              <p className="text-slate-600 font-bold text-sm">No members found</p>
              <p className="text-slate-400 text-xs mt-1">Complete your family profile first.</p>
              <button onClick={() => navigate('/family-setup')}
                className="mt-4 text-[#00956A] font-bold text-sm flex items-center gap-1 mx-auto">
                Set up family <ChevronRight size={14}/>
              </button>
            </div>
          ) : (
            <div className="flex gap-3 overflow-x-auto -mx-4 px-4 pb-2 snap-x snap-mandatory
              md:grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 md:overflow-x-visible md:mx-0 md:px-0 md:snap-none">
              {members.map((m, i) => <MemberCard key={m.id || i} m={m}/>)}
            </div>
          )}
        </div>

        <div className="fade-up fade-up-4">
          <h2 className="text-base font-black text-slate-800 tracking-tight mb-3">Quick Actions</h2>
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            <ActionCard
              Icon={UtensilsCrossed}
              label={hasPlan ? 'View Meal Plan' : 'Generate Plan'}
              sub={hasPlan ? "See this week's meals" : 'AI planning in 90 sec'}
              gradient="bg-gradient-to-br from-[#00C58A] to-teal-500"
              onClick={() => navigate(hasPlan ? '/meal-plan' : '/meal-plan/context')}
              badge={hasPlan ? undefined : 'New'}
            />
            <ActionCard
              Icon={Sparkles}
              label="Kal Kya Banayein?"
              sub="Ask your AI nutritionist"
              gradient="bg-gradient-to-br from-violet-500 to-purple-700"
              onClick={() => navigate('/chat')}
            />
            <ActionCard
              Icon={ShoppingCart}
              label="Grocery List"
              sub={hasPlan ? "View this week's list" : 'Generate plan first'}
              gradient="bg-gradient-to-br from-orange-400 to-rose-500"
              onClick={() => hasPlan && navigate('/grocery')}
              disabled={!hasPlan}
            />
            <ActionCard
              Icon={BookOpen}
              label="Cook Today"
              sub="Today's meal cooking guide"
              gradient="bg-gradient-to-br from-blue-500 to-indigo-700"
              onClick={() => navigate('/recipes')}
            />
            <ActionCard
              Icon={Camera}
              label="Scan Food"
              sub="AI identifies & logs nutrition"
              gradient="bg-gradient-to-br from-pink-500 to-rose-600"
              onClick={() => navigate('/scanner')}
              badge="AI"
            />
            <ActionCard
              Icon={Package}
              label="Leftovers"
              sub="48h freshness tracker"
              gradient="bg-gradient-to-br from-amber-400 to-orange-500"
              onClick={() => navigate('/leftovers')}
            />
            <ActionCard
              Icon={Scan}
              label="Pantry Scan"
              sub="AI detects ingredients"
              gradient="bg-gradient-to-br from-cyan-500 to-blue-600"
              onClick={() => navigate('/pantry-scan')}
              badge="AI"
            />
            <ActionCard
              Icon={Stethoscope}
              label="Clinical Insights"
              sub="Debt ledger & timelines"
              gradient="bg-gradient-to-br from-red-500 to-rose-700"
              onClick={() => navigate('/health')}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 fade-up fade-up-5">
        <div>
          <h2 className="text-base font-black text-slate-800 tracking-tight mb-3">This Week</h2>
          {!hasPlan ? (
            <div className={`${card} p-7 text-center`}>
              <Calendar size={36} className="text-slate-200 mx-auto mb-3" strokeWidth={1.5}/>
              <p className="text-slate-700 font-bold text-sm tracking-tight">
                No Meal Plan Generated Yet
              </p>
              <p className="text-slate-400 text-[11px] mt-1.5 leading-relaxed max-w-xs mx-auto">
                Your 7-day AI meal plan with per-member plate modifications will appear here.
              </p>
              <button onClick={() => navigate('/meal-plan/context')}
                className="mt-5 text-white text-sm font-black px-8 py-2.5 rounded-2xl
                  hover:opacity-90 transition-opacity flex items-center gap-2 mx-auto"
                style={{background:'linear-gradient(135deg, #00C58A, #0891b2)',
                  boxShadow:'0 8px 24px rgba(0,197,138,0.35)'}}>
                <Zap size={15}/> Generate First Plan
              </button>
            </div>
          ) : (
            <div className={`${card} p-5`}>
              <p className="text-sm text-slate-600 leading-relaxed font-medium">
                Meal plan is active. Tap{' '}
                <span className="font-bold text-[#00956A]">View Meal Plan</span>
                {' '}to see your daily meals, plate-level modifications, and prep reminders.
              </p>
              <button onClick={() => navigate('/meal-plan')}
                className="mt-4 w-full bg-[#00C58A]/10 text-[#00956A] text-sm font-black
                  py-3 rounded-2xl hover:bg-[#00C58A]/20 transition-colors
                  flex items-center justify-center gap-2">
                View Full Week Plan <ChevronRight size={15}/>
              </button>
            </div>
          )}
        </div>

        <div>
          <h2 className="text-base font-black text-slate-800 tracking-tight mb-3">
            Clinical Insights
          </h2>
          <button onClick={() => navigate('/health')}
            className={`w-full ${glassDark} rounded-[20px] p-5 text-left
              hover:scale-[1.02] transition-all duration-300 group
              shadow-[0_12px_40px_rgba(15,23,42,0.20)]
              hover:shadow-[0_20px_60px_rgba(15,23,42,0.28)]`}>
            <div className="flex items-start justify-between mb-4">
              <div className="w-10 h-10 rounded-2xl bg-white/10 border border-white/10
                flex items-center justify-center">
                <Stethoscope size={18} className="text-[#00C58A]" strokeWidth={1.8}/>
              </div>
              <ChevronRight size={18} className="text-slate-500 group-hover:text-slate-300
                transition-colors mt-0.5"/>
            </div>
            <p className="text-white font-black text-sm tracking-tight">
              Clinical Insights Dashboard
            </p>
            <p className="text-slate-400 text-[11px] mt-1 leading-relaxed">
              Nutritional debt ledger · Medication guardrails · Health & BMI logs
            </p>
            <div className="mt-4 flex gap-2 flex-wrap">
              {[
                [BarChart2, 'Nutrition'],
                [Heart, 'Medications'],
                [TrendingUp, 'BMI & Weight'],
                [Activity, 'Blood Sugar'],
              ].map(([TagIcon, tag]) => (
                <span key={tag}
                  className="flex items-center gap-1.5 text-[10px] bg-white/8 text-slate-400
                    px-2.5 py-1 rounded-full font-semibold border border-white/5">
                  <TagIcon size={10} strokeWidth={2}/>{tag}
                </span>
              ))}
            </div>
          </button>
        </div>
        </div>

        {hasPlan && (
          <div className={`fade-up fade-up-5 ${card} p-5`}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-black text-slate-800 tracking-tight">Weekly Report Card</h2>
              {weeklyReport && (
                <button onClick={shareOnWhatsApp}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold
                    bg-green-500 text-white hover:bg-green-600 transition-colors">
                  <Share2 size={12} /> WhatsApp
                </button>
              )}
            </div>

            {!weeklyReport && !reportLoading && (
              <div className="text-center py-4">
                <p className="text-sm text-slate-500 mb-3">Get an AI-generated summary of your family's nutrition this week</p>
                <button onClick={generateWeeklyReport}
                  className="px-6 py-2.5 rounded-2xl text-sm font-bold text-white
                    hover:opacity-90 transition-opacity"
                  style={{ background: 'linear-gradient(135deg, #00C58A, #0891b2)' }}>
                  Generate Report
                </button>
              </div>
            )}

            {reportLoading && (
              <div className="flex items-center justify-center gap-2 py-6 text-slate-400">
                <Loader2 size={20} className="animate-spin" />
                <span className="text-sm">Analyzing your week...</span>
              </div>
            )}

            {weeklyReport && (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <span className="text-3xl font-black"
                    style={{
                      background: weeklyReport.grade?.startsWith('A') ? 'linear-gradient(135deg,#00C58A,#059669)'
                        : weeklyReport.grade?.startsWith('B') ? 'linear-gradient(135deg,#3B82F6,#2563EB)'
                        : 'linear-gradient(135deg,#F59E0B,#D97706)',
                      WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
                    }}>
                    {weeklyReport.grade}
                  </span>
                  <p className="text-sm text-slate-600 font-medium leading-snug">{weeklyReport.gradeNote}</p>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Adherence', val: `${weeklyReport.stats?.adherencePercent || 0}%` },
                    { label: 'Avg Protein', val: `${weeklyReport.stats?.avgDailyProtein || 0}g` },
                    { label: 'Harmony', val: `${weeklyReport.stats?.harmonyScore || 0}/100` },
                  ].map(s => (
                    <div key={s.label} className="text-center bg-slate-50/80 rounded-xl py-2 border border-slate-100">
                      <p className="text-sm font-black text-slate-700">{s.val}</p>
                      <p className="text-[9px] text-slate-400 font-semibold uppercase">{s.label}</p>
                    </div>
                  ))}
                </div>

                {weeklyReport.wins?.length > 0 && (
                  <div>
                    <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-1">Wins</p>
                    {weeklyReport.wins.map((w, i) => (
                      <p key={i} className="text-xs text-slate-600 leading-relaxed">+ {w}</p>
                    ))}
                  </div>
                )}

                {weeklyReport.improvements?.length > 0 && (
                  <div>
                    <p className="text-[10px] font-bold text-amber-600 uppercase tracking-wider mb-1">To Improve</p>
                    {weeklyReport.improvements.map((w, i) => (
                      <p key={i} className="text-xs text-slate-600 leading-relaxed">- {w}</p>
                    ))}
                  </div>
                )}

                {weeklyReport.conditionNote && (
                  <p className="text-xs text-blue-600 bg-blue-50 rounded-xl px-3 py-2 border border-blue-100">
                    {weeklyReport.conditionNote}
                  </p>
                )}

                {weeklyReport.motivationalNote && (
                  <p className="text-xs text-emerald-600 font-medium text-center mt-1">
                    {weeklyReport.motivationalNote}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        <div className={`fade-up fade-up-6 ${card} p-5`}>
          <h2 className="text-base font-black text-slate-800 tracking-tight mb-3">Powered by AI</h2>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { icon: '🧠', label: 'Gemini 2.5 Flash', desc: 'Recipe generation & nutrition chat' },
              { icon: '🗣️', label: 'Sarvam AI', desc: '10 Indian language voice I/O' },
              { icon: '📊', label: 'ICMR Engine', desc: 'Clinical nutrition from 6 RDA tables' },
              { icon: '🍽️', label: '12,771 Recipes', desc: 'Indian cuisine database with filters' },
            ].map(t => (
              <div key={t.label}
                className="flex items-start gap-2.5 bg-gradient-to-br from-slate-50 to-white
                  rounded-2xl p-3 border border-slate-100/80">
                <span className="text-xl mt-0.5">{t.icon}</span>
                <div className="min-w-0">
                  <p className="text-xs font-black text-slate-700 tracking-tight leading-tight">{t.label}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5 leading-tight">{t.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className={`${card} p-5 mb-4`}
          style={{ background: 'linear-gradient(135deg, rgba(0,197,138,0.08) 0%, rgba(0,165,114,0.05) 100%)' }}>
          <p className="text-xs font-black text-slate-500 uppercase tracking-wider mb-3">Why NutriNext Matters</p>
          <div className="grid grid-cols-2 gap-3">
            {[
              { stat: '40%', label: 'Indian children malnourished', icon: '👶', color: 'text-red-500' },
              { stat: '1 in 4', label: 'Adults with diet-related conditions', icon: '🏥', color: 'text-orange-500' },
              { stat: '12,771', label: 'Indian recipes in our database', icon: '🍽️', color: 'text-emerald-500' },
              { stat: '11', label: 'Indian languages supported', icon: '🗣️', color: 'text-blue-500' },
            ].map(({ stat, label, icon, color }) => (
              <div key={stat} className="bg-white/60 rounded-2xl p-3 text-center border border-white/60">
                <p className="text-lg mb-0.5">{icon}</p>
                <p className={`text-lg font-black ${color}`}>{stat}</p>
                <p className="text-[10px] text-slate-500 leading-tight">{label}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 bg-emerald-50/70 border border-emerald-200/50 rounded-xl px-3 py-2 text-center">
            <p className="text-xs font-bold text-emerald-700">
              "One Kitchen. One Recipe. Many Personalized Plates."
            </p>
            <p className="text-[10px] text-emerald-600 mt-0.5">Free forever for every Indian family</p>
          </div>
        </div>

        <div className="h-4"/>
      </div>

      <FloatingNav/>
    </>
  )
}
