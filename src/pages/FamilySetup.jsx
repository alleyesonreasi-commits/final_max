import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import AIProfileChat from '../components/AIProfileChat'

// ─── CONSTANTS ────────────────────────────────────────────────────────────────

const INDIAN_STATES = [
  'Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh',
  'Delhi','Goa','Gujarat','Haryana','Himachal Pradesh','Jharkhand',
  'Karnataka','Kerala','Madhya Pradesh','Maharashtra','Manipur',
  'Meghalaya','Mizoram','Nagaland','Odisha','Punjab','Rajasthan',
  'Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh',
  'Uttarakhand','West Bengal','Jammu & Kashmir','Ladakh',
]

const APPLIANCES = [
  { value: 'gas_stove',       label: 'Gas Stove',       icon: '🔥' },
  { value: 'induction',       label: 'Induction',        icon: '⚡' },
  { value: 'microwave',       label: 'Microwave',        icon: '📦' },
  { value: 'oven_otg',        label: 'Oven / OTG',       icon: '🍞' },
  { value: 'mixer_grinder',   label: 'Mixer-Grinder',    icon: '🌀' },
  { value: 'air_fryer',       label: 'Air Fryer',        icon: '💨' },
  { value: 'pressure_cooker', label: 'Pressure Cooker',  icon: '♨️' },
  { value: 'rice_cooker',     label: 'Rice Cooker',      icon: '🍚' },
]

const HEALTH_CONDITIONS = [
  { value: 'diabetes_type_2',  label: 'Diabetes Type 2'  },
  { value: 'diabetes_type_1',  label: 'Type 1 Diabetes (Insulin-dependent)' },
  { value: 'hypertension',     label: 'Hypertension'      },
  { value: 'anaemia',          label: 'Anaemia'           },
  { value: 'obesity',          label: 'Obesity'           },
  { value: 'high_cholesterol', label: 'High Cholesterol'  },
  { value: 'hypothyroid',      label: 'Hypothyroid'       },
  { value: 'pcos',             label: 'PCOS'              },
  { value: 'kidney_issues',    label: 'Kidney Issues'     },
  { value: 'pregnancy_t1',     label: 'Pregnancy — Trimester 1' },
  { value: 'pregnancy_t2',     label: 'Pregnancy — Trimester 2' },
  { value: 'pregnancy_t3',     label: 'Pregnancy — Trimester 3' },
  { value: 'lactating_0_6m',   label: 'Breastfeeding (0–6 months)' },
  { value: 'lactating_7_12m',  label: 'Breastfeeding (7–12 months)' },
  { value: 'ckd_stage_3a',     label: 'Kidney Disease — Stage 3A' },
  { value: 'ckd_stage_3b',     label: 'Kidney Disease — Stage 3B' },
  { value: 'ckd_stage_4',      label: 'Kidney Disease — Stage 4' },
  { value: 'ckd_stage_5',      label: 'Kidney Disease — Stage 5' },
  { value: 'ckd_dialysis',     label: 'Kidney Disease — Stage 5 Dialysis' },
]

const ALLERGENS = [
  { value: 'peanuts',   label: '🥜 Peanuts'    },
  { value: 'dairy',     label: '🥛 Dairy'      },
  { value: 'gluten',    label: '🌾 Gluten'     },
  { value: 'tree_nuts', label: '🌰 Tree Nuts'  },
  { value: 'shellfish', label: '🦐 Shellfish'  },
  { value: 'soy',       label: '🫘 Soy'        },
  { value: 'eggs',      label: '🥚 Eggs'       },
  { value: 'sesame',    label: '🌿 Sesame'     },
]

const DAYS = [
  { value: 'mon', label: 'Mon' },
  { value: 'tue', label: 'Tue' },
  { value: 'wed', label: 'Wed' },
  { value: 'thu', label: 'Thu' },
  { value: 'fri', label: 'Fri' },
  { value: 'sat', label: 'Sat' },
  { value: 'sun', label: 'Sun' },
]

const NONVEG_TYPES = [
  { value: 'chicken', label: '🍗 Chicken' },
  { value: 'mutton',  label: '🥩 Mutton'  },
  { value: 'fish',    label: '🐟 Fish'    },
  { value: 'eggs',    label: '🥚 Eggs'    },
]

// ─── HELPERS ──────────────────────────────────────────────────────────────────

function toggle(arr, item) {
  return arr.includes(item) ? arr.filter(x => x !== item) : [...arr, item]
}

function getAutoGoal(age) {
  const a = parseInt(age)
  if (!a || a <= 0) return ''
  if (a < 5)  return 'early_childhood_nutrition'
  if (a <= 12) return 'healthy_growth'
  if (a >= 60) return 'senior_nutrition'
  return ''
}

function isGoalLocked(age) {
  const a = parseInt(age)
  return (a > 0 && a < 5) || (a >= 5 && a <= 12)
}

function getGoalOptions(age) {
  const a = parseInt(age)
  const base = [
    { value: 'maintain',         label: 'Maintain Weight'     },
    { value: 'weight_gain',      label: 'Weight Gain'         },
    { value: 'build_muscle',     label: 'Build Muscle'        },
    { value: 'manage_condition', label: 'Manage Condition'    },
    { value: 'no_goal',          label: 'No Specific Goal'    },
  ]
  if (a >= 13 && a <= 17) return base
  if (a >= 60) return [{ value: 'senior_nutrition', label: 'Senior Nutrition' }, { value: 'weight_loss', label: 'Weight Loss' }, ...base]
  return [{ value: 'weight_loss', label: 'Weight Loss' }, ...base]
}

function calcCalories(m) {
  const age = parseInt(m.age)
  const wt  = parseFloat(m.weight_kg)
  const ht  = parseFloat(m.height_cm)
  if (!age || !wt || !ht || !m.activity_level || !m.gender) return null

  let bmr
  if (m.gender === 'male')        bmr = 10 * wt + 6.25 * ht - 5 * age + 5
  else if (m.gender === 'female') bmr = 10 * wt + 6.25 * ht - 5 * age - 161
  else                            bmr = 10 * wt + 6.25 * ht - 5 * age - 78

  const mult = { sedentary: 1.2, lightly_active: 1.375, moderately_active: 1.55, very_active: 1.725 }
  const tdee = bmr * (mult[m.activity_level] || 1.2)

  const pace = m.goal_pace
  if (m.primary_goal === 'weight_loss') {
    const deficit = pace === 'slow' ? 250 : pace === 'moderate' ? 500 : 400
    return Math.round(tdee - deficit)
  }
  if (m.primary_goal === 'weight_gain') {
    const surplus = pace === 'slow' ? 250 : pace === 'moderate' ? 500 : 400
    return Math.round(tdee + surplus)
  }
  if (m.primary_goal === 'build_muscle') return Math.round(tdee + 300)
  return Math.round(tdee)
}

function makeMember() {
  return {
    name: '', age: '', gender: '', height_cm: '', weight_kg: '',
    activity_level: '', primary_goal: '', goal_pace: '',
    health_conditions: [], dietary_type: '',
    occasional_nonveg_days: [], occasional_nonveg_types: [],
    religious_cultural_rules: 'none', spice_tolerance: '',
    allergies: [], ingredient_dislikes: [],
    fasting_baseline: 'no_fasting', fasting_days: [],
    ekadashi: false, festival_fasting_alerts: true, tiffin_needed: 'no',
    medications: '',
  }
}

// ─── SHARED UI ────────────────────────────────────────────────────────────────

function FieldLabel({ children, optional }) {
  return (
    <p className="text-sm font-medium text-gray-700 mb-2">
      {children}
      {optional && <span className="ml-1 text-xs font-normal text-gray-400">(optional)</span>}
    </p>
  )
}

function Chips({ options, selected, onChange, multi = true }) {
  const safeSelected = selected ?? (multi ? [] : '')
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(o => {
        const on = multi ? safeSelected.includes(o.value) : safeSelected === o.value
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => multi ? onChange(toggle(safeSelected, o.value)) : onChange(o.value)}
            className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition-all duration-150 select-none ${
              on ? 'bg-green-600 text-white shadow-sm' : 'bg-gray-100 text-gray-600 hover:bg-green-50 hover:text-green-700'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

function TextInput({ label, type = 'text', value, onChange, placeholder, optional }) {
  return (
    <div>
      <FieldLabel optional={optional}>{label}</FieldLabel>
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        min={type === 'number' ? 0 : undefined}
        className="w-full px-4 py-3 border border-gray-200 rounded-xl text-gray-800 placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent transition text-sm"
      />
    </div>
  )
}

function Toggle({ label, description, value, onChange }) {
  return (
    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
      <div>
        <p className="text-sm font-medium text-gray-700">{label}</p>
        {description && <p className="text-xs text-gray-400 mt-0.5">{description}</p>}
      </div>
      <button
        type="button"
        onClick={() => onChange(!value)}
        className={`relative w-10 h-6 rounded-full transition-colors duration-200 focus:outline-none ${value ? 'bg-green-500' : 'bg-gray-200'}`}
      >
        <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200 ${value ? 'translate-x-4' : 'translate-x-0.5'}`} />
      </button>
    </div>
  )
}

function Divider({ label }) {
  return (
    <div className="flex items-center gap-3 my-5">
      <div className="flex-1 h-px bg-gray-100" />
      <span className="text-xs font-semibold text-gray-400 uppercase tracking-widest">{label}</span>
      <div className="flex-1 h-px bg-gray-100" />
    </div>
  )
}

// ─── WIZARD SHELL ─────────────────────────────────────────────────────────────

function Shell({ currentStep, totalSteps, title, subtitle, children, onNext, onBack, nextLabel = 'Continue →', nextDisabled = false, loading = false }) {
  const pct = totalSteps > 0 ? Math.round((currentStep / totalSteps) * 100) : 0

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-emerald-50 flex flex-col">
      <div className="h-0.5 bg-gray-100 fixed top-0 left-0 right-0 z-10">
        <div className="h-full bg-green-500 transition-all duration-700 ease-out" style={{ width: `${pct}%` }} />
      </div>

      <div className="flex-1 flex items-start justify-center px-4 md:px-8 pt-10 pb-16">
        <div className="w-full max-w-lg md:max-w-2xl lg:max-w-3xl xl:max-w-4xl">
          <div className="flex items-center justify-between mb-4 px-1">
            <span className="text-xs text-gray-400 font-medium">Step {currentStep} of {totalSteps}</span>
            <span className="text-xs font-semibold text-green-600">{pct}% complete</span>
          </div>

          <div className="bg-white rounded-3xl shadow-xl shadow-gray-200/50 overflow-hidden">
            <div className="px-8 pt-8">
              <h2 className="text-2xl font-bold text-gray-800 tracking-tight leading-tight">{title}</h2>
              {subtitle && <p className="text-sm text-gray-400 mt-1.5">{subtitle}</p>}
            </div>

            <div className="px-8 pt-6 pb-2">{children}</div>

            <div className="px-8 pb-8 pt-6 flex gap-3">
              {onBack && (
                <button type="button" onClick={onBack}
                  className="px-5 py-3 text-sm font-medium text-gray-500 border border-gray-200 rounded-xl hover:bg-gray-50 transition shrink-0">
                  ← Back
                </button>
              )}
              <button type="button" onClick={onNext} disabled={nextDisabled || loading}
                className="flex-1 py-3 text-sm font-semibold bg-green-600 hover:bg-green-700 active:bg-green-800 disabled:bg-green-100 disabled:text-green-300 disabled:cursor-not-allowed text-white rounded-xl transition flex items-center justify-center gap-2">
                {loading ? (
                  <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Saving profile...</>
                ) : nextLabel}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── MODE SELECTION ───────────────────────────────────────────────────────────

function ModeSelect({ onSelectForm, onSelectAI }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-emerald-50 flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-md md:max-w-lg lg:max-w-xl">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-green-600 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4 shadow-lg shadow-green-200">
            🥗
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-800 tracking-tight">Set up your family profile</h1>
          <p className="text-gray-400 text-sm md:text-base mt-1.5">Choose how you'd like to get started</p>
        </div>

        <div className="space-y-3 md:grid md:grid-cols-2 md:gap-4 md:space-y-0">
          {/* AI Option */}
          <button onClick={onSelectAI}
            className="w-full bg-white border-2 border-green-500 rounded-2xl p-5 text-left hover:bg-green-50 transition-all group shadow-sm">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center text-2xl group-hover:bg-green-200 transition shrink-0">
                🤖
              </div>
              <div className="flex-1">
                <p className="font-semibold text-gray-800">Talk to AI Assistant</p>
                <p className="text-sm text-gray-500 mt-0.5 leading-relaxed">
                  Speak or type in any Indian language. Our AI asks questions and fills your profile automatically.
                </p>
                <span className="inline-block mt-2 text-xs font-semibold text-green-700 bg-green-100 px-2.5 py-0.5 rounded-full">
                  ✨ Recommended
                </span>
              </div>
            </div>
          </button>

          {/* Form Option */}
          <button onClick={onSelectForm}
            className="w-full bg-white border border-gray-200 rounded-2xl p-5 text-left hover:bg-gray-50 transition-all group shadow-sm">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-gray-100 rounded-xl flex items-center justify-center text-2xl group-hover:bg-gray-200 transition shrink-0">
                📝
              </div>
              <div className="flex-1">
                <p className="font-semibold text-gray-800">Fill the Form</p>
                <p className="text-sm text-gray-500 mt-0.5 leading-relaxed">
                  Step-by-step wizard. More control over every field. Takes 3–5 minutes.
                </p>
              </div>
            </div>
          </button>
        </div>

        <p className="text-center text-xs text-gray-400 mt-6">
          You can always edit your profile later from the Profile section.
        </p>
      </div>
    </div>
  )
}

// ─── STEP 1: WELCOME ──────────────────────────────────────────────────────────

function StepWelcome({ count, onCountChange, onNext, total }) {
  return (
    <Shell currentStep={1} totalSteps={total} title="Meet your family 👨‍👩‍👧‍👦"
      subtitle="We'll build personalised nutrition profiles for every member."
      onNext={onNext} nextLabel="Let's Begin →" nextDisabled={!count}>
      <FieldLabel>How many people are in your family?</FieldLabel>
      <div className="grid grid-cols-4 md:grid-cols-8 gap-3 mt-1">
        {[1,2,3,4,5,6,7,8].map(n => (
          <button key={n} type="button" onClick={() => onCountChange(n)}
            className={`py-5 rounded-2xl text-2xl font-bold transition-all duration-150 ${
              count === n ? 'bg-green-600 text-white shadow-lg shadow-green-200 scale-105' : 'bg-gray-50 text-gray-600 hover:bg-green-50 border border-gray-100'
            }`}>
            {n}
          </button>
        ))}
      </div>
      {count > 0 && (
        <div className="mt-5 px-4 py-3 bg-green-50 rounded-2xl text-sm text-green-800">
          ✨ We'll create profiles for all <strong>{count} {count === 1 ? 'person' : 'people'}</strong> — meal plans, calorie targets, and health insights will be personalised for each.
        </div>
      )}
      <p className="text-xs text-gray-400 text-center mt-4">You can always add or remove members from your Profile page.</p>
    </Shell>
  )
}

// ─── STEP 2: FAMILY BASICS ────────────────────────────────────────────────────

function StepFamilyBasics({ data, onChange, onNext, onBack, total }) {
  const ok = data.state_region && data.household_dietary_baseline && data.meals_per_day && data.cooking_skill_level
  const set = (field, val) => onChange({ ...data, [field]: val })

  return (
    <Shell currentStep={2} totalSteps={total} title="Your household" subtitle="These apply to everyone — you can override per member next."
      onNext={onNext} onBack={onBack} nextDisabled={!ok}>
      <div className="space-y-6">
        <div>
          <FieldLabel>Which state are you in?</FieldLabel>
          <select value={data.state_region} onChange={e => set('state_region', e.target.value)}
            className="w-full px-4 py-3 border border-gray-200 rounded-xl text-gray-800 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-400">
            <option value="">Select state...</option>
            {INDIAN_STATES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <div>
          <FieldLabel>App language</FieldLabel>
          <Chips multi={false} selected={data.language_preference}
            onChange={v => set('language_preference', v)}
            options={[
              { value: 'English', label: 'English' },
              { value: 'Hindi', label: 'हिन्दी Hindi' },
              { value: 'Bengali', label: 'বাংলা Bengali' },
              { value: 'Tamil', label: 'தமிழ் Tamil' },
              { value: 'Telugu', label: 'తెలుగు Telugu' },
              { value: 'Marathi', label: 'मराठी Marathi' },
              { value: 'Gujarati', label: 'ગુજરાતી Gujarati' },
              { value: 'Kannada', label: 'ಕನ್ನಡ Kannada' },
              { value: 'Malayalam', label: 'മലയാളം Malayalam' },
              { value: 'Punjabi', label: 'ਪੰਜਾਬੀ Punjabi' },
              { value: 'Odia', label: 'ଓଡ଼ିଆ Odia' },
            ]} />
        </div>

        <div>
          <FieldLabel>Household dietary baseline</FieldLabel>
          <Chips multi={false} selected={data.household_dietary_baseline}
            onChange={v => set('household_dietary_baseline', v)}
            options={[
              { value: 'strictly_veg',   label: '🥦 Strictly Veg' },
              { value: 'veg_with_eggs',  label: '🥚 Veg + Eggs'   },
              { value: 'non_veg',        label: '🍗 Non-Veg'      },
              { value: 'mixed',          label: '🍽️ Mixed'         },
            ]} />
        </div>

        <div>
          <FieldLabel>Meals per day</FieldLabel>
          <Chips multi={false} selected={data.meals_per_day}
            onChange={v => set('meals_per_day', v)}
            options={[
              { value: '2_meals',        label: '2 Meals'           },
              { value: '3_meals',        label: '3 Meals'           },
              { value: '3_meals_snacks', label: '3 Meals + Snacks'  },
            ]} />
        </div>

        <div>
          <FieldLabel>Cooking skill</FieldLabel>
          <Chips multi={false} selected={data.cooking_skill_level}
            onChange={v => set('cooking_skill_level', v)}
            options={[
              { value: 'beginner',     label: '🌱 Beginner'     },
              { value: 'intermediate', label: '🍳 Intermediate' },
              { value: 'experienced',  label: '👨‍🍳 Experienced' },
            ]} />
        </div>
      </div>
    </Shell>
  )
}

// ─── STEP 3: APPLIANCES ───────────────────────────────────────────────────────

function StepAppliances({ data, onChange, onNext, onBack, current, total }) {
  return (
    <Shell currentStep={current} totalSteps={total} title="Kitchen appliances" subtitle="We'll only suggest recipes you can actually make at home."
      onNext={onNext} onBack={onBack}>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        {APPLIANCES.map(ap => {
          const on = data.appliances.includes(ap.value)
          return (
            <button key={ap.value} type="button"
              onClick={() => onChange({ ...data, appliances: toggle(data.appliances, ap.value) })}
              className={`flex items-center gap-3 px-4 py-3.5 rounded-xl text-sm font-medium text-left transition-all ${
                on ? 'bg-green-600 text-white shadow-sm' : 'bg-gray-50 text-gray-700 border border-gray-100 hover:border-green-200 hover:bg-green-50'
              }`}>
              <span className="text-xl shrink-0">{ap.icon}</span>
              <span className="flex-1">{ap.label}</span>
              {on && <span className="text-xs shrink-0">✓</span>}
            </button>
          )
        })}
      </div>
      <p className="text-xs text-gray-400 text-center mt-5">Select all that apply. You can skip this if unsure.</p>
    </Shell>
  )
}

// ─── STEP 4+N: MEMBER FORM ────────────────────────────────────────────────────

function StepMember({ idx, data, onChange, onNext, onBack, totalMembers, current, total }) {
  const [dislikeInput, setDislikeInput] = useState('')
  const set = (field, val) => onChange({ ...data, [field]: val })

  const autoGoal   = getAutoGoal(data.age)
  const goalLocked = isGoalLocked(data.age)
  const goalOpts   = getGoalOptions(data.age)
  const calories   = calcCalories(data)
  const isOccNV    = data.dietary_type === 'occasional_nonveg'
  const showPace   = data.primary_goal === 'weight_loss' || data.primary_goal === 'weight_gain'
  const showFDays  = data.fasting_baseline === 'weekly_fasting'

  const handleAgeChange = val => {
    const auto = getAutoGoal(val)
    onChange({ ...data, age: val, primary_goal: auto || data.primary_goal })
  }

  const addDislike = () => {
    const t = dislikeInput.trim()
    if (!t || data.ingredient_dislikes.length >= 5 || data.ingredient_dislikes.includes(t)) return
    set('ingredient_dislikes', [...data.ingredient_dislikes, t])
    setDislikeInput('')
  }

  const isValid = data.name && data.age && parseInt(data.age) > 0 && data.gender && data.activity_level && data.dietary_type && data.spice_tolerance

  return (
    <Shell currentStep={current} totalSteps={total}
      title={`About ${totalMembers === 1 ? 'you' : `Member ${idx + 1}`}`}
      subtitle={totalMembers > 1 ? `${idx + 1} of ${totalMembers} members` : 'Your personal health profile'}
      onNext={onNext} onBack={onBack} nextDisabled={!isValid}
      nextLabel={idx === totalMembers - 1 ? 'Review & Save →' : 'Next Member →'}>

      <div className="space-y-5">
        <TextInput label="Name" value={data.name} onChange={v => set('name', v)} placeholder="e.g. Rahul" />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <TextInput label="Age" type="number" value={data.age} onChange={handleAgeChange} placeholder="Years" />
          <div>
            <FieldLabel>Gender</FieldLabel>
            <Chips multi={false} selected={data.gender} onChange={v => set('gender', v)}
              options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }, { value: 'other', label: 'Other' }]} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <TextInput label="Height (cm)" type="number" value={data.height_cm} onChange={v => set('height_cm', v)} placeholder="e.g. 165" optional />
          <TextInput label="Weight (kg)" type="number" value={data.weight_kg} onChange={v => set('weight_kg', v)} placeholder="e.g. 62" optional />
        </div>

        <Divider label="Goal & Activity" />

        <div>
          <FieldLabel>Activity level</FieldLabel>
          <Chips multi={false} selected={data.activity_level} onChange={v => set('activity_level', v)}
            options={[
              { value: 'sedentary',         label: '🪑 Sedentary'   },
              { value: 'lightly_active',    label: '🚶 Light'       },
              { value: 'moderately_active', label: '🏃 Moderate'    },
              { value: 'very_active',       label: '💪 Very Active' },
            ]} />
        </div>

        {goalLocked ? (
          <div className="px-4 py-3 bg-blue-50 rounded-xl text-sm text-blue-700">
            🎯 Goal auto-set to <strong>{autoGoal === 'early_childhood_nutrition' ? 'Early Childhood Nutrition' : 'Healthy Growth & School Nutrition'}</strong> based on age.
          </div>
        ) : (
          <div>
            <FieldLabel>Primary goal</FieldLabel>
            <Chips multi={false} selected={data.primary_goal} onChange={v => set('primary_goal', v)} options={goalOpts} />
          </div>
        )}

        {showPace && (
          <div>
            <FieldLabel>Goal pace</FieldLabel>
            <Chips multi={false} selected={data.goal_pace} onChange={v => set('goal_pace', v)}
              options={[
                { value: 'slow',     label: '🐢 Slow (0.25 kg/week)'    },
                { value: 'moderate', label: '🚶 Moderate (0.5 kg/week)' },
              ]} />
          </div>
        )}

        {calories && (
          <div className="flex items-center gap-3 px-4 py-3 bg-green-50 rounded-xl">
            <span className="text-xl">🔥</span>
            <div>
              <p className="text-sm font-semibold text-green-800">{calories.toLocaleString()} kcal / day</p>
              <p className="text-xs text-green-600">Estimated daily target (ICMR-NIN formula)</p>
            </div>
          </div>
        )}

        <Divider label="Health" />

        <div>
          <FieldLabel optional>Health conditions</FieldLabel>
          <Chips multi={true} selected={data.health_conditions} onChange={v => set('health_conditions', v)} options={HEALTH_CONDITIONS} />
        </div>

        {/* ── Medications ────────────────────────────────────────── */}
        <div className="mt-4">
          <label className="block text-xs font-black text-slate-500 uppercase tracking-wider mb-1">
            Active Medications &amp; Timing
            <span className="ml-1 text-slate-400 font-normal normal-case">
              (optional — include when taken, e.g. "Metformin with breakfast")
            </span>
          </label>
          <textarea
            rows={2}
            placeholder='e.g. Metformin with breakfast, Iron supplement at night, Levothyroxine 30 min before breakfast'
            value={data.medications || ''}
            onChange={e => set('medications', e.target.value)}
            className="w-full bg-white/60 border border-slate-200 rounded-2xl px-4 py-3 text-slate-800 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#00C58A]/40 transition-all resize-none placeholder:text-slate-400"
          />
          <p className="mt-1 text-xs text-slate-400">
            💊 The AI uses this to schedule meals around medication timing and avoid harmful food-drug combinations.
          </p>
        </div>

        <Divider label="Diet & Preferences" />

        <div>
          <FieldLabel>Dietary type</FieldLabel>
          <Chips multi={false} selected={data.dietary_type} onChange={v => set('dietary_type', v)}
            options={[
              { value: 'strictly_veg',      label: '🌿 Strictly Veg'         },
              { value: 'jain_veg',          label: '🙏 Jain Veg'             },
              { value: 'eggetarian',        label: '🥚 Eggetarian'           },
              { value: 'non_veg',           label: '🍗 Non-Veg'              },
              { value: 'occasional_nonveg', label: '🍽️ Occasional Non-Veg'   },
            ]} />
        </div>

        {isOccNV && (
          <>
            <div>
              <FieldLabel>Non-veg allowed on which days?</FieldLabel>
              <Chips multi={true} selected={data.occasional_nonveg_days} onChange={v => set('occasional_nonveg_days', v)} options={DAYS} />
            </div>
            <div>
              <FieldLabel>Which types?</FieldLabel>
              <Chips multi={true} selected={data.occasional_nonveg_types} onChange={v => set('occasional_nonveg_types', v)} options={NONVEG_TYPES} />
            </div>
          </>
        )}

        <div>
          <FieldLabel optional>Religious / cultural food rules</FieldLabel>
          <Chips multi={false} selected={data.religious_cultural_rules} onChange={v => set('religious_cultural_rules', v)}
            options={[
              { value: 'none',       label: 'None'                           },
              { value: 'no_beef',    label: '🐄 No Beef'                     },
              { value: 'no_pork',    label: '🐷 No Pork'                     },
              { value: 'sattvic',    label: '🌸 Sattvic (no onion/garlic)'   },
              { value: 'jain_rules', label: '🙏 Jain Rules'                  },
            ]} />
        </div>

        <div>
          <FieldLabel>Spice tolerance</FieldLabel>
          <Chips multi={false} selected={data.spice_tolerance} onChange={v => set('spice_tolerance', v)}
            options={[
              { value: 'mild',   label: '🟡 Mild'   },
              { value: 'medium', label: '🟠 Medium' },
              { value: 'spicy',  label: '🔴 Spicy'  },
            ]} />
        </div>

        <div>
          <FieldLabel optional>Allergies</FieldLabel>
          <Chips multi={true} selected={data.allergies} onChange={v => set('allergies', v)} options={ALLERGENS} />
        </div>

        <div>
          <FieldLabel optional>
            Ingredient dislikes&nbsp;
            <span className="font-normal text-gray-400">({data.ingredient_dislikes.length}/5 added)</span>
          </FieldLabel>
          <div className="flex gap-2 mb-2">
            <input type="text" value={dislikeInput}
              onChange={e => setDislikeInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addDislike() } }}
              placeholder="e.g. Karela, Brinjal..."
              disabled={data.ingredient_dislikes.length >= 5}
              className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-800 placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-green-400 disabled:bg-gray-50" />
            <button type="button" onClick={addDislike}
              disabled={!dislikeInput.trim() || data.ingredient_dislikes.length >= 5}
              className="px-4 py-2.5 bg-green-600 hover:bg-green-700 disabled:bg-gray-100 disabled:text-gray-400 text-white rounded-xl text-sm font-medium transition">
              + Add
            </button>
          </div>
          {data.ingredient_dislikes.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {data.ingredient_dislikes.map(d => (
                <span key={d} className="flex items-center gap-1.5 px-3 py-1 bg-red-50 text-red-700 rounded-full text-xs font-medium">
                  {d}
                  <button type="button" onClick={() => set('ingredient_dislikes', data.ingredient_dislikes.filter(x => x !== d))}
                    className="hover:text-red-900 font-bold leading-none">×</button>
                </span>
              ))}
            </div>
          )}
        </div>

        <Divider label="Fasting" />

        <div>
          <FieldLabel optional>Fasting pattern</FieldLabel>
          <Chips multi={false} selected={data.fasting_baseline} onChange={v => set('fasting_baseline', v)}
            options={[
              { value: 'no_fasting',     label: 'No Fasting'  },
              { value: 'weekly_fasting', label: 'Weekly Fast' },
            ]} />
        </div>

        {showFDays && (
          <div>
            <FieldLabel>Fasting days</FieldLabel>
            <Chips multi={true} selected={data.fasting_days} onChange={v => set('fasting_days', v)} options={DAYS} />
          </div>
        )}

        <Toggle label="Ekadashi fasting" description="Bi-monthly fast on the 11th lunar day"
          value={data.ekadashi} onChange={v => set('ekadashi', v)} />

        <Toggle label="Festival fasting alerts" description="App auto-detects upcoming Hindu/Jain/Muslim festival fasts"
          value={data.festival_fasting_alerts} onChange={v => set('festival_fasting_alerts', v)} />

        <Divider label="Tiffin" />

        <div>
          <FieldLabel optional>Lunchbox / tiffin needed?</FieldLabel>
          <Chips multi={false} selected={data.tiffin_needed} onChange={v => set('tiffin_needed', v)}
            options={[
              { value: 'no',     label: '✗ None'           },
              { value: 'school', label: '🎒 School Tiffin' },
              { value: 'office', label: '💼 Office Tiffin' },
            ]} />
        </div>
      </div>
    </Shell>
  )
}

// ─── FINAL STEP: REVIEW & SAVE ────────────────────────────────────────────────

function StepReview({ family, members, onBack, onSave, saving, error, current, total }) {
  const goalLabel = v => v ? v.replace(/_/g, ' ') : '—'

  return (
    <Shell currentStep={current} totalSteps={total} title="Ready to save ✅"
      subtitle="Your family profile will be created. You can edit everything later."
      onNext={onSave} onBack={onBack}
      nextLabel={saving ? 'Creating profile...' : '🎉 Create My Profile'}
      loading={saving}>

      {error && (
        <div className="mb-5 p-3.5 bg-red-50 border border-red-100 rounded-xl text-red-600 text-sm flex gap-2">
          <span>⚠️</span><span>{error}</span>
        </div>
      )}

      <div className="bg-slate-50 rounded-2xl p-5 mb-4">
        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Household</p>
        <div className="space-y-1.5 text-sm text-slate-700">
          <p>📍 {family.state_region || '—'}</p>
          <p>🍽️ {goalLabel(family.household_dietary_baseline)}</p>
          <p>🕐 {goalLabel(family.meals_per_day)}</p>
          <p>👨‍🍳 {goalLabel(family.cooking_skill_level)}</p>
          {family.appliances.length > 0 && (
            <p>🔧 {family.appliances.map(a => a.replace(/_/g, ' ')).join(', ')}</p>
          )}
        </div>
      </div>

      <div className="space-y-3">
        {members.map((m, i) => {
          const cal = calcCalories(m)
          return (
            <div key={i} className="bg-slate-50 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-2">
                <p className="font-semibold text-gray-800">{m.name || `Member ${i + 1}`}</p>
                <span className="text-xs text-gray-400 bg-white px-2.5 py-0.5 rounded-full border border-gray-100">
                  {m.age}y · {m.gender}
                </span>
              </div>
              <div className="space-y-1 text-sm text-slate-500">
                {m.primary_goal && <p>🎯 {goalLabel(m.primary_goal)}</p>}
                {m.dietary_type && <p>🍱 {goalLabel(m.dietary_type)}</p>}
                {m.health_conditions.length > 0 && <p>💊 {m.health_conditions.map(c => goalLabel(c)).join(', ')}</p>}
                {m.allergies.length > 0 && <p>⚠️ Allergies: {m.allergies.join(', ')}</p>}
                {cal && <p className="text-green-700 font-medium">🔥 ~{cal.toLocaleString()} kcal / day</p>}
              </div>
            </div>
          )
        })}
      </div>
    </Shell>
  )
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────

export default function FamilySetup() {
  const { user } = useAuth()
  const navigate  = useNavigate()

  // ── NEW: mode selection state ──
  const [mode, setMode] = useState(null) // null | 'form' | 'ai'

  const [step,        setStep]        = useState(0)
  const [memberCount, setMemberCount] = useState(0)
  const [family,      setFamily]      = useState({
    state_region: '', language_preference: 'English',
    household_dietary_baseline: '', meals_per_day: '',
    cooking_skill_level: '', appliances: [],
  })
  const [members,   setMembers]   = useState([])
  const [saving,    setSaving]    = useState(false)
  const [saveError, setSaveError] = useState('')

  // If profile is already done, skip straight to dashboard
  useEffect(() => {
    if (user?.user_metadata?.profile_complete === true) {
      navigate('/dashboard', { replace: true })
    }
  }, [user, navigate])

  const totalSteps = memberCount + 4 // welcome + family + appliances + N members + review

  const handleCountChange = n => {
    setMemberCount(n)
    setMembers(Array.from({ length: n }, makeMember))
  }

  const updateMember = (i, updated) => {
    const next = [...members]
    next[i] = updated
    setMembers(next)
  }

  // ── NEW: called when AI chat has extracted a complete profile ──
  const handleAIProfileComplete = (profileData) => {
    const n = profileData.members?.length || 0
    if (n === 0) return // safety check

    setMemberCount(n)
    setFamily({
      state_region:               profileData.family?.state_region || '',
      language_preference:        profileData.family?.language_preference || 'English',
      household_dietary_baseline: profileData.family?.household_dietary_baseline || '',
      meals_per_day:              profileData.family?.meals_per_day || '',
      cooking_skill_level:        profileData.family?.cooking_skill_level || '',
      appliances:                 Array.isArray(profileData.family?.appliances) ? profileData.family.appliances : [],
    })
    // Merge AI data with default member structure so all fields are guaranteed to exist
    setMembers(profileData.members.map(m => ({ ...makeMember(), ...m })))
    setStep(3 + n) // jump directly to review step
    setMode('form')
  }

  const handleSave = async () => {
    setSaving(true)
    setSaveError('')
    try {
      const { data: fam, error: e1 } = await supabase
        .from('families')
        .insert({
          user_id:                    user.id,
          state_region:               family.state_region,
          language_preference:        family.language_preference,
          household_dietary_baseline: family.household_dietary_baseline,
          meals_per_day:              family.meals_per_day,
          cooking_skill_level:        family.cooking_skill_level,
          appliances:                 family.appliances,
        })
        .select()
        .single()
      if (e1) throw e1

      const payload = members.map(m => ({
        family_id:               fam.id,
        name:                    m.name,
        age:                     parseInt(m.age),
        gender:                  m.gender,
        height_cm:               m.height_cm ? parseFloat(m.height_cm) : null,
        weight_kg:               m.weight_kg ? parseFloat(m.weight_kg) : null,
        activity_level:          m.activity_level,
        primary_goal:            m.primary_goal || getAutoGoal(m.age) || 'no_goal',
        goal_pace:               m.goal_pace || null,
        health_conditions:       m.health_conditions,
        dietary_type:            m.dietary_type,
        occasional_nonveg_days:  m.occasional_nonveg_days,
        occasional_nonveg_types: m.occasional_nonveg_types,
        religious_cultural_rules: m.religious_cultural_rules,
        spice_tolerance:         m.spice_tolerance,
        allergies:               m.allergies,
        ingredient_dislikes:     m.ingredient_dislikes,
        fasting_baseline:        m.fasting_baseline,
        fasting_days:            m.fasting_days,
        ekadashi:                m.ekadashi,
        festival_fasting_alerts: m.festival_fasting_alerts,
        tiffin_needed:           m.tiffin_needed,
        daily_calorie_target:    calcCalories(m),
        medications:             (m.medications || '').trim(),
      }))

      const { error: e2 } = await supabase.from('family_members').insert(payload)
      if (e2) throw e2

      const { error: e3 } = await supabase.auth.updateUser({ data: { profile_complete: true } })
      if (e3) throw e3

      navigate('/dashboard')
    } catch (err) {
      setSaveError(err.message || 'Something went wrong. Please try again.')
      setSaving(false)
    }
  }

  // ── Render logic ──────────────────────────────────────────────────────────

  // NEW: Show mode selection first
  if (mode === null) return (
    <ModeSelect
      onSelectForm={() => setMode('form')}
      onSelectAI={() => setMode('ai')}
    />
  )

  // NEW: Show AI chat interface
  if (mode === 'ai') return (
    <AIProfileChat
      onProfileExtracted={handleAIProfileComplete}
      onSwitchToForm={() => setMode('form')}
    />
  )

  // ── Existing form wizard steps (unchanged) ────────────────────────────────

  if (step === 0) return (
    <StepWelcome count={memberCount} onCountChange={handleCountChange}
      onNext={() => setStep(1)} onBack={() => setMode(null)} total={totalSteps} />
  )

  if (step === 1) return (
    <StepFamilyBasics data={family} onChange={setFamily}
      onNext={() => setStep(2)} onBack={() => setStep(0)} total={totalSteps} />
  )

  if (step === 2) return (
    <StepAppliances data={family} onChange={setFamily}
      onNext={() => setStep(3)} onBack={() => setStep(1)}
      current={3} total={totalSteps} />
  )

  if (step >= 3 && step < 3 + memberCount) {
    const idx = step - 3
    return (
      <StepMember key={`m-${idx}`}
        idx={idx} data={members[idx]}
        onChange={updated => updateMember(idx, updated)}
        onNext={() => setStep(step + 1)}
        onBack={() => setStep(step - 1)}
        totalMembers={memberCount}
        current={step + 1} total={totalSteps} />
    )
  }

  return (
    <StepReview family={family} members={members}
      onBack={() => setStep(step - 1)}
      onSave={handleSave} saving={saving} error={saveError}
      current={totalSteps} total={totalSteps} />
  )
}
