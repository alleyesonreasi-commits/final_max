import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAppStore } from '../lib/store'
import {
  ArrowLeft, Camera, Loader2, Package, CheckCircle2,
  Sparkles, Clock, Flame, AlertCircle, X, Upload
} from 'lucide-react'

const glass = 'bg-white/70 backdrop-blur-xl border border-white/50 rounded-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.08)]'

function Bg() {
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#f0fdf9] via-[#e8f8ff] to-[#f5f0ff]" />
      <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] rounded-full bg-violet-400/10 blur-3xl" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full bg-cyan-400/10 blur-3xl" />
    </div>
  )
}

export default function PantryScanPage() {
  const [image, setImage] = useState(null)
  const [preview, setPreview] = useState(null)
  const [result, setResult] = useState(null)
  const [recipes, setRecipes] = useState(null)
  const [loading, setLoading] = useState(false)
  const [recipeLoading, setRecipeLoading] = useState(false)
  const [error, setError] = useState('')
  const [added, setAdded] = useState(new Set())
  const [rejected, setRejected] = useState(new Set())
  const fileRef = useRef()
  const cameraRef = useRef()
  const navigate = useNavigate()
  const { language } = useAppStore()

  function handleFile(e) {
    const file = e.target.files[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      setError('Image too large. Please use an image under 5MB.')
      return
    }
    setResult(null)
    setRecipes(null)
    setError('')
    setAdded(new Set())
    setRejected(new Set())
    const reader = new FileReader()
    reader.onload = ev => {
      setPreview(ev.target.result)
      const base64 = ev.target.result.split(',')[1]
      setImage({ base64, mimeType: file.type })
    }
    reader.readAsDataURL(file)
  }

  async function scan() {
    if (!image) return
    setLoading(true)
    setError('')
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const blob = await fetch(`data:${image.mimeType};base64,${image.base64}`).then(r => r.blob())
      const formData = new FormData()
      formData.append('image', blob, 'scan.jpg')
      formData.append('language', language)

      const headers = {}
      if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`

      const res = await fetch('/api/scan-pantry', {
        method: 'POST',
        headers,
        body: formData,
      })
      if (!res.ok) throw new Error((await res.json()).error || 'Scan failed')
      const data = await res.json()
      setResult(data)

      const items = data.items_detected || data.detected || []
      if (items.length > 0) {
        const detected = items.map(i => ({
          item: i.item_name || i.item || i.name || '',
          quantity: i.quantity || '',
          category: i.category || 'other',
          freshness: i.freshness || 'unknown',
        }))
        setResult(prev => ({ ...prev, detected }))
        fetchRecipeSuggestions(detected)
      }
    } catch (err) {
      setError(err.message)
    }
    setLoading(false)
  }

  async function fetchRecipeSuggestions(detected) {
    setRecipeLoading(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const ingredients = detected
        .filter(d => !rejected.has(d.item))
        .map(d => d.item)
      const res = await fetch('/api/chat/message', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
          'X-Language': language,
        },
        body: JSON.stringify({
          message: `Based on these pantry ingredients: ${ingredients.join(', ')}. Suggest 3-4 quick Indian recipes I can make. Keep it brief with recipe name, time, and key steps.`,
          language,
        }),
      })
      if (res.ok) {
        const data = await res.json()
        if (data.reply) {
          setRecipes([{ text: data.reply }])
        } else {
          setRecipes(data.recipes || data.suggestions || [])
        }
      }
    } catch {}
    setRecipeLoading(false)
  }

  async function addToPantry(item) {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.user?.id) return

      const { data: fams } = await supabase
        .from('families').select('id')
        .eq('user_id', session.user.id).limit(1)
      const familyId = fams?.[0]?.id
      if (!familyId) return

      await supabase.from('pantry_items').upsert({
        family_id: familyId,
        item_name: item.item,
        quantity: item.estimated_qty || item.quantity || '',
        category: item.category || 'other',
        detected_via: 'camera_scan',
      }, { onConflict: 'family_id,item_name' })
      setAdded(prev => new Set([...prev, item.item]))
    } catch {}
  }

  async function addAllToPantry() {
    if (!result?.detected) return
    for (const item of result.detected) {
      if (!added.has(item.item) && !rejected.has(item.item)) {
        await addToPantry(item)
      }
    }
  }

  function toggleReject(itemName) {
    setRejected(prev => {
      const next = new Set(prev)
      if (next.has(itemName)) next.delete(itemName)
      else next.add(itemName)
      return next
    })
  }

  function getConfidenceStyle(confidence) {
    if (confidence === 'high') return 'border-green-200 bg-green-50'
    if (confidence === 'medium') return 'border-amber-200 bg-amber-50'
    return 'border-slate-200 bg-slate-50 border-dashed'
  }

  return (
    <div className="min-h-screen pb-24"><Bg />
      <div className="max-w-lg mx-auto px-4 pt-6 space-y-4">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)}
            className="w-9 h-9 rounded-2xl bg-white/60 border border-white/50 flex items-center justify-center">
            <ArrowLeft size={18} className="text-slate-500" />
          </button>
          <div>
            <h1 className="text-xl font-black text-slate-800">Pantry Scanner</h1>
            <p className="text-xs text-slate-400">Photo your fridge or pantry for instant recipes</p>
          </div>
        </div>

        <div className={`${glass} p-6`}>
          {preview ? (
            <div className="relative">
              <img src={preview} alt="Pantry" className="w-full max-h-72 object-cover rounded-2xl mb-4" />
              <button onClick={() => { setPreview(null); setImage(null); setResult(null); setRecipes(null) }}
                className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/50 flex items-center justify-center">
                <X size={16} className="text-white" />
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <button onClick={() => cameraRef.current?.click()}
                className="w-full border-2 border-dashed border-violet-200 rounded-2xl py-12 cursor-pointer hover:border-violet-400 transition-colors bg-violet-50/50">
                <Camera size={48} className="mx-auto mb-3 text-violet-400" />
                <p className="text-violet-600 text-sm font-bold">Take a Photo</p>
                <p className="text-violet-400 text-xs mt-1">Use your camera to scan fridge/pantry</p>
              </button>
              <button onClick={() => fileRef.current?.click()}
                className="w-full border border-slate-200 rounded-2xl py-4 cursor-pointer hover:border-slate-300 transition-colors flex items-center justify-center gap-2 text-slate-500 text-sm font-medium">
                <Upload size={16} /> Upload from Gallery
              </button>
            </div>
          )}
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={handleFile} className="hidden" />
          <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />

          {image && !result && (
            <button onClick={scan} disabled={loading}
              className="w-full mt-4 py-3.5 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60 hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-violet-500/20">
              {loading ? <><Loader2 size={16} className="animate-spin" /> Scanning with AI...</> : <><Sparkles size={16} /> Detect Ingredients</>}
            </button>
          )}
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-start gap-3">
            <AlertCircle size={18} className="text-red-400 flex-shrink-0 mt-0.5" />
            <p className="text-red-600 text-sm font-medium">{error}</p>
          </div>
        )}

        {result?.detected && (
          <div className={`${glass} p-5`}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Package size={18} className="text-[#00C58A]" />
                <p className="font-black text-slate-800 text-sm">
                  Detected Items ({result.detected.filter(d => !rejected.has(d.item)).length})
                </p>
              </div>
              <button onClick={addAllToPantry}
                className="text-xs font-bold text-[#00C58A] bg-[#00C58A]/10 px-3 py-1.5 rounded-full border border-[#00C58A]/20">
                Add All
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {result.detected.map((item, i) => {
                const isRejected = rejected.has(item.item)
                const isAdded = added.has(item.item)
                return (
                  <button
                    key={i}
                    onClick={() => isAdded ? null : isRejected ? toggleReject(item.item) : addToPantry(item)}
                    onDoubleClick={() => toggleReject(item.item)}
                    className={`px-3 py-2 rounded-xl text-sm font-semibold border transition-all ${
                      isAdded
                        ? 'bg-[#00C58A]/10 text-[#00C58A] border-[#00C58A]/30'
                        : isRejected
                          ? 'bg-red-50 text-red-400 border-red-200 line-through opacity-50'
                          : getConfidenceStyle(item.confidence)
                    } ${!isAdded && !isRejected ? 'hover:scale-105 cursor-pointer' : ''}`}
                  >
                    {isAdded && <CheckCircle2 size={12} className="inline mr-1" />}
                    {item.item}
                    {item.estimated_qty && <span className="text-[10px] ml-1 opacity-70">({item.estimated_qty})</span>}
                    {item.confidence === 'low' && !isRejected && <span className="ml-1 text-[10px]">?</span>}
                  </button>
                )
              })}
            </div>
            <p className="text-[10px] text-slate-400 mt-3 text-center">
              Tap to add to pantry. Double-tap to reject.
              {result.detected.some(d => d.confidence === 'low') && ' Items with "?" have low confidence.'}
            </p>
          </div>
        )}

        {recipeLoading && (
          <div className={`${glass} p-8 text-center`}>
            <Loader2 size={28} className="text-violet-500 animate-spin mx-auto mb-3" />
            <p className="text-slate-500 text-sm font-medium">Finding recipes with your ingredients...</p>
          </div>
        )}

        {recipes && recipes.length > 0 && (
          <div className="space-y-3">
            <p className="text-xs font-black text-slate-400 uppercase tracking-wider px-1">
              Recipe Suggestions
            </p>
            {recipes.map((recipe, i) => (
              <div key={i} className={`${glass} p-4`}>
                {recipe.text ? (
                  <div className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                    {recipe.text}
                  </div>
                ) : (
                  <>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-slate-800 text-sm">{recipe.recipeName || recipe.name}</p>
                    <div className="flex items-center gap-3 mt-1.5">
                      {recipe.estimated_kcal && (
                        <span className="flex items-center gap-1 text-[11px] text-slate-500">
                          <Flame size={11} className="text-orange-400" /> {recipe.estimated_kcal} kcal
                        </span>
                      )}
                      {recipe.prep_time_mins && (
                        <span className="flex items-center gap-1 text-[11px] text-slate-500">
                          <Clock size={11} className="text-blue-400" /> {recipe.prep_time_mins} min
                        </span>
                      )}
                      {recipe.health_score && (
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg ${
                          recipe.health_score >= 8 ? 'bg-green-100 text-green-700'
                          : recipe.health_score >= 5 ? 'bg-amber-100 text-amber-700'
                          : 'bg-red-100 text-red-700'
                        }`}>
                          Score: {recipe.health_score}/10
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-2xl">{i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'}</span>
                </div>
                {recipe.steps && (
                  <div className="mt-3 space-y-1.5">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Quick Steps</p>
                    {(Array.isArray(recipe.steps) ? recipe.steps : [recipe.steps]).map((step, si) => (
                      <p key={si} className="text-[11px] text-slate-600 leading-relaxed pl-4 relative">
                        <span className="absolute left-0 text-[#00C58A] font-bold">{si + 1}.</span>
                        {step}
                      </p>
                    ))}
                  </div>
                )}
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
