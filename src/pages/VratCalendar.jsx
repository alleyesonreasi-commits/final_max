import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { useAppStore } from '../lib/store'
import {
  ArrowLeft, Plus, Calendar, Loader2, Trash2,
  ChevronLeft, ChevronRight, X, AlertCircle
} from 'lucide-react'

const glass = 'bg-white/70 backdrop-blur-xl border border-white/50 rounded-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.08)]'

const VRAT_TYPES = [
  { value: 'navratri', label: '🪷 Navratri', color: 'bg-orange-100 text-orange-700 border-orange-200' },
  { value: 'ekadashi', label: '🙏 Ekadashi', color: 'bg-purple-100 text-purple-700 border-purple-200' },
  { value: 'monday_fast', label: '🔱 Monday Fast (Shiv)', color: 'bg-blue-100 text-blue-700 border-blue-200' },
  { value: 'thursday_fast', label: '🪘 Thursday Fast', color: 'bg-yellow-100 text-yellow-700 border-yellow-200' },
  { value: 'saturday_fast', label: '🪐 Saturday Fast', color: 'bg-slate-200 text-slate-700 border-slate-300' },
  { value: 'karva_chauth', label: '🌙 Karva Chauth', color: 'bg-pink-100 text-pink-700 border-pink-200' },
  { value: 'chhath_puja', label: '☀️ Chhath Puja', color: 'bg-amber-100 text-amber-700 border-amber-200' },
  { value: 'janmashtami', label: '🪈 Janmashtami', color: 'bg-sky-100 text-sky-700 border-sky-200' },
  { value: 'ramadan', label: '🌙 Ramadan', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  { value: 'custom', label: '📝 Custom Fast', color: 'bg-gray-100 text-gray-700 border-gray-200' },
]

const VRAT_GUIDANCE = {
  navratri: {
    allowed: ['Kuttu atta', 'Sabudana', 'Sama rice', 'Potato', 'Sweet potato', 'Sendha namak', 'Milk', 'Curd', 'Fruits', 'Dry fruits', 'Makhana'],
    forbidden: ['Regular salt', 'Rice', 'Wheat', 'Onion', 'Garlic', 'Non-veg', 'Lentils', 'Regular flour'],
    tips: 'Use sendha namak (rock salt) instead of regular salt. Sabudana khichdi, kuttu ki puri, and fruit chaat are excellent choices.',
  },
  ekadashi: {
    allowed: ['Fruits', 'Milk', 'Water', 'Sabudana', 'Makhana', 'Dry fruits', 'Potato'],
    forbidden: ['Rice', 'Wheat', 'Lentils', 'Grains', 'Onion', 'Garlic'],
    tips: 'Light, fruit-based diet recommended. Break fast next morning after sunrise.',
  },
  monday_fast: {
    allowed: ['Fruits', 'Milk', 'Thandai', 'Sabudana', 'Makhana'],
    forbidden: ['Non-veg', 'Onion', 'Garlic', 'Heavy meals'],
    tips: 'Dedicated to Lord Shiva. Many observe only one meal after evening prayers.',
  },
}

function Bg() {
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden"
      style={{ background: 'linear-gradient(135deg, #fdf4e8 0%, #fef3c7 30%, #fff7ed 60%, #f0fdf9 100%)' }}>
      <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full opacity-30"
        style={{ background: 'radial-gradient(circle, #fbbf24, transparent 70%)', filter: 'blur(60px)' }} />
      <div className="absolute bottom-0 right-0 w-80 h-80 rounded-full opacity-20"
        style={{ background: 'radial-gradient(circle, #fb923c, transparent 70%)', filter: 'blur(50px)' }} />
    </div>
  )
}

export default function VratCalendar() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { currentMemberId, members: storeMembers } = useAppStore()

  const [loading, setLoading] = useState(true)
  const [entries, setEntries] = useState([])
  const [members, setMembers] = useState([])
  const [family, setFamily] = useState(null)
  const [error, setError] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [formMemberId, setFormMemberId] = useState('')
  const [formVratType, setFormVratType] = useState('')
  const [formStartDate, setFormStartDate] = useState('')
  const [formEndDate, setFormEndDate] = useState('')
  const [formNotes, setFormNotes] = useState('')
  const [saving, setSaving] = useState(false)

  const [viewMonth, setViewMonth] = useState(new Date().getMonth())
  const [viewYear, setViewYear] = useState(new Date().getFullYear())
  const [selectedGuidance, setSelectedGuidance] = useState(null)

  useEffect(() => { if (user) loadData() }, [user])

  async function loadData() {
    setLoading(true)
    try {
      const { data: fams } = await supabase
        .from('families').select('*')
        .eq('user_id', user.id).limit(1)
      const fam = fams?.[0]
      if (!fam) { setLoading(false); return }
      setFamily(fam)

      const { data: mems } = await supabase
        .from('family_members').select('*')
        .eq('family_id', fam.id).order('age', { ascending: false })
      setMembers(mems || [])

      const memberIds = (mems || []).map(m => m.id)
      if (memberIds.length > 0) {
        const { data: vrats } = await supabase
          .from('vrat_calendar').select('*')
          .in('member_id', memberIds)
          .order('start_date', { ascending: true })
        setEntries(vrats || [])
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleSave() {
    if (!formMemberId || !formVratType || !formStartDate || !formEndDate) return
    setSaving(true)
    try {
      const { data, error: e } = await supabase
        .from('vrat_calendar').insert({
          user_id: user.id,
          member_id: formMemberId,
          vrat_type: formVratType,
          start_date: formStartDate,
          end_date: formEndDate,
          notes: formNotes || null,
        }).select().single()
      if (e) throw e
      setEntries(prev => [...prev, data])
      setShowForm(false)
      resetForm()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id) {
    try {
      await supabase.from('vrat_calendar').delete().eq('id', id)
      setEntries(prev => prev.filter(e => e.id !== id))
    } catch (err) {
      setError(err.message)
    }
  }

  function resetForm() {
    setFormMemberId('')
    setFormVratType('')
    setFormStartDate('')
    setFormEndDate('')
    setFormNotes('')
  }

  function getDaysInMonth(month, year) {
    return new Date(year, month + 1, 0).getDate()
  }

  function getFirstDayOfMonth(month, year) {
    return new Date(year, month, 1).getDay()
  }

  function isVratDay(day) {
    const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    return entries.filter(e => dateStr >= e.start_date && dateStr <= e.end_date)
  }

  const daysInMonth = getDaysInMonth(viewMonth, viewYear)
  const firstDay = getFirstDayOfMonth(viewMonth, viewYear)
  const monthName = new Date(viewYear, viewMonth).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

  function getMemberName(id) {
    return members.find(m => m.id === id)?.name || 'Unknown'
  }

  function getVratMeta(type) {
    return VRAT_TYPES.find(v => v.value === type) || VRAT_TYPES[VRAT_TYPES.length - 1]
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center"><Bg />
      <Loader2 className="animate-spin text-amber-500" size={32} />
    </div>
  )

  return (
    <div className="min-h-screen pb-24"><Bg />
      <div className="max-w-lg mx-auto px-4 pt-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/daily-feed')}
              className="w-9 h-9 rounded-xl bg-white/60 border border-white/50 flex items-center justify-center hover:bg-white/80 transition">
              <ArrowLeft size={18} className="text-slate-600" />
            </button>
            <div>
              <p className="font-black text-slate-800 text-lg tracking-tight">Vrat Calendar</p>
              <p className="text-xs text-slate-400">Manage fasting schedules</p>
            </div>
          </div>
          <button onClick={() => setShowForm(true)}
            className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-400 flex items-center justify-center text-white shadow-lg hover:scale-105 transition">
            <Plus size={20} />
          </button>
        </div>

        <div className={`${glass} p-5`}>
          <div className="flex items-center justify-between mb-4">
            <button onClick={() => {
              if (viewMonth === 0) { setViewMonth(11); setViewYear(viewYear - 1) }
              else setViewMonth(viewMonth - 1)
            }} className="w-8 h-8 rounded-lg bg-white/60 flex items-center justify-center hover:bg-white/80">
              <ChevronLeft size={16} className="text-slate-600" />
            </button>
            <p className="font-bold text-slate-800 text-sm">{monthName}</p>
            <button onClick={() => {
              if (viewMonth === 11) { setViewMonth(0); setViewYear(viewYear + 1) }
              else setViewMonth(viewMonth + 1)
            }} className="w-8 h-8 rounded-lg bg-white/60 flex items-center justify-center hover:bg-white/80">
              <ChevronRight size={16} className="text-slate-600" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-2">
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => (
              <div key={d} className="text-center text-[10px] font-bold text-slate-400 uppercase">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: firstDay }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1
              const vrats = isVratDay(day)
              const hasVrat = vrats.length > 0
              const isToday = day === new Date().getDate()
                && viewMonth === new Date().getMonth()
                && viewYear === new Date().getFullYear()
              return (
                <button
                  key={day}
                  onClick={() => {
                    if (hasVrat) {
                      const type = vrats[0].vrat_type
                      setSelectedGuidance(VRAT_GUIDANCE[type] ? { type, ...VRAT_GUIDANCE[type] } : null)
                    }
                  }}
                  className={`aspect-square rounded-xl flex items-center justify-center text-xs font-semibold transition-all ${
                    hasVrat
                      ? 'bg-gradient-to-br from-amber-200 to-orange-200 text-orange-800 shadow-sm ring-2 ring-orange-300/50'
                      : isToday
                        ? 'bg-[#00C58A]/10 text-[#00C58A] ring-2 ring-[#00C58A]/30'
                        : 'text-slate-600 hover:bg-white/60'
                  }`}
                >
                  {day}
                </button>
              )
            })}
          </div>
        </div>

        {selectedGuidance && (
          <div className={`${glass} p-5`}>
            <div className="flex items-center justify-between mb-3">
              <p className="font-bold text-slate-800 text-sm">
                {getVratMeta(selectedGuidance.type).label} Guidance
              </p>
              <button onClick={() => setSelectedGuidance(null)}>
                <X size={16} className="text-slate-400" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <p className="text-[10px] font-black text-green-600 uppercase tracking-wider mb-1">Allowed Foods</p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedGuidance.allowed.map(f => (
                    <span key={f} className="text-[11px] bg-green-50 text-green-700 px-2 py-1 rounded-lg border border-green-100">
                      {f}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-[10px] font-black text-red-500 uppercase tracking-wider mb-1">Forbidden</p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedGuidance.forbidden.map(f => (
                    <span key={f} className="text-[11px] bg-red-50 text-red-600 px-2 py-1 rounded-lg border border-red-100">
                      {f}
                    </span>
                  ))}
                </div>
              </div>
              {selectedGuidance.tips && (
                <p className="text-xs text-slate-500 bg-amber-50 rounded-xl p-3 border border-amber-100">
                  {selectedGuidance.tips}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="space-y-3">
          <p className="text-xs font-black text-slate-400 uppercase tracking-wider px-1">
            Scheduled Fasts ({entries.length})
          </p>
          {entries.length === 0 && (
            <div className={`${glass} p-8 text-center`}>
              <span className="text-4xl block mb-3">🪷</span>
              <p className="text-slate-600 font-bold text-sm">No fasts scheduled</p>
              <p className="text-xs text-slate-400 mt-1">Add vrat entries for your family members</p>
            </div>
          )}
          {entries.map(entry => {
            const meta = getVratMeta(entry.vrat_type)
            return (
              <div key={entry.id} className={`${glass} p-4 flex items-center gap-3`}>
                <div className={`w-10 h-10 rounded-xl ${meta.color} flex items-center justify-center text-lg flex-shrink-0 border`}>
                  {meta.label.split(' ')[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-slate-800 text-sm">{meta.label.substring(meta.label.indexOf(' ') + 1)}</p>
                  <p className="text-[11px] text-slate-500">
                    {getMemberName(entry.member_id)} · {new Date(entry.start_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    {entry.start_date !== entry.end_date &&
                      ` – ${new Date(entry.end_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`
                    }
                  </p>
                </div>
                <button onClick={() => handleDelete(entry.id)}
                  className="w-8 h-8 rounded-lg bg-red-50 border border-red-100 flex items-center justify-center text-red-400 hover:bg-red-100 transition flex-shrink-0">
                  <Trash2 size={14} />
                </button>
              </div>
            )
          })}
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md max-h-[85vh] overflow-y-auto">
            <div className="p-6 space-y-5">
              <div className="flex items-center justify-between">
                <p className="font-black text-slate-800 text-lg">Add Vrat</p>
                <button onClick={() => { setShowForm(false); resetForm() }}
                  className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center">
                  <X size={16} className="text-slate-500" />
                </button>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-2">Family Member</label>
                <select value={formMemberId} onChange={e => setFormMemberId(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-700 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-400/40">
                  <option value="">Select member...</option>
                  {members.map(m => (
                    <option key={m.id} value={m.id}>{m.name} ({m.age}y)</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-2">Vrat Type</label>
                <div className="flex flex-wrap gap-2">
                  {VRAT_TYPES.map(v => (
                    <button key={v.value}
                      onClick={() => setFormVratType(v.value)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                        formVratType === v.value ? v.color : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                      }`}>
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-2">Start Date</label>
                  <input type="date" value={formStartDate} onChange={e => setFormStartDate(e.target.value)}
                    className="w-full px-3 py-3 rounded-xl border border-slate-200 text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/40" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-2">End Date</label>
                  <input type="date" value={formEndDate} onChange={e => setFormEndDate(e.target.value)}
                    className="w-full px-3 py-3 rounded-xl border border-slate-200 text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/40" />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-2">Notes (optional)</label>
                <input type="text" value={formNotes} onChange={e => setFormNotes(e.target.value)}
                  placeholder="Any special instructions..."
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/40" />
              </div>

              {error && <p className="text-red-500 text-xs">{error}</p>}

              <button onClick={handleSave} disabled={saving || !formMemberId || !formVratType || !formStartDate || !formEndDate}
                className="w-full py-3.5 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white font-bold text-sm disabled:opacity-50 flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-95 transition-all">
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                {saving ? 'Saving...' : 'Add Vrat Entry'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
