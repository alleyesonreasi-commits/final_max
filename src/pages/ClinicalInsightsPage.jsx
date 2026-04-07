import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import {
  Shield, AlertTriangle, CheckCircle2,
  ChevronDown, ChevronUp, Activity, Pill,
  Loader2, Flame, Info
} from 'lucide-react'

const glass    = 'bg-white/70 backdrop-blur-xl border border-white/50 rounded-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.08)]'
const glassDark= 'bg-slate-800/85 backdrop-blur-xl border border-white/10 rounded-[20px]'

async function apiFetch(path, opts = {}) {
  const { data: { session } } = await supabase.auth.getSession()
  return fetch(path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}`, ...(opts.headers || {}) }
  })
}

const Bg = () => (
  <div className="fixed inset-0 -z-10 overflow-hidden">
    <div className="absolute inset-0 bg-gradient-to-br from-[#f0fdf9] via-[#e8f8ff] to-[#f5f0ff]"/>
    <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] rounded-full bg-[#00C58A]/10 blur-3xl"/>
    <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full bg-cyan-400/10 blur-3xl"/>
  </div>
)

const RISK_COLOR = {
  high:   { badge: 'bg-red-50 text-red-600 border-red-200',   dot: 'bg-red-500',    label: 'High Risk' },
  medium: { badge: 'bg-amber-50 text-amber-600 border-amber-200', dot: 'bg-amber-400', label: 'Monitor' },
  low:    { badge: 'bg-green-50 text-green-600 border-green-200', dot: 'bg-green-500', label: 'OK' },
}

const BMI_META = {
  underweight: { color: 'text-blue-500',  bar: 'bg-blue-400',  label: 'Underweight', range: '< 18.5' },
  normal:      { color: 'text-green-500', bar: 'bg-green-500', label: 'Normal',       range: '18.5–23' },
  overweight:  { color: 'text-amber-500', bar: 'bg-amber-400', label: 'Overweight',   range: '23–27.5' },
  obese:       { color: 'text-red-500',   bar: 'bg-red-500',   label: 'Obese',        range: '> 27.5' },
}

function TrendsSection({ weeklyTrends }) {
  if (!weeklyTrends || weeklyTrends.length === 0) return null

  const insufficient = weeklyTrends.length < 2
  const maxScore = 100
  const barHeight = 64

  const scoreColor = s => s >= 80 ? '#00C58A' : s >= 60 ? '#F59E0B' : '#EF4444'
  const scoreLabel = s => s >= 80 ? 'Excellent' : s >= 60 ? 'Good' : s >= 40 ? 'Moderate' : 'Challenging'

  const formatWeek = dateStr => {
    if (!dateStr) return '?'
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-IN', { day:'numeric', month:'short' })
  }

  const latestScore  = weeklyTrends[weeklyTrends.length - 1]?.harmonyScore || 0
  const previousScore = weeklyTrends.length >= 2 ? weeklyTrends[weeklyTrends.length - 2]?.harmonyScore || 0 : null
  const trend = previousScore !== null ? latestScore - previousScore : 0

  return (
    <div className="space-y-4">
      <p className="text-sm font-black text-slate-700 px-1">Weekly Wellness Trends</p>

      {insufficient ? (
        <div className={glass + ' p-6 text-center'}>
          <p className="text-3xl mb-3">📈</p>
          <p className="text-slate-700 font-bold text-sm">Not enough data yet</p>
          <p className="text-slate-400 text-xs mt-1 leading-relaxed max-w-xs mx-auto">
            Generate meal plans for at least 2 weeks to see harmony score trends and nutritional debt tracking.
          </p>
          <div className="mt-4 flex items-center justify-center gap-2">
            <div className="h-1.5 w-8 rounded-full bg-slate-200"/>
            <div className="h-1.5 w-8 rounded-full bg-slate-100"/>
            <div className="h-1.5 w-8 rounded-full bg-slate-100"/>
          </div>
          <p className="text-[10px] text-slate-300 mt-2">{weeklyTrends.length}/2 weeks needed</p>
        </div>
      ) : (
        <>
          <div className={glass + ' p-5'}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-wide">Latest Score</p>
                <p className="text-3xl font-black" style={{ color: scoreColor(latestScore) }}>{latestScore}</p>
                <p className="text-xs font-semibold" style={{ color: scoreColor(latestScore) }}>{scoreLabel(latestScore)}</p>
              </div>
              {trend !== 0 && (
                <div className={`px-4 py-3 rounded-2xl text-center ${trend > 0 ? 'bg-green-50 border border-green-100' : 'bg-red-50 border border-red-100'}`}>
                  <p className={`text-2xl font-black ${trend > 0 ? 'text-green-600' : 'text-red-500'}`}>
                    {trend > 0 ? '↑' : '↓'} {Math.abs(trend)}
                  </p>
                  <p className={`text-[10px] font-bold ${trend > 0 ? 'text-green-500' : 'text-red-400'}`}>vs last week</p>
                </div>
              )}
            </div>

            <div className="flex items-end gap-2 mt-4">
              {weeklyTrends.map((week, i) => {
                const pct = Math.max(8, (week.harmonyScore / maxScore) * barHeight)
                const isLatest = i === weeklyTrends.length - 1
                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-1">
                    <p className="text-[9px] font-bold text-slate-500">{week.harmonyScore}</p>
                    <div
                      className="w-full rounded-xl transition-all duration-700"
                      style={{
                        height: `${pct}px`,
                        background: isLatest ? scoreColor(week.harmonyScore) : scoreColor(week.harmonyScore) + '60',
                        boxShadow: isLatest ? `0 4px 12px ${scoreColor(week.harmonyScore)}40` : 'none',
                      }}
                    />
                    <p className="text-[8px] text-slate-400 text-center leading-tight">
                      {formatWeek(week.weekStart)}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>

          <div className={glass + ' p-5'}>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wide mb-3">Conflicts Resolved Per Week</p>
            <div className="space-y-2">
              {weeklyTrends.map((week, i) => (
                <div key={i} className="flex items-center gap-3">
                  <p className="text-xs text-slate-400 w-16 shrink-0">{formatWeek(week.weekStart)}</p>
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#00C58A] rounded-full transition-all"
                      style={{ width: `${Math.min(100, (week.conflictsCount / 8) * 100)}%` }}
                    />
                  </div>
                  <p className="text-xs font-black text-slate-600 w-6 text-right">{week.conflictsCount}</p>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-slate-400 mt-3">
              Higher conflicts resolved = more personalisation applied for your family's constraints.
            </p>
          </div>
        </>
      )}
    </div>
  )
}

const SLOT_ICON = {
  breakfast:   '🌅',
  lunch:       '☀️',
  dinner:      '🌙',
  any:         '💊',
  before_meal: '⏰',
}

function BMIGauge({ bmi, category }) {
  if (!bmi) return (
    <div className="text-xs text-slate-400 italic">Height/weight not recorded</div>
  )
  const meta = BMI_META[category] || BMI_META.normal
  const pct = Math.min(100, Math.max(0, ((bmi - 15) / 20) * 100))
  return (
    <div>
      <div className="flex items-end justify-between mb-1">
        <span className={`text-2xl font-black ${meta.color}`}>{bmi}</span>
        <span className="text-xs text-slate-400">kg/m²</span>
      </div>
      <div className="h-2 bg-slate-100 rounded-full overflow-hidden mb-1">
        <div
          className={`h-full rounded-full transition-all ${meta.bar}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex items-center justify-between">
        <span className={`text-xs font-bold ${meta.color}`}>{meta.label}</span>
        <span className="text-xs text-slate-400">{meta.range} (Indian)</span>
      </div>
      <p className="text-[10px] text-slate-400 mt-0.5">ICMR Asian BMI cut-offs — DGI_2024 Page 63</p>
    </div>
  )
}

function HarmonyRingMini({ score }) {
  const R    = 40
  const circ = 2 * Math.PI * R
  const safe = Math.min(Math.max(score || 0, 0), 100)
  const fill = (safe / 100) * circ
  const color = safe >= 80 ? '#00C58A' : safe >= 60 ? '#F59E0B' : '#EF4444'
  const tier  = safe >= 90 ? 'Excellent' : safe >= 75 ? 'Good' : safe >= 60 ? 'Moderate' : 'Challenging'
  return (
    <div className="flex items-center gap-5">
      <div className="relative w-24 h-24 shrink-0">
        <svg width="96" height="96" viewBox="0 0 96 96" className="absolute inset-0">
          <circle cx="48" cy="48" r={R} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="8"/>
          <circle cx="48" cy="48" r={R} fill="none" stroke={color} strokeWidth="8"
            strokeDasharray={`${fill} ${circ}`} strokeLinecap="round"
            transform="rotate(-90 48 48)"
            style={{transition:'stroke-dasharray 1.2s cubic-bezier(0.34,1.56,0.64,1)'}}/>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-black text-2xl leading-none text-white">{safe}</span>
          <span className="text-[9px] text-white/60 font-semibold">/100</span>
        </div>
      </div>
      <div>
        <p className="text-white font-black text-lg">{tier}</p>
        <p className="text-white/60 text-xs mt-0.5">Family Harmony Score</p>
        <p className="text-white/40 text-[10px] mt-1">Computed by deterministic engine<br/>from resolved constraints</p>
      </div>
    </div>
  )
}

function MemberCard({ m }) {
  const [open, setOpen] = useState(false)
  const gaps = m.nutritionalGaps || []
  const meds = m.medSlots || []
  const conditions = m.health_conditions || []
  const hasGaps = gaps.length > 0
  const hasMeds = meds.length > 0

  return (
    <div className={glass}>
      <button
        className="w-full p-5 flex items-center justify-between"
        onClick={() => setOpen(o => !o)}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#00C58A]/15 flex items-center justify-center">
            <span className="text-lg">{m.gender === 'female' ? '👩' : m.gender === 'male' ? '👨' : '🧑'}</span>
          </div>
          <div className="text-left">
            <p className="font-black text-slate-800 text-sm">{m.name}</p>
            <p className="text-xs text-slate-400">{m.age}y · {(m.dietary_type || '').replace(/_/g,' ')}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hasGaps && (
            <span className="w-5 h-5 rounded-full bg-amber-100 flex items-center justify-center">
              <span className="text-[10px] font-black text-amber-600">{gaps.length}</span>
            </span>
          )}
          {hasMeds && <Pill size={14} className="text-purple-400"/>}
          {open ? <ChevronUp size={16} className="text-slate-400"/> : <ChevronDown size={16} className="text-slate-400"/>}
        </div>
      </button>

      {open && (
        <div className="px-5 pb-5 space-y-5 border-t border-white/30 pt-4">

          {m.kcal && (
            <div className="bg-[#00C58A]/10 rounded-2xl p-4">
              <p className="text-[10px] font-black text-[#00956A] uppercase tracking-wide mb-2">ICMR-NIN Daily Target</p>
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2">
                  <Flame size={16} className="text-[#00C58A]"/>
                  <div>
                    <p className="text-lg font-black text-slate-800">{m.kcal.toLocaleString('en-IN')}</p>
                    <p className="text-[10px] text-slate-400">kcal / day</p>
                  </div>
                </div>
                {m.proteinG && (
                  <div className="flex items-center gap-2">
                    <Activity size={16} className="text-purple-400"/>
                    <div>
                      <p className="text-lg font-black text-slate-800">{m.proteinG}g</p>
                      <p className="text-[10px] text-slate-400">protein / day</p>
                    </div>
                  </div>
                )}
              </div>
              <p className="text-[10px] text-slate-400 mt-2">Source: ICMR-NIN Table 1.6 DGI_2024 + activity level</p>
            </div>
          )}

          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wide mb-3">Body Mass Index</p>
            <BMIGauge bmi={m.bmi} category={m.bmiCategory}/>
          </div>

          {conditions.length > 0 && (
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wide mb-2">Active Conditions</p>
              <div className="flex flex-wrap gap-2">
                {conditions.map(c => (
                  <span key={c} className="px-3 py-1.5 rounded-full bg-red-50 text-red-600 border border-red-100 text-xs font-bold">
                    {c.replace(/_/g,' ')}
                  </span>
                ))}
              </div>
            </div>
          )}

          {gaps.length > 0 && (
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wide mb-3">Nutritional Risk Flags</p>
              <div className="space-y-2.5">
                {gaps.map((gap, i) => {
                  const rc = RISK_COLOR[gap.risk] || RISK_COLOR.medium
                  return (
                    <div key={i} className={`border rounded-2xl p-3.5 ${rc.badge}`}>
                      <div className="flex items-center gap-2 mb-1.5">
                        <div className={`w-2 h-2 rounded-full shrink-0 ${rc.dot}`}/>
                        <p className="font-black text-sm">{gap.nutrient}</p>
                        <span className={`ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full border ${rc.badge}`}>
                          {rc.label}
                        </span>
                      </div>
                      <p className="text-[11px] opacity-80 leading-relaxed mb-1">{gap.note}</p>
                      <p className="text-[11px] font-semibold">💡 {gap.action}</p>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {meds.length > 0 && (
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wide mb-3">Medication Schedule</p>
              <div className="space-y-2">
                {meds.map((med, i) => (
                  <div key={i} className="flex items-center gap-3 bg-purple-50/80 border border-purple-100 rounded-2xl px-4 py-3">
                    <span className="text-lg shrink-0">{SLOT_ICON[med.slot]}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-purple-800 truncate">{med.medication}</p>
                      <p className="text-[10px] text-purple-500 capitalize">{med.slot.replace(/_/g,' ')} slot</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {gaps.length === 0 && conditions.length === 0 && (
            <div className="flex items-center gap-3 bg-green-50 border border-green-100 rounded-2xl px-4 py-3.5">
              <Shield size={20} className="text-[#00C58A] shrink-0"/>
              <div>
                <p className="text-sm font-black text-green-800">All clear</p>
                <p className="text-xs text-green-600">No active conditions or nutritional risk flags</p>
              </div>
            </div>
          )}

        </div>
      )}
    </div>
  )
}

const ICMR_TARGETS = { calories: 2000, protein_g: 60, carbs_g: 300, fat_g: 65 }

const DRUG_RULES = {
  metformin:      { color: 'blue',   rule: 'Must take WITH food. No high-sugar meals in same slot.' },
  glycomet:       { color: 'blue',   rule: 'Must take WITH food. No high-sugar meals in same slot.' },
  iron:           { color: 'red',    rule: 'Avoid dairy/tea 2 hrs before & after. Pair with Vitamin C.' },
  ferrous:        { color: 'red',    rule: 'Avoid dairy/tea 2 hrs before & after. Pair with Vitamin C.' },
  levothyroxine:  { color: 'amber',  rule: '30–60 min BEFORE first meal. No soy/dairy at breakfast.' },
  eltroxin:       { color: 'amber',  rule: '30–60 min BEFORE first meal. No soy/dairy at breakfast.' },
  thyronorm:      { color: 'amber',  rule: '30–60 min BEFORE first meal. No soy/dairy at breakfast.' },
  warfarin:       { color: 'purple', rule: 'Consistent Vitamin K weekly. No sudden leafy-green spikes.' },
  amlodipine:     { color: 'green',  rule: 'ZERO grapefruit. Reinforced salt restriction.' },
}

const DRUG_COLORS = {
  blue:   { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700', label: 'text-blue-600' },
  red:    { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700', label: 'text-red-600' },
  amber:  { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700', label: 'text-amber-600' },
  purple: { bg: 'bg-purple-50', border: 'border-purple-200', text: 'text-purple-700', label: 'text-purple-600' },
  green:  { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-700', label: 'text-green-600' },
}

function NutritionalDebtLedger({ memberInsights, nutritionLogs }) {
  const nutrients = [
    { key: 'calories', label: 'Calories', unit: 'kcal', target: ICMR_TARGETS.calories, color: 'bg-amber-400' },
    { key: 'protein_g', label: 'Protein', unit: 'g', target: ICMR_TARGETS.protein_g, color: 'bg-blue-500' },
    { key: 'carbs_g', label: 'Carbs', unit: 'g', target: ICMR_TARGETS.carbs_g, color: 'bg-green-500' },
    { key: 'fat_g', label: 'Fat', unit: 'g', target: ICMR_TARGETS.fat_g, color: 'bg-purple-500' },
  ]

  return (
    <div className={glass + ' p-5'}>
      <div className="flex items-center gap-2 mb-1">
        <span className="text-lg">📊</span>
        <h2 className="font-black text-slate-800 text-base">Nutritional Debt Ledger</h2>
      </div>
      <p className="text-xs text-slate-400 mb-5">Today's actual intake vs ICMR-NIN daily targets</p>

      {memberInsights.map(m => {
        const logs = nutritionLogs.filter(l => l.member_id === m.id)
        const totals = logs.reduce((acc, l) => ({
          calories: acc.calories + (l.calories || 0),
          protein_g: acc.protein_g + (Number(l.protein_g) || 0),
          carbs_g: acc.carbs_g + (Number(l.carbs_g) || 0),
          fat_g: acc.fat_g + (Number(l.fat_g) || 0),
        }), { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 })

        return (
          <div key={m.id} className="mb-5">
            <p className="font-bold text-slate-700 text-sm mb-3">{m.name}</p>
            {nutrients.map(n => {
              const actual = Math.round(totals[n.key] || 0)
              const target = m.kcal && n.key === 'calories' ? m.kcal : n.target
              const pct = Math.min(100, Math.round((actual / target) * 100))
              const isDeficit = pct < 70
              return (
                <div key={n.key} className="mb-2.5">
                  <div className="flex justify-between mb-1">
                    <span className="text-xs text-slate-500">{n.label}</span>
                    <span className={`text-xs font-bold ${isDeficit ? 'text-red-500' : 'text-green-600'}`}>
                      {actual}{n.unit} / {target}{n.unit} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full transition-all duration-500 ${isDeficit ? 'bg-red-400' : n.color}`}
                      style={{ width: `${pct}%` }}/>
                  </div>
                  {isDeficit && <p className="text-[10px] text-red-500 mt-0.5">Deficit — {target - actual}{n.unit} remaining today</p>}
                </div>
              )
            })}
          </div>
        )
      })}

      {nutritionLogs.length === 0 && (
        <p className="text-slate-400 text-sm text-center py-4">No meals logged today. Log a meal below to see your nutritional status.</p>
      )}
    </div>
  )
}

function MedicationGuardrailTimeline({ memberInsights }) {
  const memberMeds = memberInsights.filter(m => {
    const medText = (m.medSlots || []).map(s => s.medication).join(' ')
    return medText.trim().length > 0
  })
  if (memberMeds.length === 0) return null

  return (
    <div className={glass + ' p-5'}>
      <div className="flex items-center gap-2 mb-1">
        <Pill size={18} className="text-purple-500"/>
        <h2 className="font-black text-slate-800 text-base">Medication Guardrail Timeline</h2>
      </div>
      <p className="text-xs text-slate-400 mb-5">Hardcoded drug-food interaction rules (deterministic, not AI)</p>

      {memberMeds.map(m => {
        const medText = (m.medSlots || []).map(s => s.medication).join(' ').toLowerCase()
        const matched = Object.entries(DRUG_RULES).filter(([drug]) => medText.includes(drug))

        return (
          <div key={m.id} className="mb-5">
            <p className="font-bold text-slate-700 text-sm mb-2">{m.name}</p>
            <p className="text-slate-400 text-[10px] mb-2">Medications: {(m.medSlots || []).map(s => s.medication).join(', ')}</p>
            {matched.length === 0 && <p className="text-slate-400 text-xs">No known drug-food interactions detected.</p>}
            {matched.map(([drug, info]) => {
              const dc = DRUG_COLORS[info.color] || DRUG_COLORS.blue
              return (
                <div key={drug} className={`${dc.bg} border ${dc.border} rounded-2xl p-3 mb-2 flex items-start gap-2.5`}>
                  <AlertTriangle size={14} className={`${dc.label} mt-0.5 shrink-0`}/>
                  <div>
                    <p className={`${dc.label} font-black text-xs capitalize`}>{drug}</p>
                    <p className="text-slate-600 text-xs mt-0.5">{info.rule}</p>
                  </div>
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

function NutritionalShadowWarning({ memberInsights }) {
  const shadows = []
  const adults = memberInsights.filter(m => parseInt(m.age) >= 18)
  const children = memberInsights.filter(m => parseInt(m.age) < 18)

  adults.forEach(adult => {
    const conditions = adult.health_conditions || []
    if (conditions.includes('diabetes_type_2') || conditions.includes('diabetes') || conditions.includes('diabetes_type_1')) {
      children.forEach(child => {
        shadows.push({ adult: adult.name, child: child.name, risk: 'Type 2 Diabetes', tip: `Meals calibrated to lower-GI options preemptively for ${child.name}` })
      })
    }
    if (conditions.includes('hypertension')) {
      children.forEach(child => {
        shadows.push({ adult: adult.name, child: child.name, risk: 'Hypertension', tip: `Salt moderated in base dishes — protective for ${child.name} long-term` })
      })
    }
  })

  if (shadows.length === 0) return null

  return (
    <div className="bg-red-50/70 backdrop-blur-xl border border-red-200 rounded-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.05)] p-5">
      <div className="flex items-center gap-2 mb-1">
        <span className="text-lg">🧬</span>
        <h2 className="font-black text-slate-800 text-base">Nutritional Shadow Warning</h2>
      </div>
      <p className="text-xs text-slate-400 mb-4">Family genetic risk patterns detected. NutriNext preemptively adjusts children's meals.</p>
      {shadows.map((s, i) => (
        <div key={i} className="bg-red-100/60 border border-red-200 rounded-2xl p-3.5 mb-2">
          <p className="text-red-700 font-bold text-xs">🔗 {s.adult} has {s.risk} → {s.child} is at genetic risk</p>
          <p className="text-slate-600 text-xs mt-1">✅ {s.tip}</p>
        </div>
      ))}
    </div>
  )
}

function MealLogForm({ memberInsights, onLogged }) {
  const [newLog, setNewLog] = useState({ member_id: '', food_description: '', calories: '', protein_g: '', carbs_g: '', fat_g: '', meal_type: 'lunch' })
  const [logError, setLogError] = useState('')
  const [logSuccess, setLogSuccess] = useState('')

  useEffect(() => {
    if (memberInsights.length > 0 && !newLog.member_id) setNewLog(l => ({ ...l, member_id: memberInsights[0].id }))
  }, [memberInsights])

  async function logMeal(e) {
    e.preventDefault()
    setLogError(''); setLogSuccess('')
    if (!newLog.member_id || !newLog.food_description) { setLogError('Select member and enter food description'); return }
    const res = await apiFetch('/api/nutrition-logs', { method: 'POST', body: JSON.stringify(newLog) })
    if (res.ok) {
      setLogSuccess('Meal logged!')
      setNewLog(l => ({ ...l, food_description: '', calories: '', protein_g: '', carbs_g: '', fat_g: '' }))
      if (onLogged) onLogged()
    } else {
      const d = await res.json()
      setLogError(d.error || 'Failed to log')
    }
  }

  return (
    <div className={glass + ' p-5'}>
      <div className="flex items-center gap-2 mb-4">
        <span className="text-lg">🍽️</span>
        <h2 className="font-black text-slate-800 text-base">Log Today's Meal</h2>
      </div>
      <form onSubmit={logMeal} className="space-y-3">
        <select value={newLog.member_id} onChange={e => setNewLog(l => ({ ...l, member_id: e.target.value }))}
          className="w-full px-4 py-3 rounded-2xl border border-white/50 bg-white/60 text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C58A]/40">
          <option value="">Select member</option>
          {memberInsights.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <select value={newLog.meal_type} onChange={e => setNewLog(l => ({ ...l, meal_type: e.target.value }))}
          className="w-full px-4 py-3 rounded-2xl border border-white/50 bg-white/60 text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C58A]/40">
          {['breakfast','lunch','dinner','snack'].map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        <input placeholder="Food description (e.g. Rajma Chawal, 1 plate)" value={newLog.food_description}
          onChange={e => setNewLog(l => ({ ...l, food_description: e.target.value }))}
          className="w-full px-4 py-3 rounded-2xl border border-white/50 bg-white/60 text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C58A]/40"/>
        <div className="grid grid-cols-4 gap-2">
          {[['calories','Kcal'],['protein_g','Protein(g)'],['carbs_g','Carbs(g)'],['fat_g','Fat(g)']].map(([k, lbl]) => (
            <input key={k} placeholder={lbl} type="number" value={newLog[k]}
              onChange={e => setNewLog(l => ({ ...l, [k]: e.target.value }))}
              className="px-3 py-2.5 rounded-xl border border-white/50 bg-white/60 text-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-[#00C58A]/40"/>
          ))}
        </div>
        {logError && <p className="text-red-500 text-xs">{logError}</p>}
        {logSuccess && <p className="text-green-600 text-xs font-bold">{logSuccess}</p>}
        <button type="submit"
          className="w-full py-3 rounded-2xl bg-gradient-to-br from-[#00C58A] to-[#00A572] text-white font-bold text-sm">
          Log Meal
        </button>
      </form>
    </div>
  )
}

export default function ClinicalInsightsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [data,    setData]    = useState(null)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState('')
  const [nutritionLogs, setNutritionLogs] = useState([])

  useEffect(() => { if (user) load() }, [user])

  async function loadNutritionLogs() {
    try {
      const res = await apiFetch('/api/nutrition-logs')
      if (res.ok) { const d = await res.json(); setNutritionLogs(d.logs || []) }
    } catch (_) {}
  }

  async function load() {
    setLoading(true); setError('')
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.access_token) throw new Error('Session expired — please sign in again')
      const res = await fetch('/api/health/insights', {
        headers: { Authorization: `Bearer ${session.access_token}` }
      })
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      setData(json)
      loadNutritionLogs()
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center"><Bg/>
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="animate-spin text-[#00C58A]" size={32}/>
        <p className="text-slate-500 text-sm font-medium">Loading clinical data...</p>
      </div>
    </div>
  )

  if (error) return (
    <div className="min-h-screen flex items-center justify-center p-6"><Bg/>
      <div className={`${glass} p-8 max-w-sm w-full text-center`}>
        <AlertTriangle className="mx-auto mb-3 text-red-400" size={32}/>
        <p className="text-slate-700 font-semibold text-sm">{error}</p>
        <button onClick={load} className="mt-4 text-[#00C58A] font-bold text-sm">Retry</button>
      </div>
    </div>
  )

  const { memberInsights = [], harmonyScore, harmonyBreakdown, hasPlan, weekStart, conflictsResolved = [], weeklyTrends = [] } = data || {}
  const totalGaps  = memberInsights.reduce((s, m) => s + (m.nutritionalGaps || []).length, 0)
  const highRisk   = memberInsights.reduce((s, m) => s + (m.nutritionalGaps || []).filter(g => g.risk === 'high').length, 0)
  const withMeds   = memberInsights.filter(m => (m.medSlots || []).length > 0).length

  return (
    <div className="min-h-screen pb-28"><Bg/>
      <div className="max-w-2xl mx-auto px-4 pt-6 space-y-4">

        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/dashboard')}
            className="w-9 h-9 rounded-2xl bg-white/60 border border-white/50 flex items-center justify-center">
            <ChevronDown size={18} className="text-slate-500 rotate-90"/>
          </button>
          <div>
            <h1 className="text-xl font-black text-slate-800">Clinical Insights</h1>
            <p className="text-xs text-slate-400">ICMR-NIN evidence-based analysis{weekStart ? ` · Week of ${weekStart}` : ''}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Members', value: memberInsights.length, icon: '👨‍👩‍👧', color: 'text-[#00C58A]' },
            { label: 'Risk Flags', value: totalGaps, icon: '⚠️', color: highRisk > 0 ? 'text-red-500' : 'text-amber-500' },
            { label: 'On Meds', value: withMeds, icon: '💊', color: 'text-purple-500' },
          ].map(({ label, value, icon, color }) => (
            <div key={label} className={`${glass} p-4 text-center`}>
              <p className="text-2xl mb-1">{icon}</p>
              <p className={`text-2xl font-black ${color}`}>{value}</p>
              <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide mt-0.5">{label}</p>
            </div>
          ))}
        </div>

        {hasPlan && harmonyScore !== null ? (
          <div className={`${glassDark} p-6`}>
            <HarmonyRingMini score={harmonyScore}/>
            {harmonyBreakdown?.deductions?.length > 0 && (
              <div className="mt-4 pt-4 border-t border-white/10 space-y-2">
                <p className="text-[10px] font-black text-white/40 uppercase tracking-wide">Score Breakdown</p>
                {harmonyBreakdown.deductions.map((d, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs text-red-400">
                    <span className="shrink-0 font-black">−{d.points}</span>
                    <span className="text-white/50">{d.reason}</span>
                  </div>
                ))}
                {(harmonyBreakdown.additions || []).map((a, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs text-green-400">
                    <span className="shrink-0 font-black">+{a.points}</span>
                    <span className="text-white/50">{a.reason}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className={`${glass} p-6 text-center`}>
            <Shield size={32} className="text-slate-200 mx-auto mb-3"/>
            <p className="text-slate-600 font-bold text-sm">No meal plan generated yet</p>
            <p className="text-slate-400 text-xs mt-1">Generate a plan to unlock Harmony Score analysis</p>
            <button onClick={() => navigate('/meal-plan')}
              className="mt-4 text-sm font-black text-[#00C58A] flex items-center gap-1 mx-auto">
              Generate Plan →
            </button>
          </div>
        )}

        {conflictsResolved.length > 0 && (
          <div className={glass + ' p-5'}>
            <p className="text-[10px] font-black text-[#00C58A] uppercase tracking-wide mb-3">
              ✅ Conflicts Resolved This Week ({conflictsResolved.length})
            </p>
            <div className="space-y-1.5">
              {conflictsResolved.map((c, i) => (
                <div key={i} className="flex items-start gap-2 text-xs text-slate-600">
                  <CheckCircle2 size={13} className="text-[#00C58A] mt-0.5 shrink-0"/>
                  <span>{c}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <p className="text-sm font-black text-slate-700 mb-3 px-1">Member Health Analysis</p>
          <div className="space-y-3">
            {memberInsights.map(m => <MemberCard key={m.id} m={m}/>)}
          </div>
        </div>

        <NutritionalShadowWarning memberInsights={memberInsights}/>
        <MedicationGuardrailTimeline memberInsights={memberInsights}/>

        <MealLogForm memberInsights={memberInsights} onLogged={loadNutritionLogs}/>
        <NutritionalDebtLedger memberInsights={memberInsights} nutritionLogs={nutritionLogs}/>

        <div className={`${glass} p-4 flex gap-3`}>
          <span className="text-lg">📷</span>
          <div className="flex-1">
            <p className="text-xs font-bold text-slate-700 mb-1">Scan Your Food</p>
            <p className="text-xs text-slate-400 mb-2">Use AI vision to detect food and estimate nutrition from a photo.</p>
            <button onClick={() => navigate('/scanner')}
              className="text-xs font-black text-[#00C58A] hover:underline">Open Food Scanner →</button>
          </div>
        </div>

        <TrendsSection weeklyTrends={weeklyTrends} />

        <div className={`${glass} p-5`}>
          <div className="flex items-start gap-3">
            <Info size={16} className="text-[#00C58A] mt-0.5 shrink-0"/>
            <div>
              <p className="text-xs font-black text-slate-700 mb-1">ICMR-NIN Compliance Targets</p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                {[
                  ['Carbs', '50–55% of energy'],
                  ['Protein', '10–15% of energy'],
                  ['Fat', '20–30% of energy'],
                  ['Fibre', '25g per 1000 kcal'],
                  ['Sugar', '< 5% of energy'],
                  ['Millets', '20–30% of cereal'],
                ].map(([k, v]) => (
                  <p key={k} className="text-[10px] text-slate-500">
                    <span className="font-bold text-slate-600">{k}:</span> {v}
                  </p>
                ))}
              </div>
              <p className="text-[10px] text-slate-400 mt-2">Source: DGI_2024 Pages 7, 11 — ICMR-NIN Dietary Guidelines 2024</p>
            </div>
          </div>
        </div>

      </div>
    </div>
  )
}
