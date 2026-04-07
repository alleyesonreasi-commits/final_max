import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { ArrowLeft, Camera, Loader2, Package, CheckCircle2 } from 'lucide-react'

const glass = 'bg-white/70 backdrop-blur-xl border border-white/50 rounded-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.08)]'

const Bg = () => (
  <div className="fixed inset-0 -z-10 overflow-hidden">
    <div className="absolute inset-0 bg-gradient-to-br from-[#f0fdf9] via-[#e8f8ff] to-[#f5f0ff]"/>
    <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] rounded-full bg-[#00C58A]/10 blur-3xl"/>
    <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full bg-cyan-400/10 blur-3xl"/>
  </div>
)

export default function PantryScanPage() {
  const [image, setImage] = useState(null)
  const [preview, setPreview] = useState(null)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [added, setAdded] = useState(new Set())
  const fileRef = useRef()
  const navigate = useNavigate()

  function handleFile(e) {
    const file = e.target.files[0]
    if (!file) return
    setResult(null); setError(''); setAdded(new Set())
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
    setLoading(true); setError('')
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/pantry/scan-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ imageBase64: image.base64, mimeType: image.mimeType })
      })
      if (!res.ok) throw new Error((await res.json()).error || 'Scan failed')
      setResult(await res.json())
    } catch (err) { setError(err.message) }
    setLoading(false)
  }

  async function addToPantry(item) {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/pantry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ item_name: item.item, quantity: item.estimated_qty, category: 'other' })
      })
      if (res.ok) setAdded(prev => new Set([...prev, item.item]))
    } catch (_) {}
  }

  async function addAllToPantry() {
    if (!result?.detected) return
    for (const item of result.detected) {
      if (!added.has(item.item)) await addToPantry(item)
    }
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
            <h1 className="text-xl font-black text-slate-800">Pantry Scanner</h1>
            <p className="text-xs text-slate-400">Photo your fridge or pantry — AI detects ingredients</p>
          </div>
        </div>

        <div className={`${glass} p-6 text-center`}>
          {preview ? (
            <img src={preview} alt="Pantry" className="w-full max-h-72 object-cover rounded-2xl mb-4"/>
          ) : (
            <div onClick={() => fileRef.current.click()}
              className="border-2 border-dashed border-slate-200 rounded-2xl py-16 cursor-pointer hover:border-[#00C58A]/40 transition-colors">
              <Package size={40} className="mx-auto mb-3 text-slate-300"/>
              <p className="text-slate-500 text-sm font-medium">Tap to photograph your fridge, pantry, or kitchen</p>
              <p className="text-slate-400 text-xs mt-1">AI will detect all visible ingredients</p>
            </div>
          )}
          <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={handleFile} className="hidden"/>
          <div className="flex gap-3 mt-4">
            <button onClick={() => fileRef.current.click()}
              className="flex-1 py-3 rounded-2xl bg-white/60 border border-white/50 text-slate-700 font-bold text-sm flex items-center justify-center gap-2">
              <Camera size={16}/> {preview ? 'Change Photo' : 'Choose Photo'}
            </button>
            {image && (
              <button onClick={scan} disabled={loading}
                className="flex-1 py-3 rounded-2xl bg-gradient-to-br from-[#00C58A] to-[#00A572] text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60">
                {loading ? <><Loader2 size={16} className="animate-spin"/> Scanning...</> : <><Package size={16}/> Scan Pantry</>}
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
            <p className="text-red-600 text-sm font-medium">{error}</p>
          </div>
        )}

        {result && result.detected && (
          <div className={`${glass} p-5`}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-black text-slate-800 flex items-center gap-2">
                <Package size={18} className="text-[#00C58A]"/> Detected Items
              </h2>
              <button onClick={addAllToPantry}
                className="text-xs font-bold text-[#00C58A] bg-[#00C58A]/10 px-3 py-1.5 rounded-full border border-[#00C58A]/20">
                Add All to Pantry
              </button>
            </div>
            <div className="space-y-2">
              {result.detected.map((item, i) => (
                <div key={i} className="flex items-center gap-3 bg-white/50 border border-white/60 rounded-2xl px-4 py-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-slate-800 text-sm">{item.item}</p>
                    <p className="text-slate-400 text-xs">{item.estimated_qty}</p>
                  </div>
                  {added.has(item.item) ? (
                    <div className="flex items-center gap-1 text-[#00C58A]">
                      <CheckCircle2 size={16}/>
                      <span className="text-xs font-bold">Added</span>
                    </div>
                  ) : (
                    <button onClick={() => addToPantry(item)}
                      className="text-xs font-bold text-[#00C58A] bg-[#00C58A]/10 px-3 py-1.5 rounded-full border border-[#00C58A]/20">
                      + Add
                    </button>
                  )}
                </div>
              ))}
            </div>
            {result.confidence && (
              <p className="text-[10px] text-slate-400 mt-3 text-center">
                Detection confidence: <span className="font-bold capitalize">{result.confidence}</span>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
