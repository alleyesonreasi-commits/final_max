import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import {
  ArrowLeft, Clock, Users, ChefHat, AlertTriangle,
  CheckCircle2, PlusCircle, Scissors, Star, Utensils
} from 'lucide-react'

const glass = 'bg-white/70 backdrop-blur-xl border border-white/50 rounded-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.08)]'
const glassDark = 'bg-slate-800/80 backdrop-blur-xl border border-white/10 rounded-[20px]'

const COURSE_EMOJI = {
  breakfast: '\u{1F305}', lunch: '\u{1F35B}', dinner: '\u{1F319}', snack: '\u{1F957}',
  main: '\u{1F35B}', dessert: '\u{1F36E}', default: '\u{1F37D}\u{FE0F}',
}

const WARNING_STYLES = {
  pullBefore:      { bg: 'bg-blue-50 border-blue-100',    icon: '🖐', text: 'text-blue-800' },
  clinicalWarning: { bg: 'bg-red-50 border-red-100',      icon: '🩺', text: 'text-red-700' },
  modification:    { bg: 'bg-amber-50 border-amber-100',  icon: '⚠️', text: 'text-amber-800' },
  additive:        { bg: 'bg-emerald-50 border-emerald-100', icon: '➕', text: 'text-emerald-800' },
  pull:    { bg: 'bg-blue-50 border-blue-100',    icon: '🖐', text: 'text-blue-800' },
  warning: { bg: 'bg-red-50 border-red-100',      icon: '🩺', text: 'text-red-700' },
  modify:  { bg: 'bg-amber-50 border-amber-100',  icon: '⚠️', text: 'text-amber-800' },
  add:     { bg: 'bg-emerald-50 border-emerald-100', icon: '➕', text: 'text-emerald-800' },
}

function getMemberInitial(name) {
  return (name || '?').charAt(0).toUpperCase()
}

function getMemberColor(idx) {
  const colors = [
    'bg-violet-500','bg-cyan-500','bg-amber-500','bg-rose-500','bg-emerald-500','bg-indigo-500',
  ]
  return colors[idx % colors.length]
}

export default function RecipePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()

  const { mealName, memberPlates, dayName, mealType } = location.state || {}

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [recipe, setRecipe] = useState(null)
  const [familySize, setFamilySize] = useState(4)
  const [doneSteps, setDoneSteps] = useState(new Set())

  useEffect(() => {
    if (!mealName) { setError('No meal selected. Go back and tap a meal.'); setLoading(false); return }
    loadRecipe()
  }, [mealName])

  async function loadRecipe() {
    setLoading(true); setError('')
    try {
      let fSize = 4
      if (user) {
        const { data: fam } = await supabase
          .from('families').select('id').eq('user_id', user.id).single()
        if (fam) {
          const { count } = await supabase
            .from('family_members').select('*', { count: 'exact', head: true }).eq('family_id', fam.id)
          if (count) { fSize = count; setFamilySize(count) }
        }
      }

      const res = await fetch('/api/recipe-gen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipeName: mealName,
          memberPlates: memberPlates || {},
          mealType: mealType || 'main',
          familySize: fSize,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || 'Recipe generation failed')
      }
      const data = await res.json()
      setRecipe(data)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  function toggleStep(idx) {
    setDoneSteps(prev => {
      const next = new Set(prev)
      next.has(idx) ? next.delete(idx) : next.add(idx)
      return next
    })
  }

  const totalDone = doneSteps.size
  const totalSteps = recipe?.steps?.length || 0
  const pct = totalSteps > 0 ? Math.round((totalDone / totalSteps) * 100) : 0

  const bg = (
    <div className="fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#f0fdf9] via-[#e8f8ff] to-[#f5f0ff]"/>
      <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full bg-[#00C58A]/10 blur-3xl"/>
      <div className="absolute bottom-0 right-0 w-[400px] h-[400px] rounded-full bg-cyan-400/10 blur-3xl"/>
    </div>
  )

  if (loading) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4">{bg}
      <div className={`${glass} p-8 flex flex-col items-center gap-4 max-w-xs w-full mx-4`}>
        <div className="relative">
          <div className="w-16 h-16 rounded-full border-4 border-[#00C58A]/20 border-t-[#00C58A] animate-spin"/>
          <ChefHat size={24} className="absolute inset-0 m-auto text-[#00C58A]"/>
        </div>
        <div className="text-center">
          <p className="font-black text-slate-800">Loading Recipe</p>
          <p className="text-xs text-slate-400 mt-1">Searching database & injecting your family's modifications...</p>
        </div>
        <div className="w-full space-y-2">
          {['Checking recipe database', 'Applying member clinical rules', 'Formatting step-by-step'].map((msg, i) => (
            <div key={i} className="flex items-center gap-2 text-xs text-slate-400">
              <div className="w-1.5 h-1.5 rounded-full bg-[#00C58A] animate-pulse" style={{ animationDelay: `${i * 0.3}s` }}/>
              {msg}
            </div>
          ))}
        </div>
      </div>
    </div>
  )

  if (error || !recipe) return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6">{bg}
      <div className={`${glass} p-8 max-w-sm w-full text-center`}>
        <AlertTriangle size={36} className="text-amber-500 mx-auto mb-4"/>
        <h2 className="text-lg font-black text-slate-800 mb-2">Could not load recipe</h2>
        <p className="text-slate-500 text-sm mb-6">{error || 'Unknown error'}</p>
        <div className="flex gap-3">
          <button onClick={() => navigate(location.state?.backPath || '/meal-plan')}
            className="flex-1 py-3 rounded-2xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 transition">
            Go Back
          </button>
          <button onClick={loadRecipe}
            className="flex-1 py-3 rounded-2xl bg-gradient-to-br from-[#00C58A] to-[#00A572] text-white font-semibold">
            Retry
          </button>
        </div>
      </div>
    </div>
  )

  const memberNames = Object.keys(memberPlates || {})
  const courseKey = (mealType || recipe.course || 'default').toLowerCase()
  const emoji = COURSE_EMOJI[courseKey] || COURSE_EMOJI.default
  const totalWarnings = (recipe.steps || []).reduce((s, step) => s + (step.memberWarnings || step.warnings || []).length, 0)

  return (
    <div className="min-h-screen pb-24">{bg}
      <div className="sticky top-0 z-20 bg-white/80 backdrop-blur-xl border-b border-white/40 px-4 py-3 flex items-center gap-3">
        <button onClick={() => navigate(location.state?.backPath || '/meal-plan')}
          className="w-9 h-9 rounded-xl bg-white/60 border border-white/50 flex items-center justify-center hover:bg-white transition-colors">
          <ArrowLeft size={18} className="text-slate-600"/>
        </button>
        <div className="flex-1 min-w-0">
          <p className="text-xs text-slate-400 capitalize">{dayName} {dayName && mealType ? '\u00B7' : ''} {mealType}</p>
          <h1 className="font-black text-slate-800 text-sm truncate">{recipe.recipeName}</h1>
        </div>
        {recipe.dbFound && (
          <span className="shrink-0 text-[10px] bg-green-100 text-green-700 font-bold px-2 py-1 rounded-full border border-green-200">
            From DB
          </span>
        )}
      </div>

      <div className="max-w-xl mx-auto px-4 pt-5">

        <div className={`${glassDark} p-6 mb-5 relative overflow-hidden`}>
          <div className="absolute inset-0 opacity-10 flex items-center justify-end pr-6 pointer-events-none">
            <span className="text-[120px] leading-none">{emoji}</span>
          </div>
          <div className="relative">
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              {recipe.cuisine && (
                <span className="text-[11px] bg-white/10 text-white/80 px-3 py-1 rounded-full border border-white/10 font-semibold">
                  {recipe.cuisine}
                </span>
              )}
              {recipe.course && (
                <span className="text-[11px] bg-white/10 text-white/80 px-3 py-1 rounded-full border border-white/10 font-semibold capitalize">
                  {recipe.course}
                </span>
              )}
            </div>
            <h2 className="text-2xl font-black text-white mb-4 leading-tight">{recipe.recipeName}</h2>
            <div className="flex gap-4">
              <div className="flex items-center gap-1.5 text-white/70 text-sm">
                <Clock size={14}/>
                <span>{recipe.prepTimeMin || '30'} min</span>
              </div>
              <div className="flex items-center gap-1.5 text-white/70 text-sm">
                <Users size={14}/>
                <span>Serves {recipe.servings || familySize}</span>
              </div>
              {totalWarnings > 0 && (
                <div className="flex items-center gap-1.5 text-[#00C58A] text-sm">
                  <CheckCircle2 size={14}/>
                  <span>{totalWarnings} family mods</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {totalDone > 0 && (
          <div className={`${glass} p-4 mb-5`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Cooking Progress</span>
              <span className="text-xs font-black text-[#00C58A]">{totalDone}/{totalSteps} steps</span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-[#00C58A] rounded-full transition-all duration-500"
                style={{ width: `${pct}%` }}/>
            </div>
            {pct === 100 && (
              <p className="text-xs text-emerald-600 font-bold mt-2 text-center">
                Recipe complete! Ready to serve.
              </p>
            )}
          </div>
        )}

        {memberNames.length > 0 && (
          <div className={`${glass} p-4 mb-5`}>
            <p className="text-xs font-bold text-[#00C58A] uppercase tracking-wide mb-3">
              Plate Modifications Computed
            </p>
            <div className="flex gap-2 flex-wrap">
              {memberNames.map((name, idx) => (
                <div key={name} className="flex items-center gap-1.5 bg-white/50 rounded-xl px-3 py-1.5 border border-white/50">
                  <div className={`w-5 h-5 rounded-full ${getMemberColor(idx)} flex items-center justify-center text-white text-[10px] font-black`}>
                    {getMemberInitial(name)}
                  </div>
                  <span className="text-xs font-semibold text-slate-700">{name}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex gap-3 flex-wrap">
              {[
                ['pullBefore','Pull portion before step'],
                ['clinicalWarning','Skip/omit ingredient'],
                ['modification','Quantity change'],
                ['additive','Add to plate'],
              ].map(([type, label]) => {
                const style = WARNING_STYLES[type]
                return (
                  <div key={type} className="flex items-center gap-1 text-[10px] text-slate-500">
                    {style.icon} <span>{label}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        <div className={`${glass} p-5 mb-5`}>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-xl bg-[#00C58A]/10 flex items-center justify-center">
              <Utensils size={16} className="text-[#00C58A]"/>
            </div>
            <h3 className="font-black text-slate-800">Ingredients</h3>
            <span className="text-xs text-slate-400 ml-auto">for {recipe.servings || familySize} people</span>
          </div>
          <ul className="space-y-2">
            {(recipe.ingredients || []).map((ing, idx) => (
              <li key={idx} className="flex items-start gap-3">
                <div className="w-1.5 h-1.5 rounded-full bg-[#00C58A] mt-2 shrink-0"/>
                <span className="text-sm text-slate-700">{ing}</span>
              </li>
            ))}
            {(!recipe.ingredients || recipe.ingredients.length === 0) && (
              <li className="text-sm text-slate-400 italic">Ingredient list not available for this recipe.</li>
            )}
          </ul>
        </div>

        <div className={`${glass} p-5 mb-5`}>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-xl bg-violet-100 flex items-center justify-center">
              <ChefHat size={16} className="text-violet-600"/>
            </div>
            <h3 className="font-black text-slate-800">Step-by-Step</h3>
            <span className="text-xs text-slate-400 ml-auto">Tap to mark done</span>
          </div>
          <div className="space-y-5">
            {(recipe.steps || []).map((step, idx) => {
              const done = doneSteps.has(idx)
              return (
                <div key={step.stepNum || idx} className="space-y-2">
                  <div className="flex items-start gap-3 cursor-pointer" onClick={() => toggleStep(idx)}>
                    <span className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 transition-all ${
                      done ? 'bg-[#00C58A]' : 'bg-[#00C58A]/10'
                    }`}>
                      {done
                        ? <CheckCircle2 size={16} className="text-white"/>
                        : <span className="text-[#00C58A] font-black text-sm">{step.stepNum || idx + 1}</span>
                      }
                    </span>
                    <div className="flex-1 pt-0.5">
                      {step.title && (
                        <p className="text-xs font-black text-slate-400 uppercase tracking-wide mb-0.5">{step.title}</p>
                      )}
                      <p className={`text-sm leading-relaxed transition-all ${
                        done ? 'text-slate-400 line-through' : 'text-slate-700'
                      }`}>{step.text}</p>
                    </div>
                  </div>
                  {(step.memberWarnings || step.warnings || []).map((w, wi) => {
                    const memberName = w.member || ''
                    const warningText = w.text || (typeof w === 'string' ? w.replace(/^⚠\s*/, '') : '')
                    const type = w.type || 'modification'
                    const styles = {
                      modification:    'bg-amber-50 border-amber-100 text-amber-800',
                      pullBefore:      'bg-blue-50 border-blue-100 text-blue-800',
                      additive:        'bg-emerald-50 border-emerald-100 text-emerald-800',
                      clinicalWarning: 'bg-red-50 border-red-100 text-red-700',
                    }
                    const icons = {
                      modification:    '⚠️',
                      pullBefore:      '🖐',
                      additive:        '➕',
                      clinicalWarning: '🩺',
                    }
                    return (
                      <div key={wi}
                        className={`ml-10 flex items-start gap-2 border rounded-xl px-3 py-2 ${styles[type] || styles.modification}`}>
                        <span className="text-sm shrink-0 mt-0.5">{icons[type] || '⚠️'}</span>
                        <p className="text-xs font-semibold leading-snug">
                          {memberName && <span className="font-black">{memberName}: </span>}
                          {warningText}
                        </p>
                      </div>
                    )
                  })}
                </div>
              )
            })}
            {(!recipe.steps || recipe.steps.length === 0) && (
              <p className="text-sm text-slate-400 italic">Instructions not available for this recipe.</p>
            )}
          </div>
        </div>

        {memberNames.length > 0 && (
          <div className={`${glassDark} p-5 mb-5`}>
            <p className="text-[#00C58A] font-black text-sm mb-3">
              Family Plate Summary
            </p>
            <div className="space-y-3">
              {memberNames.map((name, idx) => {
                const plate = memberPlates[name] || {}
                const hasMods = (plate.modifications || []).length > 0
                const hasAdds = (plate.additives || []).length > 0
                const hasWithheld = (plate.withheld || []).length > 0
                const hasPull = !!plate.pullBefore
                if (!hasMods && !hasAdds && !hasWithheld && !hasPull) return (
                  <div key={name} className="flex items-center gap-2">
                    <div className={`w-6 h-6 rounded-full ${getMemberColor(idx)} flex items-center justify-center text-white text-[10px] font-black shrink-0`}>
                      {getMemberInitial(name)}
                    </div>
                    <span className="text-xs text-white/60">{name} — no modifications needed</span>
                  </div>
                )
                return (
                  <div key={name} className="bg-white/5 rounded-xl p-3">
                    <div className="flex items-center gap-2 mb-2">
                      <div className={`w-6 h-6 rounded-full ${getMemberColor(idx)} flex items-center justify-center text-white text-[10px] font-black shrink-0`}>
                        {getMemberInitial(name)}
                      </div>
                      <span className="text-xs font-bold text-white">{name}</span>
                    </div>
                    {hasPull && <p className="text-[11px] text-amber-400 ml-8 mb-1">{plate.pullBefore}</p>}
                    {(plate.modifications || []).map((m, mi) => (
                      <p key={mi} className="text-[11px] text-blue-300 ml-8 mb-1">{m}</p>
                    ))}
                    {(plate.additives || []).map((a, ai) => (
                      <p key={ai} className="text-[11px] text-green-400 ml-8 mb-1">+ {a}</p>
                    ))}
                    {(plate.withheld || []).map((w, wi) => (
                      <p key={wi} className="text-[11px] text-red-400 ml-8 mb-1">Omit: {w}</p>
                    ))}
                  </div>
                )
              })}
            </div>
          </div>
        )}

      </div>
    </div>
  )
}
