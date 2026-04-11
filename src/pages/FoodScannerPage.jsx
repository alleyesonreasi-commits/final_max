import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAppStore } from '../lib/store'
import { ArrowLeft, Camera, Loader2, Scan, Minus, Plus } from 'lucide-react'

const glass = 'bg-white/70 backdrop-blur-xl border border-white/50 rounded-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.08)]'
const glassDark = 'bg-slate-800/85 backdrop-blur-xl border border-white/10 rounded-[20px]'

const Bg = () => (
  <div className="fixed inset-0 -z-10 overflow-hidden">
    <div className="absolute inset-0 bg-gradient-to-br from-[#f0fdf9] via-[#e8f8ff] to-[#f5f0ff]"/>
    <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] rounded-full bg-[#00C58A]/10 blur-3xl"/>
    <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full bg-cyan-400/10 blur-3xl"/>
  </div>
)

const QTY_PRESETS = [0.5, 1, 1.5, 2]

export default function FoodScannerPage() {
  const [image, setImage] = useState(null)
  const [preview, setPreview] = useState(null)
  const [result, setResult] = useState(null)
  const [fridgeResult, setFridgeResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [logMsg, setLogMsg] = useState('')
  const [quantities, setQuantities] = useState({})
  const [mode, setMode] = useState('food')
  const fileRef = useRef()
  const navigate = useNavigate()
  const { currentMemberId } = useAppStore()

  function getQty(idx) { return quantities[idx] ?? 1 }
  function setQty(idx, val) {
    const v = Math.max(0.25, Math.round(val * 4) / 4)
    setQuantities(prev => ({ ...prev, [idx]: v }))
  }

  function handleFile(e) {
    const file = e.target.files[0]
    if (!file) return
    setResult(null); setFridgeResult(null); setError(''); setLogMsg(''); setQuantities({})
    const reader = new FileReader()
    reader.onload = ev => {
      setPreview(ev.target.result)
      const base64 = ev.target.result.split(',')[1]
      setImage({ base64, mimeType: file.type })
    }
    reader.readAsDataURL(file)
  }

  async function scanFood() {
    if (!image) return
    setLoading(true); setError(''); setQuantities({})
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/nutrition/food-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ imageBase64: image.base64, mimeType: image.mimeType })
      })
      if (!res.ok) throw new Error((await res.json()).error || 'Scan failed')
      setResult(await res.json())
      setFridgeResult(null)
    } catch (err) { setError(err.message) }
    setLoading(false)
  }

  async function scanFridge() {
    if (!image) return
    setLoading(true); setError('')
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const { data: { user } } = await supabase.auth.getUser()
      const { data: familyData } = await supabase
        .from('families').select('id').eq('user_id', user.id).single()

      const res = await fetch('/api/recipe-gen/from-fridge-scan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          imageBase64: image.base64,
          mimeType: image.mimeType,
          familyId: familyData.id,
        }),
      })

      if (!res.ok) throw new Error((await res.json()).error || 'Scan failed')
      setFridgeResult(await res.json())
      setResult(null)
    } catch (err) { setError(err.message) }
    setLoading(false)
  }

  async function logToNutrition(item, idx) {
    const qty = getQty(idx)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data: family } = await supabase.from('families').select('id').eq('user_id', user.id).single()
      if (!family) return
      const { data: members } = await supabase.from('family_members').select('id').eq('family_id', family.id)
      if (!members?.length) return
      const memberId = (currentMemberId && members.find(m => m.id === currentMemberId))
        ? currentMemberId
        : members[0].id
      const mealHour = new Date().getHours()
      const mealType = mealHour < 11 ? 'breakfast' : mealHour < 15 ? 'lunch' : mealHour < 18 ? 'snack' : 'dinner'
      const logRes = await fetch('/api/nutrition-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({
          member_id: memberId,
          meal_type: mealType,
          food_description: `${item.name} (${qty}x ${item.serving})`,
          calories: Math.round((item.calories || 0) * qty),
          protein_g: Math.round((item.protein || 0) * qty * 10) / 10,
          carbs_g: Math.round((item.carbs || 0) * qty * 10) / 10,
          fat_g: Math.round((item.fat || 0) * qty * 10) / 10
        })
      })
      if (!logRes.ok) { setLogMsg('Failed to log — try again'); setTimeout(() => setLogMsg(''), 2000); return }
      setLogMsg(`Logged ${item.name} (${qty}x)`)
      setTimeout(() => setLogMsg(''), 2000)
    } catch (_) { setLogMsg('Failed to log — try again'); setTimeout(() => setLogMsg(''), 2000) }
  }

  return (
    <div className="min-h-screen pb-24"><Bg/>
      <div className="max-w-2xl mx-auto px-4 pt-6 space-y-4">

        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)}
            className="w-9 h-9 rounded-2xl bg-white/60 border border-white/50 flex items-center justify-center">
            <ArrowLeft size={18} className="text-slate-500"/>
          </button>
          <div>
            <h1 className="text-xl font-black text-slate-800">Food Scanner</h1>
            <p className="text-xs text-slate-400">Scan your meal or fridge for AI insights</p>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setMode('food')}
            className={`flex-1 py-2.5 rounded-2xl text-sm font-bold border transition-all ${
              mode === 'food'
                ? 'bg-[#00C58A] text-white border-[#00C58A]'
                : 'bg-white/60 text-slate-600 border-white/50'
            }`}>
            Meal Scan
          </button>
          <button
            onClick={() => setMode('fridge')}
            className={`flex-1 py-2.5 rounded-2xl text-sm font-bold border transition-all ${
              mode === 'fridge'
                ? 'bg-[#00C58A] text-white border-[#00C58A]'
                : 'bg-white/60 text-slate-600 border-white/50'
            }`}>
            Fridge Scan
          </button>
        </div>

        <div className={`${glass} p-6 text-center`}>
          {preview ? (
            <img src={preview} alt="Food" className="w-full max-h-72 object-cover rounded-2xl mb-4"/>
          ) : (
            <div onClick={() => fileRef.current.click()}
              className="border-2 border-dashed border-slate-200 rounded-2xl py-16 cursor-pointer hover:border-[#00C58A]/40 transition-colors">
              <Camera size={40} className="mx-auto mb-3 text-slate-300"/>
              <p className="text-slate-500 text-sm font-medium">
                {mode === 'food'
                  ? 'Tap to upload or take a photo of your food'
                  : 'Tap to photograph your fridge or pantry'}
              </p>
              <p className="text-slate-400 text-xs mt-1">Supports camera capture on mobile</p>
            </div>
          )}
          <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={handleFile} className="hidden"/>
          <div className="flex gap-3 mt-4">
            <button onClick={() => fileRef.current.click()}
              className="flex-1 py-3 rounded-2xl bg-white/60 border border-white/50 text-slate-700 font-bold text-sm flex items-center justify-center gap-2">
              <Camera size={16}/> {preview ? 'Change Photo' : 'Choose Photo'}
            </button>
            {image && (
              <button onClick={mode === 'food' ? scanFood : scanFridge} disabled={loading}
                className="flex-1 py-3 rounded-2xl bg-gradient-to-br from-[#00C58A] to-[#00A572] text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60">
                {loading ? <><Loader2 size={16} className="animate-spin"/> Scanning...</> : <><Scan size={16}/> {mode === 'food' ? 'Scan Food' : 'Scan Fridge'}</>}
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
            <p className="text-red-600 text-sm font-medium">{error}</p>
          </div>
        )}

        {logMsg && (
          <div className="bg-green-50 border border-green-200 rounded-2xl p-3 text-center">
            <p className="text-green-700 text-sm font-bold">{logMsg}</p>
          </div>
        )}

        {fridgeResult && (
          <div className="space-y-4">
            <div className={`${glass} p-4`}>
              <h3 className="font-bold text-slate-700 mb-2">Found in your fridge</h3>
              <div className="flex flex-wrap gap-2">
                {(fridgeResult.detectedIngredients || []).map(ing => (
                  <span key={ing}
                    className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-100
                               rounded-full text-sm font-medium">
                    {ing}
                  </span>
                ))}
              </div>
              {fridgeResult.confidence && (
                <p className="text-[10px] text-slate-400 mt-2">
                  Confidence: <span className="font-bold capitalize">{fridgeResult.confidence}</span>
                </p>
              )}
            </div>

            <h3 className="font-bold text-slate-700">You can make</h3>

            {(fridgeResult.suggestedRecipes || []).map(recipe => (
              <div key={recipe.name} className={`${glass} p-4 space-y-2`}>
                <div className="flex items-start justify-between">
                  <h4 className="font-bold text-slate-800">{recipe.name}</h4>
                  <span className="text-xs text-slate-400">~{recipe.kcalEstimate} kcal</span>
                </div>
                <p className="text-xs text-slate-500">{recipe.cookTimeMinutes} min · {recipe.servings} servings</p>

                {recipe.suitableFor?.length > 0 && (
                  <div className="flex gap-1.5 flex-wrap">
                    {recipe.suitableFor.map(tag => (
                      <span key={tag} className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100 font-medium">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                {recipe.missingIngredients?.length > 0 && (
                  <p className="text-xs text-amber-600 bg-amber-50 rounded-lg px-2 py-1">
                    Also need: {recipe.missingIngredients.join(', ')}
                  </p>
                )}

                <details className="mt-2">
                  <summary className="text-sm font-semibold text-emerald-600 cursor-pointer">
                    View Steps
                  </summary>
                  <ol className="mt-2 space-y-1">
                    {(recipe.steps || []).map((step, i) => (
                      <li key={i} className="text-sm text-slate-600 flex gap-2">
                        <span className="text-emerald-500 font-bold shrink-0">{i + 1}.</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </details>

                <button
                  onClick={() => navigate('/recipe', { state: { mealName: recipe.name, memberPlates: {} } })}
                  className="w-full mt-2 py-2 rounded-xl bg-emerald-500 text-white font-bold text-sm
                             hover:bg-emerald-600 active:scale-95 transition-all">
                  Cook This
                </button>
              </div>
            ))}
          </div>
        )}

        {result && (
          <div className={`${glass} p-5`}>
            <h2 className="font-black text-slate-800 mb-4 flex items-center gap-2">
              <Scan size={18} className="text-[#00C58A]"/> Scan Results
            </h2>
            <div className="space-y-3">
              {result.items?.map((rawItem, i) => {
                const item = {
                  ...rawItem,
                  calories: rawItem.calories || 0,
                  protein: rawItem.protein || rawItem.protein_g || 0,
                  carbs: rawItem.carbs || rawItem.carbs_g || 0,
                  fat: rawItem.fat || rawItem.fat_g || 0,
                }
                const qty = getQty(i)
                return (
                  <div key={i} className="bg-white/50 border border-white/60 rounded-2xl p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-bold text-slate-800 text-sm">{item.name}</p>
                        <p className="text-slate-400 text-xs">{item.serving}</p>
                      </div>
                      <button onClick={() => logToNutrition(item, i)}
                        className="text-[10px] font-bold text-[#00C58A] bg-[#00C58A]/10 px-3 py-1.5 rounded-full border border-[#00C58A]/20 whitespace-nowrap">
                        + Log {qty !== 1 ? `(${qty}x)` : ''}
                      </button>
                    </div>

                    <div className="flex items-center gap-2 mb-3 bg-slate-50/80 rounded-xl px-3 py-2">
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">Qty</span>
                      <button onClick={() => setQty(i, getQty(i) - 0.5)}
                        className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-500 active:bg-slate-100">
                        <Minus size={12}/>
                      </button>
                      <div className="flex gap-1">
                        {QTY_PRESETS.map(p => (
                          <button key={p} onClick={() => setQty(i, p)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                              qty === p
                                ? 'bg-[#00C58A] text-white shadow-sm'
                                : 'bg-white border border-slate-200 text-slate-600'
                            }`}>
                            {p}x
                          </button>
                        ))}
                      </div>
                      <button onClick={() => setQty(i, getQty(i) + 0.5)}
                        className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-500 active:bg-slate-100">
                        <Plus size={12}/>
                      </button>
                      <input
                        type="number" min="0.25" step="0.25"
                        value={qty}
                        onChange={e => { const v = parseFloat(e.target.value); if (v > 0) setQty(i, v) }}
                        className="w-12 text-center text-xs font-black text-slate-700 bg-white border border-slate-200 rounded-lg py-1 focus:outline-none focus:ring-1 focus:ring-[#00C58A]/40"
                      />
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      {[
                        ['Calories', Math.round(item.calories * qty), 'kcal', 'text-amber-600'],
                        ['Protein', Math.round(item.protein * qty * 10) / 10, 'g', 'text-blue-600'],
                        ['Carbs', Math.round(item.carbs * qty * 10) / 10, 'g', 'text-green-600'],
                        ['Fat', Math.round(item.fat * qty * 10) / 10, 'g', 'text-purple-600'],
                      ].map(([label, val, unit, color]) => (
                        <div key={label} className="text-center bg-slate-50/80 rounded-xl py-2">
                          <p className={`text-sm font-black ${color}`}>{val}{unit}</p>
                          <p className="text-[9px] text-slate-400 font-semibold uppercase">{label}</p>
                        </div>
                      ))}
                    </div>
                    {qty !== 1 && (
                      <p className="text-[10px] text-slate-400 mt-2 text-center">
                        Base: {item.calories}kcal · Adjusted for {qty}x serving
                      </p>
                    )}
                  </div>
                )
              })}
            </div>

            {result.items?.length > 0 && (() => {
              const adjCal = result.items.reduce((s, item, i) => s + Math.round((item.calories || 0) * getQty(i)), 0)
              const adjPro = result.items.reduce((s, item, i) => s + Math.round((item.protein || 0) * getQty(i) * 10) / 10, 0)
              const adjCarb = result.items.reduce((s, item, i) => s + Math.round((item.carbs || 0) * getQty(i) * 10) / 10, 0)
              const adjFat = result.items.reduce((s, item, i) => s + Math.round((item.fat || 0) * getQty(i) * 10) / 10, 0)
              const hasAdjustment = result.items.some((_, i) => getQty(i) !== 1)
              return (
                <div className={`${glassDark} p-4 mt-4`}>
                  <p className="text-[10px] font-black text-[#00C58A] uppercase tracking-wide mb-3">
                    Meal Total{hasAdjustment ? ' (adjusted)' : ''}
                  </p>
                  <div className="grid grid-cols-4 gap-3">
                    {[
                      ['Calories', adjCal, 'kcal'],
                      ['Protein', Math.round(adjPro * 10) / 10, 'g'],
                      ['Carbs', Math.round(adjCarb * 10) / 10, 'g'],
                      ['Fat', Math.round(adjFat * 10) / 10, 'g'],
                    ].map(([label, val, unit]) => (
                      <div key={label} className="text-center">
                        <p className="text-white font-black text-lg">{val}</p>
                        <p className="text-white/40 text-[10px]">{unit} {label.toLowerCase()}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })()}

            {result.confidence && (
              <p className="text-[10px] text-slate-400 mt-3 text-center">
                Confidence: <span className="font-bold capitalize">{result.confidence}</span> — estimates may vary ±15%
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
