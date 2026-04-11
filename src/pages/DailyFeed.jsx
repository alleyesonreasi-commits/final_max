import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { useAppStore } from '../lib/store'
import MealCard from '../components/MealCard'
import TiffinBox from '../components/TiffinBox'
import RebalanceAlert from '../components/RebalanceAlert'
import LanguageSelector from '../components/LanguageSelector'
import {
  Flame, Target, ChevronDown, Loader2, RefreshCw,
  Calendar, Sparkles, Users, AlertCircle, Settings
} from 'lucide-react'

const glass = 'bg-white/70 backdrop-blur-xl border border-white/50 rounded-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.08)]'

function getTodayName() {
  return new Date().toLocaleDateString('en-US', { weekday: 'long' })
}

function getTodayDate() {
  return new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function getCurrentWeekStart() {
  const now = new Date()
  const day = now.getDay()
  const diff = day === 0 ? -6 : 1 - day
  const d = new Date(now)
  d.setDate(now.getDate() + diff)
  d.setHours(0, 0, 0, 0)
  return d.toISOString().split('T')[0]
}

function Bg() {
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden"
      style={{ background: 'linear-gradient(135deg, #f0fdf9 0%, #ecfdf5 30%, #f0fdfa 60%, #e0f2fe 100%)' }}>
      <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full opacity-40"
        style={{ background: 'radial-gradient(circle, #6ee7b7, transparent 70%)', filter: 'blur(60px)' }} />
      <div className="absolute top-1/3 -right-24 w-80 h-80 rounded-full opacity-30"
        style={{ background: 'radial-gradient(circle, #a5f3fc, transparent 70%)', filter: 'blur(50px)' }} />
    </div>
  )
}

export default function DailyFeed() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { setRebalanceAlert, currentMemberId, setCurrentMemberId, setMembers: setStoreMembers } = useAppStore()

  const [loading, setLoading] = useState(true)
  const [family, setFamily] = useState(null)
  const [members, setMembers] = useState([])
  const [mealPlan, setMealPlan] = useState(null)
  const [todayMeals, setTodayMeals] = useState(null)
  const [mealStatus, setMealStatus] = useState({})
  const [actionLoading, setActionLoading] = useState({})
  const [error, setError] = useState('')
  const [showLangPicker, setShowLangPicker] = useState(false)
  const [fastingToday, setFastingToday] = useState(null)

  useEffect(() => { if (user) loadData() }, [user])

  async function loadData() {
    setLoading(true)
    setError('')
    try {
      const { data: fams } = await supabase
        .from('families').select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }).limit(1)

      if (!fams || fams.length === 0) {
        if (!user?.user_metadata?.profile_complete) {
          navigate('/family-setup', { replace: true })
        } else {
          setError('Family profile not found. Please check your account setup.')
        }
        setLoading(false)
        return
      }
      const fam = fams[0]
      setFamily(fam)

      const { data: mems } = await supabase
        .from('family_members').select('*')
        .eq('family_id', fam.id).order('age', { ascending: false })
      setMembers(mems || [])
      setStoreMembers(mems || [])

      if (mems?.length && !currentMemberId) {
        setCurrentMemberId(mems[0].id)
      }

      const ws = getCurrentWeekStart()
      const { data: plans } = await supabase
        .from('meal_plans').select('*')
        .eq('family_id', fam.id).eq('week_start', ws).eq('generation_status', 'done')
        .order('created_at', { ascending: false }).limit(1)

      if (plans && plans.length > 0) {
        const plan = plans[0]
        setMealPlan(plan)

        const todayName = getTodayName()
        const days = plan.days || []
        const today = days.find(d =>
          d.dayName?.toLowerCase() === todayName.toLowerCase()
        )
        setTodayMeals(today || null)
      }

      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (mems?.length) {
          const mid = currentMemberId || mems[0]?.id
          if (mid && session?.access_token) {
            const fRes = await fetch(`/api/vrat/active?member_id=${mid}`, {
              headers: { Authorization: `Bearer ${session.access_token}` }
            })
            if (fRes.ok) {
              const fData = await fRes.json()
              if (fData.active && fData.vrat) setFastingToday(fData.vrat)
            }
          }
        }
      } catch {}

    } catch (err) {
      setError(err.message || 'Failed to load data')
    } finally {
      setLoading(false)
    }
  }

  const currentMember = members.find(m => m.id === currentMemberId) || members[0]
  const userName = user?.user_metadata?.name || user?.email?.split('@')[0] || 'Friend'

  function getCalorieStatus() {
    if (!currentMember?.daily_calorie_target) return { consumed: 0, target: 2000, pct: 0 }
    const target = Math.round(currentMember.daily_calorie_target)
    let consumed = 0
    const meals = todayMeals?.meals || {}
    for (const [slot, meal] of Object.entries(meals)) {
      const status = mealStatus[slot]
      if ((status === 'eaten' || status === 'altered') && meal?.estimated_kcal) {
        consumed += meal.estimated_kcal
      }
    }
    return { consumed, target, pct: Math.min(100, Math.round((consumed / target) * 100)) }
  }

  const calories = getCalorieStatus()

  async function handleMealAction(slot, action, altFood, altKcal) {
    setActionLoading(prev => ({ ...prev, [slot]: true }))
    try {
      const newStatus = action === 'eaten' ? 'eaten'
        : action === 'skipped' ? 'skipped'
        : 'altered'

      setMealStatus(prev => ({ ...prev, [slot]: newStatus }))

      try {
        const { data: { session } } = await supabase.auth.getSession()
        const store = useAppStore.getState()
        const res = await fetch('/api/rebalance/log-and-adjust', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
            'X-Language': store.language || 'en',
            'X-Member-Id': currentMemberId || '',
          },
          body: JSON.stringify({
            meal_plan_id: mealPlan?.id,
            member_id: currentMemberId,
            slot: slot,
            new_status: newStatus,
            actual_food: altFood || undefined,
            actual_kcal: altKcal || undefined,
            date: new Date().toISOString().split('T')[0],
          }),
        })
        if (res.ok) {
          const data = await res.json()
          const adjKeys = Object.keys(data.adjustments || {})
          if (adjKeys.length > 0) {
            setRebalanceAlert({
              message: data.reasoning || 'Remaining meals adjusted to meet your daily goal!',
              adjustments: data.adjustments,
            })
            setTimeout(() => useAppStore.getState().clearRebalanceAlert(), 8000)
          }
        }
      } catch {}

    } finally {
      setActionLoading(prev => ({ ...prev, [slot]: false }))
    }
  }

  const isSchoolChild = currentMember?.tiffin_needed === 'school' || currentMember?.tiffin_needed === 'yes_school'
  const tiffinMeal = todayMeals?.meals?.tiffin

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center"><Bg />
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="animate-spin text-[#00C58A]" size={32} />
        <p className="text-slate-500 text-sm font-medium">Loading your daily feed...</p>
      </div>
    </div>
  )

  if (error) return (
    <div className="min-h-screen flex items-center justify-center p-4"><Bg />
      <div className={`${glass} p-8 text-center max-w-sm w-full`}>
        <AlertCircle size={40} className="text-red-400 mx-auto mb-3" />
        <p className="text-slate-700 font-semibold text-sm">{error}</p>
        <button onClick={loadData}
          className="mt-5 flex items-center gap-2 bg-[#00C58A] text-white px-6 py-2.5 rounded-2xl text-sm font-bold hover:bg-[#00956A] transition-colors mx-auto">
          <RefreshCw size={14} /> Try Again
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen pb-24"><Bg />
      <RebalanceAlert />

      <div className="max-w-lg mx-auto px-4 pt-6 space-y-4">
        <div className={`${glass} p-5`}>
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-lg font-black text-slate-800 tracking-tight">
                {getGreeting()}, {userName.split(' ')[0]}
              </p>
              <p className="text-xs text-slate-400 font-medium">{getTodayDate()}</p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setShowLangPicker(!showLangPicker)}
                className="w-9 h-9 rounded-xl bg-white/60 border border-white/50 flex items-center justify-center hover:bg-white/80 transition">
                <span className="text-sm">🌐</span>
              </button>
              <button onClick={() => navigate('/profile')}
                className="w-9 h-9 rounded-xl bg-white/60 border border-white/50 flex items-center justify-center hover:bg-white/80 transition">
                <Settings size={16} className="text-slate-400" />
              </button>
            </div>
          </div>

          {showLangPicker && (
            <div className="mb-3">
              <LanguageSelector compact />
            </div>
          )}

          {members.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
              {members.map(m => (
                <button
                  key={m.id}
                  onClick={() => setCurrentMemberId(m.id)}
                  className={`flex-shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    currentMemberId === m.id
                      ? 'bg-[#00C58A] text-white shadow-sm'
                      : 'bg-white/60 text-slate-500 border border-white/50'
                  }`}
                >
                  {m.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {fastingToday && (
          <div className="bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-200/60 rounded-[20px] p-4 flex items-center gap-3">
            <span className="text-2xl">🪷</span>
            <div>
              <p className="font-bold text-orange-800 text-sm">{fastingToday.display_name || fastingToday.name || fastingToday.vrat_type || 'Fasting Day'}</p>
              <p className="text-xs text-orange-600">{fastingToday.description || fastingToday.calorie_strategy || 'Special diet rules apply today'}</p>
            </div>
          </div>
        )}

        <div className={`${glass} p-5`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Flame size={16} className="text-orange-400" />
              <p className="text-xs font-black text-slate-400 uppercase tracking-wider">
                {currentMember?.name}'s Calories
              </p>
            </div>
            <p className="text-sm font-black text-slate-800">
              {calories.consumed} / {calories.target} kcal
            </p>
          </div>
          <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                calories.pct >= 100 ? 'bg-red-400' : calories.pct >= 80 ? 'bg-amber-400' : 'bg-gradient-to-r from-[#00C58A] to-cyan-400'
              }`}
              style={{ width: `${calories.pct}%` }}
            />
          </div>
          <p className="text-[10px] text-slate-400 font-medium mt-1.5 text-right">
            {calories.target - calories.consumed > 0
              ? `${calories.target - calories.consumed} kcal remaining`
              : 'Target reached'}
          </p>
        </div>

        {!mealPlan && (
          <div className={`${glass} p-8 text-center`}>
            <Calendar size={40} className="text-slate-300 mx-auto mb-3" />
            <p className="font-bold text-slate-700 text-sm mb-2">No meal plan for this week</p>
            <p className="text-xs text-slate-400 mb-4">Generate a personalized meal plan to get started</p>
            <button onClick={() => navigate('/meal-plan')}
              className="bg-gradient-to-br from-[#00C58A] to-[#00A572] text-white px-6 py-3 rounded-2xl text-sm font-bold flex items-center gap-2 mx-auto hover:scale-[1.02] active:scale-95 transition-all">
              <Sparkles size={16} /> Generate Plan
            </button>
          </div>
        )}

        {todayMeals && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 px-1">
              <span className="text-sm">📋</span>
              <p className="text-xs font-black text-slate-400 uppercase tracking-wider">Today's Meals</p>
            </div>

            {todayMeals.meals?.breakfast && (
              <MealCard
                slot="breakfast"
                meal={todayMeals.meals.breakfast}
                memberPlates={todayMeals.meals.breakfast.member_plates}
                status={mealStatus.breakfast || 'planned'}
                currentMember={currentMember?.name}
                loading={actionLoading.breakfast}
                onEaten={() => handleMealAction('breakfast', 'eaten')}
                onSkip={() => handleMealAction('breakfast', 'skipped')}
                onAltered={(food, kcal) => handleMealAction('breakfast', 'altered', food, kcal)}
              />
            )}

            {isSchoolChild && tiffinMeal && (
              <TiffinBox
                tiffin={tiffinMeal}
                memberName={currentMember?.name}
                schoolLunchTime={currentMember?.school_lunch_time}
              />
            )}

            {todayMeals.meals?.lunch && (
              <MealCard
                slot="lunch"
                meal={todayMeals.meals.lunch}
                memberPlates={todayMeals.meals.lunch.member_plates}
                status={mealStatus.lunch || 'planned'}
                currentMember={currentMember?.name}
                loading={actionLoading.lunch}
                onEaten={() => handleMealAction('lunch', 'eaten')}
                onSkip={() => handleMealAction('lunch', 'skipped')}
                onAltered={(food, kcal) => handleMealAction('lunch', 'altered', food, kcal)}
              />
            )}

            {todayMeals.meals?.snack && (
              <MealCard
                slot="snack"
                meal={todayMeals.meals.snack}
                memberPlates={todayMeals.meals.snack.member_plates}
                status={mealStatus.snack || 'planned'}
                currentMember={currentMember?.name}
                loading={actionLoading.snack}
                onEaten={() => handleMealAction('snack', 'eaten')}
                onSkip={() => handleMealAction('snack', 'skipped')}
                onAltered={(food, kcal) => handleMealAction('snack', 'altered', food, kcal)}
              />
            )}

            {todayMeals.meals?.dinner && (
              <MealCard
                slot="dinner"
                meal={todayMeals.meals.dinner}
                memberPlates={todayMeals.meals.dinner.member_plates}
                status={mealStatus.dinner || 'planned'}
                currentMember={currentMember?.name}
                loading={actionLoading.dinner}
                onEaten={() => handleMealAction('dinner', 'eaten')}
                onSkip={() => handleMealAction('dinner', 'skipped')}
                onAltered={(food, kcal) => handleMealAction('dinner', 'altered', food, kcal)}
              />
            )}
          </div>
        )}

        {mealPlan && !todayMeals && (
          <div className={`${glass} p-8 text-center`}>
            <p className="text-4xl mb-3">📅</p>
            <p className="font-bold text-slate-700 text-sm mb-1">No meals scheduled for today</p>
            <p className="text-xs text-slate-400">Check your weekly plan for other days</p>
            <button onClick={() => navigate('/meal-plan')}
              className="mt-4 text-[#00C58A] text-sm font-bold hover:underline">
              View Weekly Plan →
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 pt-2">
          <button onClick={() => navigate('/pantry-scan')}
            className="bg-gradient-to-br from-violet-500 to-purple-600 rounded-[20px] p-4 text-left hover:scale-[1.02] active:scale-95 transition-all shadow-lg">
            <span className="text-2xl block mb-2">📸</span>
            <p className="text-white font-bold text-sm">Scan Pantry</p>
            <p className="text-white/70 text-[11px]">Photo → Recipes</p>
          </button>
          <button onClick={() => navigate('/vrat-calendar')}
            className="bg-gradient-to-br from-orange-400 to-amber-500 rounded-[20px] p-4 text-left hover:scale-[1.02] active:scale-95 transition-all shadow-lg">
            <span className="text-2xl block mb-2">🪷</span>
            <p className="text-white font-bold text-sm">Vrat Calendar</p>
            <p className="text-white/70 text-[11px]">Fasting schedules</p>
          </button>
        </div>
      </div>
    </div>
  )
}
