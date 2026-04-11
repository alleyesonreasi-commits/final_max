import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import {
  ShoppingCart, CheckCircle2, Circle, Loader2,
  RefreshCw, ChevronLeft, Sparkles, Leaf,
  Wallet, AlertTriangle, Package, Apple, Milk
} from 'lucide-react'

const glass     = 'bg-white/70 backdrop-blur-xl border border-white/50 rounded-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.08)]'
const glassDark = 'bg-slate-800/85 backdrop-blur-xl border border-white/10 rounded-[20px]'

const Bg = () => (
  <div className="fixed inset-0 -z-10 overflow-hidden">
    <div className="absolute inset-0 bg-gradient-to-br from-[#f0fdf9] via-[#e8f8ff] to-[#f5f0ff]"/>
    <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] rounded-full bg-[#00C58A]/10 blur-3xl"/>
    <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full bg-cyan-400/10 blur-3xl"/>
  </div>
)

function fmt(n) { return `₹${Number(n||0).toLocaleString('en-IN')}` }

function getCurrentWeekStart() {
  const now = new Date()
  const day = now.getDay()
  const diff = day === 0 ? -6 : 1 - day
  const d = new Date(now)
  d.setDate(now.getDate() + diff)
  d.setHours(0,0,0,0)
  return d.toISOString().split('T')[0]
}
function getCurrentMonthYear() {
  const n = new Date()
  return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}`
}

const CAT_META = {
  vegetables: { icon: Leaf,    bg: 'bg-green-50',  border: 'border-green-100', text: 'text-green-700',  dot: 'bg-green-500' },
  fruits:     { icon: Apple,   bg: 'bg-orange-50', border: 'border-orange-100',text: 'text-orange-700', dot: 'bg-orange-400' },
  dairy:      { icon: Milk,    bg: 'bg-blue-50',   border: 'border-blue-100',  text: 'text-blue-700',   dot: 'bg-blue-400' },
  protein:    { icon: Package, bg: 'bg-purple-50', border: 'border-purple-100',text: 'text-purple-700', dot: 'bg-purple-500' },
  herbs:      { icon: Leaf,    bg: 'bg-teal-50',   border: 'border-teal-100',  text: 'text-teal-700',   dot: 'bg-teal-400' },
}
function catMeta(cat) { return CAT_META[cat?.toLowerCase()] || CAT_META.vegetables }

function GroceryItem({ item, checked, onToggle, onShowProvenance }) {
  const meta = catMeta(item.category)
  const Icon = meta.icon
  return (
    <div
      className={`flex items-start gap-3 p-3.5 rounded-2xl border transition-all duration-200 cursor-pointer
        ${checked
          ? 'bg-slate-50/60 border-slate-100 opacity-60'
          : `${meta.bg} ${meta.border}`
        }`}
      onClick={onToggle}
    >
      <div className="mt-0.5 shrink-0">
        {checked
          ? <CheckCircle2 size={20} className="text-[#00C58A]"/>
          : <Circle size={20} className={meta.text}/>
        }
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <p className={`text-sm font-semibold leading-tight ${checked ? 'line-through text-slate-400' : 'text-slate-800'}`}>
            {item.name}
          </p>
          <span className={`text-xs font-bold shrink-0 ${checked ? 'text-slate-400' : meta.text}`}>
            {fmt(item.estimatedCost)}
          </span>
        </div>
        <p className={`text-xs mt-0.5 ${checked ? 'text-slate-400' : 'text-slate-500'}`}>
          {item.quantity}
          {item.note && ` • ${item.note}`}
        </p>
        {item.usedIn && item.usedIn.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1.5">
            {item.usedIn.slice(0, 3).map((r, i) => (
              <span key={i} className="text-[9px] bg-white/60 text-slate-500 px-1.5 py-0.5 rounded-md border border-white/50">
                {r}
              </span>
            ))}
            {item.usedIn.length > 3 && (
              <span className="text-[9px] text-slate-400 px-1 py-0.5">+{item.usedIn.length - 3}</span>
            )}
          </div>
        )}
      </div>
      {onShowProvenance && (
        <button onClick={(e) => { e.stopPropagation(); onShowProvenance(item.name) }}
          className="mt-1 shrink-0 text-[10px] font-bold text-[#00C58A] hover:underline">
          Info
        </button>
      )}
    </div>
  )
}

function Section({ title, subtitle, emoji, items, checkedKeys, onToggle,
                   totalBudget, loading, onRefresh, onShowProvenance, accent = '[#00C58A]' }) {
  const totalCost   = items.reduce((s, i) => s + (Number(i.estimatedCost)||0), 0)
  const checkedCost = items
    .filter(i => checkedKeys.has(i.name))
    .reduce((s, i) => s + (Number(i.estimatedCost)||0), 0)
  const remaining   = totalCost - checkedCost
  const pct         = totalCost > 0 ? Math.round((checkedCost / totalCost) * 100) : 0

  const groups = {}
  for (const item of items) {
    const cat = (item.category || 'other').toLowerCase()
    if (!groups[cat]) groups[cat] = []
    groups[cat].push(item)
  }
  const sortedCats = Object.keys(groups).sort()

  return (
    <div className={`${glass} overflow-hidden`}>
      <div className="px-5 pt-5 pb-4">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xl">{emoji}</span>
              <h2 className="text-base font-black text-slate-800">{title}</h2>
            </div>
            <p className="text-xs text-slate-400 font-medium">{subtitle}</p>
          </div>
          {onRefresh && (
            <button onClick={onRefresh} disabled={loading}
              className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-[#00C58A] transition-colors font-semibold disabled:opacity-40">
              {loading ? <Loader2 size={13} className="animate-spin"/> : <RefreshCw size={13}/>}
              Refresh
            </button>
          )}
        </div>

        {items.length > 0 && (
          <div className="mt-4">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-slate-500 font-medium">{pct}% ticked off</span>
              <span className="text-slate-500">{fmt(remaining)} remaining</span>
            </div>
            <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-[#00C58A] to-cyan-400 rounded-full transition-all duration-500"
                style={{ width: `${pct}%` }}/>
            </div>
          </div>
        )}
      </div>

      {totalBudget > 0 && (
        <div className="px-5 pb-3">
          <div className="flex items-center gap-2 bg-white/50 rounded-2xl px-3 py-2">
            <Wallet size={13} className="text-slate-400 shrink-0"/>
            <span className="text-xs text-slate-500">
              Budget: <span className="font-black text-slate-700">{fmt(totalBudget)}</span>
              {totalCost > totalBudget && (
                <span className="text-red-500 ml-2">Over by {fmt(totalCost - totalBudget)}</span>
              )}
              {totalCost <= totalBudget && totalCost > 0 && (
                <span className="text-green-600 ml-2">Within budget</span>
              )}
            </span>
          </div>
        </div>
      )}

      {loading && (
        <div className="flex flex-col items-center justify-center py-10 gap-3">
          <Loader2 size={28} className="text-[#00C58A] animate-spin"/>
          <p className="text-sm text-slate-400 font-medium">Generating your shopping list...</p>
          <p className="text-xs text-slate-400">AI is analyzing your 7-day meal plan</p>
        </div>
      )}

      {!loading && items.length === 0 && (
        <div className="px-5 pb-6 text-center">
          <ShoppingCart size={32} className="text-slate-200 mx-auto mb-2" strokeWidth={1.5}/>
          <p className="text-sm text-slate-400">No items yet.</p>
          {onRefresh && (
            <button onClick={onRefresh}
              className="mt-3 text-xs text-[#00C58A] font-bold hover:underline">
              Generate list
            </button>
          )}
        </div>
      )}

      {!loading && items.length > 0 && (
        <div className="px-4 pb-5 space-y-4">
          {sortedCats.map(cat => (
            <div key={cat}>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">
                {cat}
              </p>
              <div className="space-y-2">
                {groups[cat].map((item, i) => (
                  <GroceryItem
                    key={`${cat}-${i}`}
                    item={item}
                    checked={checkedKeys.has(item.name)}
                    onToggle={() => onToggle(item.name)}
                    onShowProvenance={onShowProvenance}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && items.length > 0 && (
        <div className="px-5 pb-5 border-t border-white/60 pt-3 flex justify-between items-center">
          <span className="text-xs text-slate-400">{items.length} items · {items.filter(i => checkedKeys.has(i.name)).length} ticked</span>
          <span className="text-sm font-black text-slate-800">{fmt(totalCost)}</span>
        </div>
      )}
    </div>
  )
}

export default function GroceryPage() {
  const { user }    = useAuth()
  const navigate    = useNavigate()

  const [loading,       setLoading]       = useState(true)
  const [error,         setError]         = useState('')
  const [family,        setFamily]        = useState(null)
  const [mealPlan,      setMealPlan]      = useState(null)
  const [budget,        setBudget]        = useState(null)
  const [staples,       setStaples]       = useState([])
  const [perishables,   setPerishables]   = useState([])
  const [bufferItems,   setBufferItems]   = useState([])
  const [perishLoading, setPerishLoading] = useState(false)
  const [perishError,   setPerishError]   = useState('')
  const [activeTab,     setActiveTab]     = useState('perishables')

  const [checked, setChecked] = useState({})

  const [pageMode,     setPageMode]     = useState('shopping')
  const [pantryItems,  setPantryItems]  = useState([])
  const [pantryLoad,   setPantryLoad]   = useState(false)
  const [newItem,      setNewItem]      = useState('')
  const [newQty,       setNewQty]       = useState('')
  const [newCat,       setNewCat]       = useState('vegetables')
  const [pantryError,  setPantryError]  = useState('')
  const [provenanceItem, setProvenanceItem] = useState(null)
  const [provenanceData, setProvenanceData] = useState(null)
  const [provenanceLoading, setProvenanceLoading] = useState(false)

  useEffect(() => {
    if (!mealPlan?.id) return
    const key = `nutrinext_grocery_${mealPlan.id}`
    try {
      const saved = localStorage.getItem(key)
      if (saved) setChecked(JSON.parse(saved))
    } catch (_) {}
  }, [mealPlan?.id])

  function saveChecked(planId, next) {
    try { localStorage.setItem(`nutrinext_grocery_${planId}`, JSON.stringify(next)) }
    catch (_) {}
  }

  function toggleItem(name) {
    if (!mealPlan?.id) return
    setChecked(prev => {
      const next = { ...prev, [name]: !prev[name] }
      saveChecked(mealPlan.id, next)
      return next
    })
  }

  function checkedSet(items) {
    return new Set(items.filter(i => checked[i.name]).map(i => i.name))
  }

  useEffect(() => {
    if (pageMode === 'pantry' && user) loadPantry()
  }, [pageMode, user])

  async function loadPantry() {
    setPantryLoad(true)
    try {
      if (!family?.id) return
      const { data, error: err } = await supabase
        .from('pantry_items')
        .select('*')
        .eq('family_id', family.id)
      if (err) throw new Error(err.message)
      setPantryItems(data || [])
    } catch(e) { setPantryError(e.message) }
    finally { setPantryLoad(false) }
  }

  async function addPantryItem() {
    if (!newItem.trim() || !family?.id) return
    try {
      const { data, error: err } = await supabase
        .from('pantry_items')
        .upsert({
          family_id: family.id,
          item_name: newItem.trim(),
          quantity: newQty.trim(),
          category: newCat,
          detected_via: 'manual',
        }, { onConflict: 'family_id,item_name' })
        .select()
        .single()
      if (err) throw new Error(err.message)
      setPantryItems(prev => [...prev.filter(p => p.item_name !== newItem.trim()), data])
      setNewItem(''); setNewQty('')
    } catch(e) { setPantryError(e.message) }
  }

  async function togglePantryItem(id, currentVal) {
    try {
      await supabase
        .from('pantry_items')
        .update({ is_available: !currentVal })
        .eq('id', id)
      setPantryItems(prev => prev.map(p => p.id === id ? { ...p, is_available: !currentVal } : p))
    } catch(e) { console.warn('Toggle pantry error:', e.message) }
  }

  async function deletePantryItem(id) {
    try {
      await supabase.from('pantry_items').delete().eq('id', id)
      setPantryItems(prev => prev.filter(p => p.id !== id))
    } catch(e) { console.warn('Delete pantry error:', e.message) }
  }

  useEffect(() => { if (user) loadData() }, [user])

  async function loadData() {
    setLoading(true); setError('')
    try {
      const { data: fam, error: famErr } = await supabase
        .from('families').select('*').eq('user_id', user.id).single()
      if (famErr || !fam) { setError('Family profile not found. Complete your profile first.'); setLoading(false); return }
      setFamily(fam)

      const { data: bud } = await supabase
        .from('monthly_budgets').select('*')
        .eq('family_id', fam.id).eq('month_year', getCurrentMonthYear())
        .maybeSingle()
      setBudget(bud || null)

      const ws = getCurrentWeekStart()
      const { data: plans } = await supabase
        .from('meal_plans').select('id, week_start, harmony_score, weekly_context, budget_input')
        .eq('family_id', fam.id).eq('week_start', ws).eq('generation_status', 'done')
        .order('created_at', { ascending: false }).limit(1)

      const plan = plans?.[0] || null
      setMealPlan(plan)

      if (!plan) { setLoading(false); return }

      const { data: lists } = await supabase
        .from('grocery_lists').select('*').eq('meal_plan_id', plan.id)

      const staplesRow    = lists?.find(l => l.list_type === 'staples')
      const bufferRow     = lists?.find(l => l.list_type === 'buffer')
      const perishRow     = lists?.find(l => l.list_type === 'perishables')

      const norm = items => (items || []).map(i => ({
        ...i,
        estimatedCost: i.estimated_cost_rs ?? i.estimatedCost ?? 0,
      }))
      setStaples(norm(staplesRow?.items))
      setBufferItems(norm(bufferRow?.items))
      setPerishables(norm(perishRow?.items))

      setLoading(false)

      if (!perishRow) {
        fetchPerishables(plan.id, fam.id)
      }
    } catch (err) {
      setError(err.message)
      setLoading(false)
    }
  }

  async function fetchProvenance(itemName) {
    if (!mealPlan?.id) return
    setProvenanceItem(itemName)
    setProvenanceLoading(true)
    setProvenanceData(null)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const headers = {}
      if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`
      const res = await fetch(
        `/api/grocery/item-provenance/${encodeURIComponent(itemName)}?meal_plan_id=${mealPlan.id}`,
        { headers }
      )
      if (res.ok) {
        const data = await res.json()
        setProvenanceData(data)
      }
    } catch {}
    setProvenanceLoading(false)
  }

  async function fetchPerishables(planId, familyId) {
    setPerishLoading(true); setPerishError('')
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const headers = {}
      if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`
      const res = await fetch(
        `/api/grocery/perishables?meal_plan_id=${planId}`,
        { headers }
      )
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      const items = (data.items || []).map(i => ({
        ...i,
        estimatedCost: i.estimated_cost_rs ?? i.estimatedCost ?? 0,
      }))
      setPerishables(items)
    } catch (err) {
      setPerishError('Could not generate shopping list: ' + err.message)
    } finally {
      setPerishLoading(false)
    }
  }

  const totalMonthly = budget?.total_monthly_budget || 0
  const eatingOut    = mealPlan?.weekly_context?.eating_out || 'none'
  let mult = 1.0
  if (eatingOut === '1_to_2_times') mult = 0.88
  if (eatingOut === 'frequently')   mult = 0.72
  const adj               = Math.round(totalMonthly * mult)
  const staplesBudget     = Math.round(adj * 0.40)
  const perishablesWeekly = budget?.daily_perishable_limit
    ? Math.round(budget.daily_perishable_limit * 7)
    : Math.round((adj * 0.50) / 30 * 7)
  const bufferBudget      = Math.round(adj * 0.10)

  const allItems      = [...staples, ...perishables, ...bufferItems]
  const totalItems    = allItems.length
  const totalCost     = allItems.reduce((s, i) => s + (Number(i.estimatedCost)||0), 0)
  const checkedCount  = allItems.filter(i => checked[i.name]).length
  const checkedCost   = allItems.filter(i => checked[i.name]).reduce((s, i) => s + (Number(i.estimatedCost)||0), 0)

  const TABS = [
    { id:'perishables', label:'Weekly Fresh',  count: perishables.length  },
    { id:'staples',     label:'Monthly Staples', count: staples.length    },
    { id:'buffer',      label:'Dry Fruits & Buffer', count: bufferItems.length },
  ]

  if (loading && pageMode === 'shopping') return (
    <div className="min-h-screen flex items-center justify-center"><Bg/>
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="animate-spin text-[#00C58A]" size={32}/>
        <p className="text-slate-500 text-sm font-medium">Loading grocery lists...</p>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen pb-24"><Bg/>
      <div className="max-w-2xl mx-auto px-4 pt-6 space-y-4">

        {/* ── Mode Toggle ──────────────────────────────────────────── */}
        <div className={`${glass} p-1.5 flex gap-1.5`}>
          {[
            { mode: 'shopping', icon: '🛒', label: 'Shopping List' },
            { mode: 'pantry',   icon: '🏠', label: 'My Pantry'     },
          ].map(({ mode, icon, label }) => (
            <button key={mode} onClick={() => setPageMode(mode)}
              className={`flex-1 py-2.5 rounded-2xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
                pageMode === mode
                  ? 'bg-[#00C58A] text-white shadow-sm'
                  : 'text-slate-500 hover:bg-white/60'
              }`}>
              <span>{icon}</span>{label}
            </button>
          ))}
        </div>

        {/* ── Pantry View ─────────────────────────────────────────── */}
        {pageMode === 'pantry' && (
          <div className="space-y-4">
            <div className={`${glass} p-5`}>
              <p className="text-xs font-black text-slate-400 uppercase tracking-wide mb-4">Add to Pantry</p>
              <div className="space-y-3">
                <input
                  type="text" value={newItem} placeholder="Item name (e.g. Spinach, Paneer)"
                  onChange={e => setNewItem(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addPantryItem() }}}
                  className="w-full px-4 py-3 rounded-2xl border border-white/50 bg-white/60 text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C58A]/40"
                />
                <div className="flex gap-2">
                  <input
                    type="text" value={newQty} placeholder="Qty (e.g. 500g, 1 bunch)"
                    onChange={e => setNewQty(e.target.value)}
                    className="flex-1 px-4 py-3 rounded-2xl border border-white/50 bg-white/60 text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C58A]/40"
                  />
                  <select value={newCat} onChange={e => setNewCat(e.target.value)}
                    className="px-3 py-3 rounded-2xl border border-white/50 bg-white/60 text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C58A]/40">
                    {['vegetables','fruits','dairy','grains','pulses','spices','other'].map(c => (
                      <option key={c} value={c}>{c.charAt(0).toUpperCase()+c.slice(1)}</option>
                    ))}
                  </select>
                </div>
                <button onClick={addPantryItem}
                  className="w-full py-3 rounded-2xl bg-gradient-to-br from-[#00C58A] to-[#00A572] text-white font-bold text-sm flex items-center justify-center gap-2">
                  + Add to Pantry
                </button>
              </div>
              {pantryError && <p className="text-red-500 text-xs mt-2">{pantryError}</p>}
            </div>

            {pantryLoad ? (
              <div className={`${glass} p-8 text-center`}>
                <div className="w-6 h-6 border-2 border-[#00C58A] border-t-transparent rounded-full animate-spin mx-auto mb-2"/>
                <p className="text-slate-400 text-sm">Loading pantry...</p>
              </div>
            ) : pantryItems.length === 0 ? (
              <div className={`${glass} p-8 text-center`}>
                <p className="text-4xl mb-3">🏠</p>
                <p className="text-slate-600 font-bold text-sm">Pantry is empty</p>
                <p className="text-slate-400 text-xs mt-1">Add items you have at home. We'll prioritize using them in your next meal plan.</p>
              </div>
            ) : (
              <div className={`${glass} p-5`}>
                <div className="flex items-center justify-between mb-4">
                  <p className="text-xs font-black text-slate-400 uppercase tracking-wide">
                    {pantryItems.filter(p => p.is_available).length} available · {pantryItems.filter(p => !p.is_available).length} used
                  </p>
                  <p className="text-[10px] text-[#00C58A] font-bold">✓ Will be used in next meal plan</p>
                </div>
                <div className="space-y-2">
                  {['vegetables','fruits','dairy','grains','pulses','spices','other'].map(cat => {
                    const catItems = pantryItems.filter(p => p.category === cat)
                    if (!catItems.length) return null
                    return (
                      <div key={cat}>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-wide mb-1.5 mt-3">{cat}</p>
                        {catItems.map(item => (
                          <div key={item.id} className={`flex items-center gap-3 px-4 py-3 rounded-2xl mb-1.5 border transition-all ${
                            item.is_available ? 'bg-white/60 border-white/50' : 'bg-slate-50/60 border-slate-100 opacity-50'
                          }`}>
                            <button onClick={() => togglePantryItem(item.id, item.is_available)}
                              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all shrink-0 ${
                                item.is_available ? 'border-[#00C58A] bg-[#00C58A]' : 'border-slate-300 bg-white'
                              }`}>
                              {item.is_available && <span className="text-white text-[10px] font-black">✓</span>}
                            </button>
                            <div className="flex-1 min-w-0">
                              <p className={`text-sm font-bold ${item.is_available ? 'text-slate-800' : 'text-slate-400 line-through'}`}>
                                {item.item_name}
                              </p>
                              {item.quantity && <p className="text-[10px] text-slate-400">{item.quantity}</p>}
                            </div>
                            <button onClick={() => deletePantryItem(item.id)}
                              className="w-7 h-7 rounded-xl bg-red-50 flex items-center justify-center text-red-400 hover:bg-red-100 transition shrink-0">
                              <span className="text-sm font-black">×</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            <div className={`${glass} p-4`}>
              <p className="text-xs font-bold text-[#00C58A] mb-1">💡 How Pantry Works</p>
              <p className="text-xs text-slate-500 leading-relaxed">
                Items marked ✓ available will be injected as priority ingredients into your next meal generation. 
                Mark items as used (uncheck) once consumed. Delete items you no longer have.
              </p>
            </div>
          </div>
        )}

        {/* ── Shopping List View (existing content) ─────────────────── */}
        {pageMode === 'shopping' && !mealPlan && (
          <div className={`${glass} p-8 text-center`}>
            <ShoppingCart size={40} className="mx-auto mb-4 text-slate-300" strokeWidth={1.5}/>
            <h2 className="text-xl font-black text-slate-800 mb-2">No Meal Plan Yet</h2>
            <p className="text-slate-500 text-sm mb-6 leading-relaxed">
              Generate your 7-day meal plan first — grocery lists are created automatically alongside it.
            </p>
            <button onClick={() => navigate('/meal-plan')}
              className="w-full py-3 px-5 rounded-2xl bg-gradient-to-br from-[#00C58A] to-[#00A572] text-white font-black text-sm">
              Go to Meal Plan
            </button>
          </div>
        )}

        {pageMode === 'shopping' && mealPlan && (<>
        <div className={`${glass} p-5`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button onClick={() => navigate('/meal-plan')}
                className="w-8 h-8 rounded-xl bg-white/60 border border-white/50 flex items-center justify-center hover:bg-white transition-colors">
                <ChevronLeft size={16} className="text-slate-600"/>
              </button>
              <div>
                <h1 className="text-xl font-black text-slate-800">Grocery Lists</h1>
                <p className="text-xs text-slate-400">Week of {mealPlan.week_start}</p>
              </div>
            </div>
            <ShoppingCart size={22} className="text-[#00C58A]"/>
          </div>
        </div>

        {error && (
          <div className={`${glass} p-4 flex gap-3`}>
            <AlertTriangle size={18} className="text-red-400 shrink-0 mt-0.5"/>
            <p className="text-red-600 text-sm font-medium">{error}</p>
          </div>
        )}

        {totalItems > 0 && (
          <div className={`${glassDark} p-5`}>
            <div className="flex items-center justify-between mb-4">
              <p className="text-white font-black text-sm">Shopping Summary</p>
              <span className="text-[10px] font-bold text-[#00C58A] bg-[#00C58A]/20 px-2.5 py-1 rounded-full">
                {checkedCount}/{totalItems} items
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3 mb-4">
              {[
                ['Staples',   staplesBudget,     staples.length,    '#10b981'],
                ['Weekly',    perishablesWeekly, perishables.length,'#06b6d4'],
                ['Buffer',    bufferBudget,      bufferItems.length, '#8b5cf6'],
              ].map(([label, bud, count, color]) => (
                <div key={label} className="bg-white/8 rounded-2xl p-3 text-center">
                  <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide">{label}</p>
                  <p className="text-sm font-black text-white mt-0.5">{fmt(bud)}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">{count} items</p>
                </div>
              ))}
            </div>
            <div className="h-1.5 bg-white/10 rounded-full overflow-hidden mb-2">
              <div
                className="h-full bg-gradient-to-r from-[#00C58A] to-cyan-400 rounded-full transition-all duration-700"
                style={{ width: totalItems > 0 ? `${Math.round(checkedCount/totalItems*100)}%` : '0%' }}
              />
            </div>
            <div className="flex justify-between text-xs text-slate-400">
              <span>{fmt(checkedCost)} spent</span>
              <span>{fmt(totalCost - checkedCost)} remaining</span>
            </div>
          </div>
        )}

        <div className="flex gap-2 overflow-x-auto pb-1">
          {TABS.map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-1.5
                ${activeTab === tab.id
                  ? 'bg-[#00C58A] text-white shadow-lg shadow-[#00C58A]/30'
                  : 'bg-white/60 text-slate-600 border border-white/50'
                }`}>
              {tab.label}
              {tab.count > 0 && (
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-black
                  ${activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {activeTab === 'perishables' && (
          <>
            {perishError && (
              <div className="bg-red-50 border border-red-100 rounded-2xl p-4 flex gap-3">
                <AlertTriangle size={16} className="text-red-400 mt-0.5 shrink-0"/>
                <div>
                  <p className="text-red-600 text-sm font-medium">{perishError}</p>
                  <button
                    onClick={() => fetchPerishables(mealPlan.id, family.id)}
                    className="text-red-600 text-xs underline mt-1">
                    Try again
                  </button>
                </div>
              </div>
            )}
            <Section
              title="Weekly Fresh Produce"
              subtitle="Vegetables, fruits, dairy & proteins for this week's meals"
              emoji="🥬"
              items={perishables}
              checkedKeys={checkedSet(perishables)}
              onShowProvenance={fetchProvenance}
              onToggle={toggleItem}
              totalBudget={perishablesWeekly}
              loading={perishLoading}
              onRefresh={() => fetchPerishables(mealPlan.id, family.id)}
            />
          </>
        )}

        {activeTab === 'staples' && (
          <Section
            title="Monthly Staples"
            subtitle="Bulk dry goods · Buy once this month"
            emoji="🏺"
            items={staples}
            checkedKeys={checkedSet(staples)}
            onShowProvenance={fetchProvenance}
            onToggle={toggleItem}
            totalBudget={staplesBudget}
            loading={false}
          />
        )}

        {activeTab === 'buffer' && (
          <Section
            title="Dry Fruits & Seasonal Fruits"
            subtitle="Monthly nutritional buffer · 10% of budget"
            emoji="🍎"
            items={bufferItems}
            checkedKeys={checkedSet(bufferItems)}
            onShowProvenance={fetchProvenance}
            onToggle={toggleItem}
            totalBudget={bufferBudget}
            loading={false}
          />
        )}

        <div className={`${glass} p-4`}>
          <div className="flex items-start gap-3">
            <Sparkles size={16} className="text-[#00C58A] mt-0.5 shrink-0"/>
            <div>
              <p className="text-xs font-bold text-slate-700">Prices are estimates</p>
              <p className="text-xs text-slate-400 leading-relaxed mt-0.5">
                Based on average Indian market rates for {family?.state_region || 'your region'}.
                Actual prices vary by local market. Tap any item to mark as purchased.
              </p>
            </div>
          </div>
        </div>

        <div className={`${glass} p-4 flex gap-3`}>
          <Package size={16} className="text-[#00C58A] mt-0.5 shrink-0"/>
          <div className="flex-1">
            <p className="text-xs font-bold text-slate-700 mb-1">Scan Your Pantry</p>
            <p className="text-xs text-slate-400 mb-2">Photograph your fridge or pantry — AI detects what you already have.</p>
            <button onClick={() => navigate('/pantry-scan')}
              className="text-xs font-black text-[#00C58A] hover:underline">Open Pantry Scanner →</button>
          </div>
        </div>

        <LeftoverTracker/>
        </>)}

      </div>

      {provenanceItem && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end justify-center p-4"
          onClick={() => setProvenanceItem(null)}>
          <div className="bg-white rounded-3xl w-full max-w-md max-h-[60vh] overflow-y-auto animate-in slide-in-from-bottom"
            onClick={e => e.stopPropagation()}>
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-xs font-black text-slate-400 uppercase tracking-wider">Item Provenance</p>
                  <p className="font-bold text-slate-800 text-lg mt-1">{provenanceItem}</p>
                </div>
                <button onClick={() => setProvenanceItem(null)}
                  className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center">
                  <span className="text-slate-500 text-lg font-bold">×</span>
                </button>
              </div>

              {provenanceLoading && (
                <div className="py-8 text-center">
                  <Loader2 size={24} className="animate-spin text-[#00C58A] mx-auto mb-2" />
                  <p className="text-xs text-slate-400">Looking up recipes...</p>
                </div>
              )}

              {provenanceData && (
                <div className="space-y-3">
                  <p className="text-xs font-bold text-slate-500">
                    Used in {provenanceData.recipes?.length || 0} recipe(s)
                  </p>
                  {(provenanceData.recipes || []).map((recipe, i) => (
                    <div key={i} className="bg-slate-50 rounded-2xl p-4">
                      <p className="font-bold text-slate-800 text-sm">{recipe.recipeName || recipe.recipe_name}</p>
                      <p className="text-xs text-slate-500 mt-1">
                        {recipe.day} · {recipe.slot || recipe.meal_slot}
                      </p>
                      {recipe.quantity && (
                        <p className="text-xs text-[#00C58A] font-semibold mt-1">
                          Qty: {recipe.quantity}
                        </p>
                      )}
                    </div>
                  ))}
                  {(!provenanceData.recipes || provenanceData.recipes.length === 0) && (
                    <p className="text-sm text-slate-400 text-center py-4">
                      No provenance data available for this item.
                    </p>
                  )}
                </div>
              )}

              {!provenanceLoading && !provenanceData && (
                <p className="text-sm text-slate-400 text-center py-4">
                  Could not load provenance data.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function LeftoverTracker() {
  const [leftovers, setLeftovers] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ ingredient_name: '', quantity_estimate: '', expires_hours: '48' })
  const [showForm, setShowForm] = useState(false)

  async function apiFetch(path, opts = {}) {
    const { data: { session } } = await supabase.auth.getSession()
    return fetch(path, {
      ...opts,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}`, ...(opts.headers || {}) }
    })
  }

  async function loadLeftovers() {
    try {
      const res = await apiFetch('/api/leftovers')
      if (res.ok) { const d = await res.json(); setLeftovers(d.leftovers || []) }
    } catch (_) {}
    setLoading(false)
  }

  useEffect(() => { loadLeftovers() }, [])

  async function addLeftover(e) {
    e.preventDefault()
    if (!form.ingredient_name) return
    await apiFetch('/api/leftovers', { method: 'POST', body: JSON.stringify(form) })
    setForm({ ingredient_name: '', quantity_estimate: '', expires_hours: '48' })
    setShowForm(false)
    loadLeftovers()
  }

  async function markUsed(id) {
    await apiFetch(`/api/leftovers/${id}`, { method: 'PATCH' })
    loadLeftovers()
  }

  function timeLeft(expiresAt) {
    const hrs = Math.round((new Date(expiresAt) - new Date()) / 3600000)
    if (hrs < 1) return 'Expiring soon!'
    if (hrs < 24) return `${hrs}h left`
    return `${Math.round(hrs / 24)}d left`
  }

  const glass = 'bg-white/70 backdrop-blur-xl border border-white/50 rounded-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.08)]'

  return (
    <div className={`${glass} p-5`}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-lg">🥘</span>
          <span className="font-black text-slate-800 text-sm">Leftover Tracker</span>
        </div>
        <button onClick={() => setShowForm(!showForm)}
          className="text-xs font-bold text-[#00C58A] bg-[#00C58A]/10 px-3 py-1.5 rounded-full border border-[#00C58A]/20">
          + Add
        </button>
      </div>

      {showForm && (
        <form onSubmit={addLeftover} className="mb-4 space-y-2.5">
          <input placeholder="Ingredient (e.g. Dal leftover)" value={form.ingredient_name}
            onChange={e => setForm(f => ({ ...f, ingredient_name: e.target.value }))}
            className="w-full px-4 py-2.5 rounded-2xl border border-white/50 bg-white/60 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C58A]/40"/>
          <div className="flex gap-2">
            <input placeholder="Qty (e.g. 2 cups)" value={form.quantity_estimate}
              onChange={e => setForm(f => ({ ...f, quantity_estimate: e.target.value }))}
              className="flex-1 px-4 py-2.5 rounded-2xl border border-white/50 bg-white/60 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C58A]/40"/>
            <select value={form.expires_hours} onChange={e => setForm(f => ({ ...f, expires_hours: e.target.value }))}
              className="px-3 py-2.5 rounded-2xl border border-white/50 bg-white/60 text-sm focus:outline-none">
              <option value="12">12h</option><option value="24">1 day</option>
              <option value="48">2 days</option><option value="72">3 days</option>
            </select>
          </div>
          <button type="submit" className="w-full py-2.5 rounded-2xl bg-gradient-to-br from-[#00C58A] to-[#00A572] text-white font-bold text-sm">
            Save Leftover
          </button>
        </form>
      )}

      {loading ? (
        <p className="text-slate-400 text-xs text-center py-4">Loading...</p>
      ) : leftovers.length === 0 ? (
        <p className="text-slate-400 text-xs text-center py-4">No leftovers tracked. Add items to reduce food waste!</p>
      ) : (
        <div className="space-y-2">
          {leftovers.map(l => {
            const hrs = Math.round((new Date(l.expires_at) - new Date()) / 3600000)
            const urgent = hrs < 12
            return (
              <div key={l.id} className={`flex items-center gap-3 px-4 py-3 rounded-2xl border ${urgent ? 'bg-amber-50/70 border-amber-200' : 'bg-white/50 border-white/60'}`}>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-slate-800 text-sm truncate">{l.ingredient_name}</p>
                  <p className="text-xs text-slate-400">{l.quantity_estimate} · <span className={urgent ? 'text-amber-600 font-bold' : ''}>{timeLeft(l.expires_at)}</span></p>
                </div>
                <button onClick={() => markUsed(l.id)}
                  className="text-xs font-bold text-slate-400 hover:text-[#00C58A] transition">Used ✓</button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
