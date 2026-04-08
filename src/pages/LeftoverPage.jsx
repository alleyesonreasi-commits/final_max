import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import { ArrowLeft, Plus, Trash2, CheckCircle2, Clock, AlertTriangle, Loader2 } from 'lucide-react'

const glass     = 'bg-white/70 backdrop-blur-xl border border-white/50 rounded-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.08)]'
const glassDark = 'bg-slate-900/85 backdrop-blur-xl border border-white/10 rounded-[20px]'
const btnGreen  = 'px-5 py-3 rounded-2xl font-bold text-sm text-white hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2'

function Bg() {
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden"
      style={{background:'linear-gradient(135deg,#f0fdf9 0%,#fefce8 50%,#fff7ed 100%)'}}>
      <div className="absolute -top-20 -left-20 w-80 h-80 rounded-full opacity-30"
        style={{background:'radial-gradient(circle,#fde68a,transparent 70%)',filter:'blur(60px)'}}/>
      <div className="absolute bottom-0 right-0 w-72 h-72 rounded-full opacity-20"
        style={{background:'radial-gradient(circle,#6ee7b7,transparent 70%)',filter:'blur(50px)'}}/>
    </div>
  )
}

function timeLeft(createdAt) {
  const created  = new Date(createdAt)
  const expiresAt = new Date(created.getTime() + 48 * 60 * 60 * 1000)
  const now = new Date()
  const diffMs = expiresAt - now
  if (diffMs <= 0) return { label: 'Expired', urgent: true, expired: true }
  const diffH = Math.floor(diffMs / (1000 * 60 * 60))
  const diffM = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60))
  if (diffH < 6) return { label: `${diffH}h ${diffM}m left`, urgent: true, expired: false }
  return { label: `${diffH}h left`, urgent: false, expired: false }
}

export default function LeftoverPage() {
  const { user }   = useAuth()
  const navigate   = useNavigate()
  const [family,   setFamily]   = useState(null)
  const [leftovers,setLeftovers]= useState([])
  const [loading,  setLoading]  = useState(true)
  const [saving,   setSaving]   = useState(false)
  const [name,     setName]     = useState('')
  const [quantity, setQuantity] = useState('')
  const [notes,    setNotes]    = useState('')
  const [showForm, setShowForm] = useState(false)

  useEffect(() => { if (user) load() }, [user])

  async function load() {
    setLoading(true)
    try {
      const { data: fams } = await supabase.from('families').select('id').eq('user_id', user.id).limit(1)
      if (!fams?.length) { setLoading(false); return }
      setFamily(fams[0])

      const session = (await supabase.auth.getSession()).data.session
      if (!session) { setLoading(false); return }

      const res = await fetch('/api/leftovers', {
        headers: { Authorization: `Bearer ${session.access_token}` }
      })
      const data = await res.json()
      setLeftovers(data.leftovers || [])
    } catch (err) {
      console.error('[Leftovers] load error:', err.message)
    } finally {
      setLoading(false)
    }
  }

  async function addLeftover() {
    if (!name.trim()) return
    setSaving(true)
    try {
      const session = (await supabase.auth.getSession()).data.session
      if (!session) return
      const res = await fetch('/api/leftovers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ name: name.trim(), quantity: quantity.trim(), notes: notes.trim() }),
      })
      const data = await res.json()
      if (data.leftover) {
        setLeftovers(prev => [data.leftover, ...prev])
        setName(''); setQuantity(''); setNotes(''); setShowForm(false)
      }
    } catch (err) {
      console.error('[Leftovers] add error:', err.message)
    } finally {
      setSaving(false)
    }
  }

  async function markUsed(id) {
    try {
      const session = (await supabase.auth.getSession()).data.session
      if (!session) return
      await fetch(`/api/leftovers/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ used_up: true }),
      })
      setLeftovers(prev => prev.map(l => l.id === id ? { ...l, used_up: true } : l))
    } catch (err) {
      console.error('[Leftovers] mark used error:', err.message)
    }
  }

  const active  = leftovers.filter(l => !l.used_up)
  const usedUp  = leftovers.filter(l => l.used_up)
  const urgent  = active.filter(l => { const t = timeLeft(l.created_at); return t.urgent && !t.expired })
  const expired = active.filter(l => timeLeft(l.created_at).expired)

  return (
    <div className="min-h-screen pb-24"><Bg/>
      <header className="sticky top-0 z-20 bg-white/85 backdrop-blur-md border-b border-slate-100">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3">
          <button onClick={() => navigate('/dashboard')}
            className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center hover:bg-slate-200 transition shrink-0">
            <ArrowLeft size={18} className="text-slate-600"/>
          </button>
          <div className="flex-1">
            <p className="text-[10px] text-amber-600 font-black uppercase tracking-widest">NutriNext</p>
            <p className="text-sm font-black text-slate-800">Leftover Tracker</p>
          </div>
          <button
            onClick={() => setShowForm(f => !f)}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-white transition"
            style={{background:'linear-gradient(135deg,#f59e0b,#d97706)'}}>
            <Plus size={18}/>
          </button>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 pt-5 space-y-4">

        {showForm && (
          <div className={`${glass} p-5`}>
            <p className="text-sm font-black text-slate-800 mb-4">Add Leftover</p>
            <div className="space-y-3">
              <input
                type="text" value={name} onChange={e => setName(e.target.value)}
                placeholder="What's left? (e.g. Dal Makhani, Roti, Sabzi)"
                className="w-full px-4 py-3 rounded-2xl border border-white/50 bg-white/80 text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/40"/>
              <input
                type="text" value={quantity} onChange={e => setQuantity(e.target.value)}
                placeholder="Quantity (e.g. 2 bowls, half pot)"
                className="w-full px-4 py-3 rounded-2xl border border-white/50 bg-white/80 text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/40"/>
              <input
                type="text" value={notes} onChange={e => setNotes(e.target.value)}
                placeholder="Notes (optional — e.g. no salt version for Papa)"
                className="w-full px-4 py-3 rounded-2xl border border-white/50 bg-white/80 text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/40"/>
              <button onClick={addLeftover} disabled={!name.trim() || saving}
                className={`${btnGreen} w-full disabled:opacity-50`}
                style={{background:'linear-gradient(135deg,#f59e0b,#d97706)'}}>
                {saving ? <Loader2 size={16} className="animate-spin"/> : <Plus size={16}/>}
                {saving ? 'Saving...' : 'Add to Tracker (48h countdown starts now)'}
              </button>
            </div>
          </div>
        )}

        <div className={`${glassDark} p-4`}>
          <div className="flex items-center gap-2 mb-2">
            <Clock size={15} className="text-amber-400"/>
            <p className="text-white font-black text-sm">48-Hour Freshness Tracker</p>
          </div>
          <p className="text-slate-400 text-xs leading-relaxed">
            Add any leftover from today's cooking. We track freshness for 48 hours and alert you before it expires.
            Use it in tomorrow's meal to reduce food waste.
          </p>
          <div className="flex gap-4 mt-3">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-green-400"/>
              <span className="text-xs text-slate-400">Fresh (&gt;6h)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-amber-400"/>
              <span className="text-xs text-slate-400">Use soon (&lt;6h)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-red-400"/>
              <span className="text-xs text-slate-400">Expired</span>
            </div>
          </div>
        </div>

        {loading && (
          <div className="flex justify-center py-10">
            <Loader2 size={28} className="animate-spin text-amber-500"/>
          </div>
        )}

        {urgent.length > 0 && (
          <div>
            <p className="text-xs font-black text-amber-600 uppercase tracking-widest mb-2 flex items-center gap-1.5">
              <AlertTriangle size={12}/> Use These Soon
            </p>
            <div className="space-y-3">
              {urgent.map(l => {
                const t = timeLeft(l.created_at)
                return (
                  <div key={l.id} className="bg-amber-50 border border-amber-100 rounded-[20px] p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <p className="font-black text-slate-800 text-sm">{l.name}</p>
                        {l.quantity && <p className="text-xs text-slate-500 mt-0.5">{l.quantity}</p>}
                        {l.notes && <p className="text-xs text-amber-700 mt-1 italic">{l.notes}</p>}
                      </div>
                      <span className="text-xs font-bold text-amber-600 bg-amber-100 px-2.5 py-1 rounded-full shrink-0">{t.label}</span>
                    </div>
                    <button onClick={() => markUsed(l.id)}
                      className="mt-3 flex items-center gap-1.5 text-xs font-bold text-[#00956A] hover:text-[#00C58A] transition">
                      <CheckCircle2 size={14}/> Mark as Used Up
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {expired.length > 0 && (
          <div>
            <p className="text-xs font-black text-red-500 uppercase tracking-widest mb-2 flex items-center gap-1.5">
              <AlertTriangle size={12}/> Expired — Discard
            </p>
            <div className="space-y-3">
              {expired.map(l => (
                <div key={l.id} className="bg-red-50 border border-red-100 rounded-[20px] p-4 shadow-sm opacity-75">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <p className="font-black text-slate-600 text-sm line-through">{l.name}</p>
                      {l.quantity && <p className="text-xs text-slate-400">{l.quantity}</p>}
                    </div>
                    <span className="text-xs font-bold text-red-600 bg-red-100 px-2.5 py-1 rounded-full shrink-0">Expired</span>
                  </div>
                  <button onClick={() => markUsed(l.id)}
                    className="mt-2 text-xs text-red-400 hover:text-red-600 font-semibold transition">
                    Mark Discarded
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {active.filter(l => { const t = timeLeft(l.created_at); return !t.urgent && !t.expired }).length > 0 && (
          <div>
            <p className="text-xs font-black text-[#00956A] uppercase tracking-widest mb-2">
              Fresh — Use Today or Tomorrow
            </p>
            <div className="space-y-3">
              {active.filter(l => { const t = timeLeft(l.created_at); return !t.urgent && !t.expired }).map(l => {
                const t = timeLeft(l.created_at)
                return (
                  <div key={l.id} className={`${glass} p-4`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <p className="font-black text-slate-800 text-sm">{l.name}</p>
                        {l.quantity && <p className="text-xs text-slate-500 mt-0.5">{l.quantity}</p>}
                        {l.notes && <p className="text-xs text-slate-500 mt-1 italic">{l.notes}</p>}
                      </div>
                      <span className="text-xs font-semibold text-[#00956A] bg-[#00C58A]/10 px-2.5 py-1 rounded-full shrink-0">{t.label}</span>
                    </div>
                    <button onClick={() => markUsed(l.id)}
                      className="mt-3 flex items-center gap-1.5 text-xs font-bold text-[#00956A] hover:text-[#00C58A] transition">
                      <CheckCircle2 size={14}/> Mark as Used Up
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {!loading && active.length === 0 && (
          <div className={`${glass} p-10 text-center`}>
            <div className="text-4xl mb-3">🍛</div>
            <p className="font-black text-slate-700 text-sm">No leftovers tracked</p>
            <p className="text-slate-400 text-xs mt-1 leading-relaxed">
              After cooking, tap + to add leftovers. We'll remind you before they expire.
            </p>
            <button onClick={() => setShowForm(true)}
              className={`${btnGreen} mt-5 mx-auto`}
              style={{background:'linear-gradient(135deg,#f59e0b,#d97706)'}}>
              <Plus size={15}/> Add Your First Leftover
            </button>
          </div>
        )}

        {usedUp.length > 0 && (
          <div>
            <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Used Up / Discarded</p>
            <div className="space-y-2">
              {usedUp.slice(0, 5).map(l => (
                <div key={l.id} className="flex items-center gap-3 px-4 py-3 bg-white/40 border border-white/30 rounded-2xl opacity-60">
                  <CheckCircle2 size={14} className="text-[#00C58A] shrink-0"/>
                  <p className="text-xs text-slate-600 line-through">{l.name}</p>
                  {l.quantity && <p className="text-xs text-slate-400 ml-auto">{l.quantity}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
