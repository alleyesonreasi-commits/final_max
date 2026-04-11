import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { useLanguage, LANGUAGES } from '../contexts/LanguageContext'
import {
  User, Save, Plus, Trash2, ChevronDown, ChevronUp,
  Loader2, CheckCircle2, AlertTriangle, ChevronLeft,
  Settings, Users, Heart, Utensils, ShoppingCart, Globe
} from 'lucide-react'

const glass    = 'bg-white/70 backdrop-blur-xl border border-white/50 rounded-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.08)]'
const inputCls = 'w-full px-4 py-3 rounded-2xl border border-white/50 bg-white/60 text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C58A]/40 transition'
const labelCls = 'text-xs font-bold text-slate-500 uppercase tracking-wide block mb-2'
const chipBase = 'px-3.5 py-1.5 rounded-full text-sm font-semibold border transition-all duration-150 select-none cursor-pointer'
const chipOn   = 'bg-[#00C58A] text-white border-[#00C58A] shadow-sm'
const chipOff  = 'bg-white/60 text-slate-600 border-white/50 hover:bg-green-50 hover:text-green-700'

const Bg = () => (
  <div className="fixed inset-0 -z-10 overflow-hidden">
    <div className="absolute inset-0 bg-gradient-to-br from-[#f0fdf9] via-[#e8f8ff] to-[#f5f0ff]"/>
    <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] rounded-full bg-[#00C58A]/10 blur-3xl"/>
    <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full bg-cyan-400/10 blur-3xl"/>
  </div>
)

const INDIAN_STATES = [
  'Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh',
  'Delhi','Goa','Gujarat','Haryana','Himachal Pradesh','Jharkhand',
  'Karnataka','Kerala','Madhya Pradesh','Maharashtra','Manipur',
  'Meghalaya','Mizoram','Nagaland','Odisha','Punjab','Rajasthan',
  'Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh',
  'Uttarakhand','West Bengal','Jammu & Kashmir','Ladakh',
]
const APPLIANCES = [
  { value:'gas_stove',       label:'Gas Stove',      icon:'🔥' },
  { value:'induction',       label:'Induction',       icon:'⚡' },
  { value:'microwave',       label:'Microwave',       icon:'📦' },
  { value:'oven_otg',        label:'Oven / OTG',      icon:'🍞' },
  { value:'mixer_grinder',   label:'Mixer-Grinder',   icon:'🌀' },
  { value:'air_fryer',       label:'Air Fryer',       icon:'💨' },
  { value:'pressure_cooker', label:'Pressure Cooker', icon:'♨️' },
  { value:'rice_cooker',     label:'Rice Cooker',     icon:'🍚' },
]
const HEALTH_CONDITIONS = [
  { value:'diabetes_type_2',  label:'Diabetes Type 2'  },
  { value:'hypertension',     label:'Hypertension'     },
  { value:'anaemia',          label:'Anaemia'           },
  { value:'obesity',          label:'Obesity'           },
  { value:'high_cholesterol', label:'High Cholesterol'  },
  { value:'hypothyroid',      label:'Hypothyroid'       },
  { value:'pcos',             label:'PCOS'              },
  { value:'kidney_issues',    label:'Kidney Issues'     },
]
const ALLERGENS = [
  { value:'peanuts',   label:'🥜 Peanuts'   },
  { value:'dairy',     label:'🥛 Dairy'     },
  { value:'gluten',    label:'🌾 Gluten'    },
  { value:'tree_nuts', label:'🌰 Tree Nuts' },
  { value:'shellfish', label:'🦐 Shellfish' },
  { value:'soy',       label:'🫘 Soy'       },
  { value:'eggs',      label:'🥚 Eggs'      },
  { value:'sesame',    label:'🌿 Sesame'    },
]
const DAYS = [
  { value:'mon',label:'Mon'},{ value:'tue',label:'Tue'},
  { value:'wed',label:'Wed'},{ value:'thu',label:'Thu'},
  { value:'fri',label:'Fri'},{ value:'sat',label:'Sat'},
  { value:'sun',label:'Sun'},
]
const NONVEG_TYPES = [
  { value:'chicken',label:'🍗 Chicken'},{ value:'mutton',label:'🥩 Mutton'},
  { value:'fish',label:'🐟 Fish'},{ value:'eggs',label:'🥚 Eggs'},
]
const GOAL_OPTIONS = [
  { value:'weight_loss',    label:'Weight Loss'    },
  { value:'weight_gain',    label:'Weight Gain'    },
  { value:'maintain',       label:'Maintain'       },
  { value:'build_muscle',   label:'Build Muscle'   },
  { value:'manage_condition',label:'Manage Condition'},
  { value:'no_goal',        label:'No Specific Goal'},
  { value:'senior_nutrition',label:'Senior Nutrition'},
  { value:'early_childhood_nutrition',label:'Early Childhood'},
  { value:'healthy_growth', label:'Healthy Growth' },
]

function LanguageSelector() {
  const langCtx = useLanguage()
  if (!langCtx) return null
  const { lang, setLang } = langCtx

  return (
    <div className={`${glass} p-5`}>
      <div className="flex items-center gap-2 mb-3">
        <Globe size={16} className="text-[#00C58A]" />
        <p className="text-xs font-black text-slate-400 uppercase tracking-wider">App Language</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {Object.entries(LANGUAGES).map(([code, { label }]) => (
          <button
            key={code}
            onClick={() => setLang(code)}
            className={`px-3.5 py-1.5 rounded-full text-sm font-semibold border transition-all ${
              lang === code
                ? 'bg-[#00C58A] text-white border-[#00C58A] shadow-sm'
                : 'bg-white/60 text-slate-600 border-white/50 hover:bg-green-50 hover:text-green-700'
            }`}>
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

function toggle(arr, item) {
  const a = Array.isArray(arr) ? arr : []
  return a.includes(item) ? a.filter(x => x !== item) : [...a, item]
}

function blankMember() {
  return {
    id: null, name:'', age:'', gender:'male',
    height_cm:'', weight_kg:'', activity_level:'sedentary',
    primary_goal:'maintain', goal_pace:null,
    health_conditions:[], dietary_type:'strictly_veg',
    occasional_nonveg_days:[], occasional_nonveg_types:[],
    religious_cultural_rules:'none', spice_tolerance:'medium',
    allergies:[], ingredient_dislikes:[],
    fasting_baseline:'no_fasting', fasting_days:[],
    ekadashi:false, festival_fasting_alerts:true,
    tiffin_needed:'no', medications:'', daily_calorie_target:null,
    _isNew: true,
  }
}

function Chips({ options, selected, onChange, multi = true }) {
  const safe = Array.isArray(selected) ? selected : (selected ? [selected] : [])
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(o => {
        const on = multi ? safe.includes(o.value) : selected === o.value
        return (
          <button key={o.value} type="button"
            onClick={() => multi ? onChange(toggle(safe, o.value)) : onChange(o.value)}
            className={`${chipBase} ${on ? chipOn : chipOff}`}>
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

function MemberEditor({ m, idx, onChange, onDelete, expanded, onToggle, isOnly }) {
  const [dislikeInput, setDislikeInput] = useState('')
  const set = (field, val) => onChange({ ...m, [field]: val })
  const isOccNV   = m.dietary_type === 'occasional_nonveg' || m.dietary_type === 'occasional_non_veg'
  const showFDays = m.fasting_baseline === 'weekly_fasting'
  const showPace  = m.primary_goal === 'weight_loss' || m.primary_goal === 'weight_gain'

  function addDislike() {
    const t = dislikeInput.trim()
    const current = Array.isArray(m.ingredient_dislikes) ? m.ingredient_dislikes : []
    if (!t || current.length >= 5 || current.includes(t)) return
    set('ingredient_dislikes', [...current, t])
    setDislikeInput('')
  }

  const memberEmoji = () => {
    const age = parseInt(m.age)||0
    if (age < 5) return '👶'
    if (age < 13) return m.gender === 'female' ? '👧' : '👦'
    if (age >= 60) return m.gender === 'female' ? '👵' : '👴'
    return m.gender === 'female' ? '👩' : '👨'
  }

  return (
    <div className={`${glass} overflow-hidden`}>
      <button type="button" className="w-full p-5 flex items-center justify-between text-left"
        onClick={onToggle}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#00C58A]/15 flex items-center justify-center text-xl shrink-0">
            {memberEmoji()}
          </div>
          <div>
            <p className="font-black text-slate-800 text-sm">{m.name || `Member ${idx + 1}`}</p>
            <p className="text-xs text-slate-400">
              {m.age ? `${m.age}y` : '—'} · {(m.dietary_type||'').replace(/_/g,' ')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!isOnly && (
            <button type="button" onClick={e => { e.stopPropagation(); onDelete() }}
              className="w-8 h-8 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center text-red-400 hover:bg-red-100 transition-colors">
              <Trash2 size={14}/>
            </button>
          )}
          {expanded ? <ChevronUp size={18} className="text-slate-400"/> : <ChevronDown size={18} className="text-slate-400"/>}
        </div>
      </button>

      {expanded && (
        <div className="px-5 pb-6 space-y-5 border-t border-white/40 pt-5">

          <div>
            <label className={labelCls}>Name</label>
            <input value={m.name} onChange={e => set('name', e.target.value)}
              placeholder="e.g. Rahul" className={inputCls}/>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Age</label>
              <input type="number" value={m.age} onChange={e => set('age', e.target.value)}
                placeholder="Years" min="0" className={inputCls}/>
            </div>
            <div>
              <label className={labelCls}>Gender</label>
              <Chips multi={false} selected={m.gender} onChange={v => set('gender', v)}
                options={[{value:'male',label:'Male'},{value:'female',label:'Female'},{value:'other',label:'Other'}]}/>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Height (cm) <span className="font-normal normal-case text-slate-400">optional</span></label>
              <input type="number" value={m.height_cm||''} onChange={e => set('height_cm', e.target.value)}
                placeholder="165" min="0" className={inputCls}/>
            </div>
            <div>
              <label className={labelCls}>Weight (kg) <span className="font-normal normal-case text-slate-400">optional</span></label>
              <input type="number" value={m.weight_kg||''} onChange={e => set('weight_kg', e.target.value)}
                placeholder="62" min="0" className={inputCls}/>
            </div>
          </div>

          <div>
            <label className={labelCls}>Activity Level</label>
            <Chips multi={false} selected={m.activity_level} onChange={v => set('activity_level', v)}
              options={[
                {value:'sedentary',label:'🪑 Sedentary'},
                {value:'lightly_active',label:'🚶 Light'},
                {value:'moderately_active',label:'🏃 Moderate'},
                {value:'very_active',label:'💪 Very Active'},
              ]}/>
          </div>
          <div>
            <label className={labelCls}>Primary Goal</label>
            <Chips multi={false} selected={m.primary_goal} onChange={v => set('primary_goal', v)}
              options={GOAL_OPTIONS}/>
          </div>
          {showPace && (
            <div>
              <label className={labelCls}>Goal Pace</label>
              <Chips multi={false} selected={m.goal_pace||''} onChange={v => set('goal_pace', v)}
                options={[{value:'slow',label:'🐢 Slow (0.25 kg/wk)'},{value:'moderate',label:'🚶 Moderate (0.5 kg/wk)'}]}/>
            </div>
          )}

          <div>
            <label className={labelCls}>Health Conditions <span className="font-normal normal-case text-slate-400">optional</span></label>
            <Chips multi={true} selected={m.health_conditions||[]} onChange={v => set('health_conditions', v)}
              options={HEALTH_CONDITIONS}/>
          </div>

          <div>
            <label className={labelCls}>Dietary Type</label>
            <Chips multi={false} selected={m.dietary_type} onChange={v => set('dietary_type', v)}
              options={[
                {value:'strictly_veg',label:'🌿 Strictly Veg'},
                {value:'jain_veg',label:'🙏 Jain Veg'},
                {value:'eggetarian',label:'🥚 Eggetarian'},
                {value:'non_veg',label:'🍗 Non-Veg'},
                {value:'occasional_nonveg',label:'🍽️ Occasional Non-Veg'},
              ]}/>
          </div>
          {isOccNV && (
            <>
              <div>
                <label className={labelCls}>Non-Veg Days</label>
                <Chips multi={true} selected={m.occasional_nonveg_days||[]} onChange={v => set('occasional_nonveg_days', v)} options={DAYS}/>
              </div>
              <div>
                <label className={labelCls}>Which Types</label>
                <Chips multi={true} selected={m.occasional_nonveg_types||[]} onChange={v => set('occasional_nonveg_types', v)} options={NONVEG_TYPES}/>
              </div>
            </>
          )}
          <div>
            <label className={labelCls}>Religious / Cultural Rules <span className="font-normal normal-case text-slate-400">optional</span></label>
            <Chips multi={false} selected={m.religious_cultural_rules||'none'} onChange={v => set('religious_cultural_rules', v)}
              options={[
                {value:'none',label:'None'},
                {value:'no_beef',label:'🐄 No Beef'},
                {value:'no_pork',label:'🐷 No Pork'},
                {value:'sattvic_no_onion_no_garlic',label:'🌸 Sattvic'},
                {value:'jain_rules',label:'🙏 Jain Rules'},
              ]}/>
          </div>
          <div>
            <label className={labelCls}>Spice Tolerance</label>
            <Chips multi={false} selected={m.spice_tolerance||'medium'} onChange={v => set('spice_tolerance', v)}
              options={[{value:'mild',label:'🟡 Mild'},{value:'medium',label:'🟠 Medium'},{value:'spicy',label:'🔴 Spicy'}]}/>
          </div>
          <div>
            <label className={labelCls}>Allergies <span className="font-normal normal-case text-slate-400">optional</span></label>
            <Chips multi={true} selected={m.allergies||[]} onChange={v => set('allergies', v)} options={ALLERGENS}/>
          </div>

          <div>
            <label className={labelCls}>
              Ingredient Dislikes <span className="font-normal normal-case text-slate-400">optional · max 5</span>
            </label>
            <div className="flex gap-2 mb-2">
              <input value={dislikeInput} onChange={e => setDislikeInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addDislike() } }}
                placeholder="e.g. Karela, Brinjal..."
                disabled={(m.ingredient_dislikes||[]).length >= 5}
                className={inputCls}/>
              <button type="button" onClick={addDislike}
                disabled={!dislikeInput.trim() || (m.ingredient_dislikes||[]).length >= 5}
                className="px-4 py-3 bg-[#00C58A] disabled:bg-gray-100 disabled:text-gray-400 text-white rounded-2xl text-sm font-bold shrink-0 transition">
                + Add
              </button>
            </div>
            {(m.ingredient_dislikes||[]).length > 0 && (
              <div className="flex flex-wrap gap-2">
                {(m.ingredient_dislikes||[]).map(d => (
                  <span key={d} className="flex items-center gap-1.5 px-3 py-1 bg-red-50 text-red-700 rounded-full text-xs font-medium border border-red-100">
                    {d}
                    <button type="button"
                      onClick={() => set('ingredient_dislikes', (m.ingredient_dislikes||[]).filter(x => x !== d))}
                      className="font-black hover:text-red-900">×</button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className={labelCls}>Fasting Pattern <span className="font-normal normal-case text-slate-400">optional</span></label>
            <Chips multi={false} selected={m.fasting_baseline||'no_fasting'} onChange={v => set('fasting_baseline', v)}
              options={[{value:'no_fasting',label:'No Fasting'},{value:'weekly_fasting',label:'Weekly Fast'}]}/>
          </div>
          {showFDays && (
            <div>
              <label className={labelCls}>Fasting Days</label>
              <Chips multi={true} selected={m.fasting_days||[]} onChange={v => set('fasting_days', v)} options={DAYS}/>
            </div>
          )}
          <div className="flex items-center justify-between p-4 bg-white/40 rounded-2xl">
            <div>
              <p className="text-sm font-semibold text-slate-700">Ekadashi Fasting</p>
              <p className="text-xs text-slate-400">Bi-monthly on 11th lunar day</p>
            </div>
            <button type="button" onClick={() => set('ekadashi', !m.ekadashi)}
              className={`relative w-11 h-6 rounded-full transition-colors ${m.ekadashi ? 'bg-[#00C58A]' : 'bg-slate-200'}`}>
              <span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${m.ekadashi ? 'translate-x-6' : 'translate-x-1'}`}/>
            </button>
          </div>
          <div className="flex items-center justify-between p-4 bg-white/40 rounded-2xl">
            <div>
              <p className="text-sm font-semibold text-slate-700">Festival Fasting Alerts</p>
              <p className="text-xs text-slate-400">App auto-detects upcoming fasts</p>
            </div>
            <button type="button" onClick={() => set('festival_fasting_alerts', !m.festival_fasting_alerts)}
              className={`relative w-11 h-6 rounded-full transition-colors ${m.festival_fasting_alerts ? 'bg-[#00C58A]' : 'bg-slate-200'}`}>
              <span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${m.festival_fasting_alerts ? 'translate-x-6' : 'translate-x-1'}`}/>
            </button>
          </div>

          <div>
            <label className={labelCls}>Tiffin / Lunchbox <span className="font-normal normal-case text-slate-400">optional</span></label>
            <Chips multi={false} selected={m.tiffin_needed||'no'} onChange={v => set('tiffin_needed', v)}
              options={[{value:'no',label:'✗ None'},{value:'school',label:'🎒 School'},{value:'office',label:'💼 Office'}]}/>
          </div>

          <div>
            <label className={labelCls}>Active Medications <span className="font-normal normal-case text-slate-400">optional</span></label>
            <p className="text-[10px] text-slate-400 mb-2">e.g. "Metformin with breakfast, Iron tablet at night"</p>
            <input value={m.medications||''} onChange={e => set('medications', e.target.value)}
              placeholder="Type medication name and when taken" className={inputCls}/>
          </div>
        </div>
      )}
    </div>
  )
}

export default function ProfilePage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  const [loading,  setLoading]  = useState(true)
  const [saving,   setSaving]   = useState(false)
  const [saved,    setSaved]    = useState(false)
  const [error,    setError]    = useState('')
  const [familyId, setFamilyId] = useState(null)
  const [expanded, setExpanded] = useState(0)
  const [activeTab, setActiveTab] = useState('family')
  const [deleteConfirm, setDeleteConfirm] = useState(null)

  const [family, setFamily] = useState({
    state_region:'', language_preference:'English',
    household_dietary_baseline:'strictly_veg',
    meals_per_day:'3_meals', cooking_skill_level:'intermediate',
    appliances:[],
  })
  const [members, setMembers] = useState([])

  useEffect(() => { if (user) load() }, [user])

  async function load() {
    setLoading(true)
    try {
      const { data: fam } = await supabase
        .from('families').select('*').eq('user_id', user.id).single()
      if (!fam) { setLoading(false); return }
      setFamilyId(fam.id)
      setFamily({
        state_region:               fam.state_region || '',
        language_preference:        fam.language_preference || 'English',
        household_dietary_baseline: fam.household_dietary_baseline || 'strictly_veg',
        meals_per_day:              fam.meals_per_day || '3_meals',
        cooking_skill_level:        fam.cooking_skill_level || 'intermediate',
        appliances:                 fam.appliances || [],
      })
      const { data: mems } = await supabase
        .from('family_members').select('*')
        .eq('family_id', fam.id).order('created_at', { ascending: true })
      setMembers((mems || []).map(m => ({ ...m, _isNew: false })))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function save() {
    setSaving(true); setSaved(false); setError('')
    try {
      const { error: famErr } = await supabase
        .from('families')
        .update({
          state_region:               family.state_region,
          language_preference:        family.language_preference,
          household_dietary_baseline: family.household_dietary_baseline,
          meals_per_day:              family.meals_per_day,
          cooking_skill_level:        family.cooking_skill_level,
          appliances:                 family.appliances,
          updated_at:                 new Date().toISOString(),
        })
        .eq('id', familyId)
      if (famErr) throw new Error('Family save failed: ' + famErr.message)

      for (const m of members) {
        const payload = {
          family_id:               familyId,
          name:                    m.name,
          age:                     parseInt(m.age) || 0,
          gender:                  m.gender || 'male',
          height_cm:               m.height_cm ? parseFloat(m.height_cm) : null,
          weight_kg:               m.weight_kg ? parseFloat(m.weight_kg) : null,
          activity_level:          m.activity_level || 'sedentary',
          primary_goal:            m.primary_goal || 'maintain',
          goal_pace:               m.goal_pace || null,
          health_conditions:       m.health_conditions || [],
          dietary_type:            m.dietary_type || 'strictly_veg',
          occasional_nonveg_days:  m.occasional_nonveg_days || [],
          occasional_nonveg_types: m.occasional_nonveg_types || [],
          religious_cultural_rules:m.religious_cultural_rules || 'none',
          spice_tolerance:         m.spice_tolerance || 'medium',
          allergies:               m.allergies || [],
          ingredient_dislikes:     m.ingredient_dislikes || [],
          fasting_baseline:        m.fasting_baseline || 'no_fasting',
          fasting_days:            m.fasting_days || [],
          ekadashi:                m.ekadashi || false,
          festival_fasting_alerts: m.festival_fasting_alerts !== false,
          tiffin_needed:           m.tiffin_needed || 'no',
          medications:             m.medications || '',
          updated_at:              new Date().toISOString(),
        }
        if (m._isNew || !m.id) {
          const { error: e } = await supabase.from('family_members').insert(payload)
          if (e) throw new Error(`Insert member "${m.name}" failed: ` + e.message)
        } else {
          const { error: e } = await supabase.from('family_members')
            .update(payload).eq('id', m.id)
          if (e) throw new Error(`Update member "${m.name}" failed: ` + e.message)
        }
      }

      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function confirmDelete(idx) {
    const m = members[idx]
    if (!m._isNew && m.id) {
      const { error: e } = await supabase.from('family_members').delete().eq('id', m.id)
      if (e) { setError('Could not delete member: ' + e.message); return }
    }
    setMembers(prev => prev.filter((_, i) => i !== idx))
    setDeleteConfirm(null)
    if (expanded === idx) setExpanded(Math.max(0, idx - 1))
  }

  function addMember() {
    setMembers(prev => [...prev, blankMember()])
    setExpanded(members.length)
    setActiveTab('members')
  }

  function updateMember(idx, updated) {
    setMembers(prev => { const next = [...prev]; next[idx] = updated; return next })
  }

  const setFam = (field, val) => setFamily(prev => ({ ...prev, [field]: val }))

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center"><Bg/>
      <Loader2 className="animate-spin text-[#00C58A]" size={32}/>
    </div>
  )

  const userName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User'

  return (
    <div className="min-h-screen pb-28"><Bg/>
      <div className="max-w-2xl mx-auto px-4 pt-6 space-y-4">

        <div className={`${glass} p-5`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button onClick={() => navigate('/')}
                className="w-8 h-8 rounded-xl bg-white/60 border border-white/50 flex items-center justify-center hover:bg-white transition-colors">
                <ChevronLeft size={16} className="text-slate-600"/>
              </button>
              <div>
                <h1 className="text-xl font-black text-slate-800">Family Profile</h1>
                <p className="text-xs text-slate-400">{userName} · {members.length} member{members.length !== 1 ? 's' : ''}</p>
              </div>
            </div>
            <button
              onClick={save}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-gradient-to-br from-[#00C58A] to-[#00A572] text-white font-bold text-sm hover:opacity-90 transition disabled:opacity-60">
              {saving
                ? <><Loader2 size={14} className="animate-spin"/>Saving...</>
                : saved
                  ? <><CheckCircle2 size={14}/>Saved!</>
                  : <><Save size={14}/>Save</>
              }
            </button>
          </div>
        </div>

        {saved && (
          <div className="bg-green-50 border border-green-200 rounded-2xl p-4 flex items-center gap-3">
            <CheckCircle2 size={18} className="text-green-500 shrink-0"/>
            <p className="text-green-700 text-sm font-semibold">Profile saved! Changes will apply on your next meal generation.</p>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-100 rounded-2xl p-4 flex items-center gap-3">
            <AlertTriangle size={18} className="text-red-400 shrink-0"/>
            <p className="text-red-600 text-sm font-medium">{error}</p>
          </div>
        )}

        <div className="flex gap-2">
          {[
            { id:'family',  label:'Household',  Icon: Settings },
            { id:'members', label:'Members',    Icon: Users    },
            { id:'account', label:'Account',    Icon: User     },
          ].map(({ id, label, Icon }) => (
            <button key={id} onClick={() => setActiveTab(id)}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-2xl text-sm font-bold transition-all
                ${activeTab === id
                  ? 'bg-[#00C58A] text-white shadow-lg shadow-[#00C58A]/25'
                  : 'bg-white/60 text-slate-600 border border-white/50'}`}>
              <Icon size={15}/>
              {label}
            </button>
          ))}
        </div>

        {activeTab === 'family' && (
          <div className={`${glass} p-6 space-y-6`}>
            <div>
              <label className={labelCls}>State / Region</label>
              <select value={family.state_region}
                onChange={e => setFam('state_region', e.target.value)}
                className={inputCls + ' bg-white/60'}>
                <option value="">Select state...</option>
                {INDIAN_STATES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>App Language</label>
              <Chips multi={false} selected={family.language_preference}
                onChange={v => setFam('language_preference', v)}
                options={[{value:'Hindi',label:'हिन्दी Hindi'},{value:'English',label:'English'}]}/>
            </div>
            <div>
              <label className={labelCls}>Household Dietary Baseline</label>
              <Chips multi={false} selected={family.household_dietary_baseline}
                onChange={v => setFam('household_dietary_baseline', v)}
                options={[
                  {value:'strictly_veg',label:'🥦 Strictly Veg'},
                  {value:'veg_with_eggs',label:'🥚 Veg + Eggs'},
                  {value:'non_veg',label:'🍗 Non-Veg'},
                  {value:'mixed',label:'🍽️ Mixed'},
                ]}/>
            </div>
            <div>
              <label className={labelCls}>Meals Per Day</label>
              <Chips multi={false} selected={family.meals_per_day}
                onChange={v => setFam('meals_per_day', v)}
                options={[
                  {value:'2_meals',label:'2 Meals'},
                  {value:'3_meals',label:'3 Meals'},
                  {value:'3_meals_snacks',label:'3 Meals + Snacks'},
                ]}/>
            </div>
            <div>
              <label className={labelCls}>Cooking Skill</label>
              <Chips multi={false} selected={family.cooking_skill_level}
                onChange={v => setFam('cooking_skill_level', v)}
                options={[
                  {value:'beginner',label:'🌱 Beginner'},
                  {value:'intermediate',label:'🍳 Intermediate'},
                  {value:'experienced',label:'👨‍🍳 Experienced'},
                ]}/>
            </div>
            <div>
              <label className={labelCls}>Kitchen Appliances</label>
              <div className="grid grid-cols-2 gap-2">
                {APPLIANCES.map(ap => {
                  const on = (family.appliances||[]).includes(ap.value)
                  return (
                    <button key={ap.value} type="button"
                      onClick={() => setFam('appliances', toggle(family.appliances||[], ap.value))}
                      className={`flex items-center gap-2 px-3 py-3 rounded-xl text-sm font-semibold text-left transition-all border
                        ${on ? 'bg-[#00C58A] text-white border-[#00C58A]' : 'bg-white/60 text-slate-600 border-white/50 hover:border-[#00C58A]/30'}`}>
                      <span>{ap.icon}</span><span className="flex-1">{ap.label}</span>
                      {on && <CheckCircle2 size={14}/>}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'members' && (
          <>
            {members.map((m, idx) => (
              <div key={m.id || `new-${idx}`}>
                {deleteConfirm === idx && (
                  <div className="bg-red-50 border border-red-200 rounded-2xl p-4 mb-2">
                    <p className="text-red-700 text-sm font-semibold mb-3">
                      Remove {m.name || 'this member'} from your family profile?
                    </p>
                    <div className="flex gap-2">
                      <button onClick={() => confirmDelete(idx)}
                        className="flex-1 py-2 bg-red-500 text-white rounded-xl text-sm font-bold hover:bg-red-600 transition">
                        Yes, Remove
                      </button>
                      <button onClick={() => setDeleteConfirm(null)}
                        className="flex-1 py-2 bg-white border border-slate-200 text-slate-600 rounded-xl text-sm font-bold hover:bg-slate-50 transition">
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
                <MemberEditor
                  m={m} idx={idx}
                  onChange={updated => updateMember(idx, updated)}
                  onDelete={() => setDeleteConfirm(idx)}
                  expanded={expanded === idx}
                  onToggle={() => setExpanded(expanded === idx ? -1 : idx)}
                  isOnly={members.length === 1}
                />
              </div>
            ))}

            {members.length < 8 && (
              <button onClick={addMember}
                className={`${glass} w-full p-4 flex items-center justify-center gap-2 text-[#00C58A] font-bold text-sm hover:bg-white/90 transition-all`}>
                <Plus size={18}/>
                Add Family Member
              </button>
            )}

            <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 flex items-start gap-3">
              <AlertTriangle size={16} className="text-amber-500 mt-0.5 shrink-0"/>
              <p className="text-amber-700 text-xs font-medium leading-relaxed">
                Remember to tap <strong>Save</strong> (top-right) after making changes.
                Updates will apply on your next meal plan generation.
              </p>
            </div>
          </>
        )}

        {activeTab === 'account' && (
          <div className="space-y-4">
            <div className={`${glass} p-6 space-y-4`}>
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center font-black text-2xl text-white shadow-lg"
                  style={{ background:'linear-gradient(135deg,#00C58A,#0891b2)' }}>
                  {userName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="font-black text-slate-800">{userName}</p>
                  <p className="text-sm text-slate-400">{user?.email}</p>
                  <p className="text-xs text-[#00C58A] font-semibold mt-1">{members.length} family members · Profile complete</p>
                </div>
              </div>
            </div>
            <LanguageSelector />

            <div className={`${glass} p-6 space-y-3`}>
              <p className="text-xs font-black text-slate-400 uppercase tracking-wider mb-4">Quick Links</p>
              {[
                { label:'View Meal Plan',    path:'/meal-plan',  Icon:Utensils },
                { label:'Grocery Lists',     path:'/grocery',    Icon:ShoppingCart },
                { label:'AI Chat',           path:'/chat',       Icon:Heart    },
              ].map(({ label, path, Icon }) => (
                <button key={path} onClick={() => navigate(path)}
                  className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-white/50 border border-white/60 hover:bg-white/80 transition text-left">
                  <Icon size={16} className="text-[#00C58A] shrink-0"/>
                  <span className="text-sm font-semibold text-slate-700">{label}</span>
                </button>
              ))}
            </div>
            <button
              onClick={async () => { await signOut(); navigate('/login') }}
              className="w-full py-3.5 rounded-2xl border border-red-200 bg-red-50 text-red-600 font-bold text-sm hover:bg-red-100 transition-all">
              Sign Out
            </button>
          </div>
        )}

      </div>
    </div>
  )
}
