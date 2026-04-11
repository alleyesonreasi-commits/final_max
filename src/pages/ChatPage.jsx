import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { useAppStore } from '../lib/store'
import {
  Mic, MicOff, Send, Volume2, ArrowLeft,
  Loader2, Sparkles, X
} from 'lucide-react'

const glass     = 'bg-white/70 backdrop-blur-xl border border-white/50 rounded-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.08)]'
const glassDark = 'bg-slate-900/85 backdrop-blur-xl border border-white/10 rounded-[20px]'
const HISTORY_LIMIT = 60

const SARVAM_LANGUAGES = [
  'hi-IN','bn-IN','ta-IN','te-IN','mr-IN','gu-IN','kn-IN','ml-IN','pa-IN','or-IN','en-IN'
]

const QUICK_CHIPS = [
  'What should we cook today?',
  'Is the meal plan balanced for Papa?',
  'Suggest a high-protein breakfast',
  'Which foods help with anaemia?',
  'What can I make in 20 minutes?',
]

function getSpokenText(text, max = 350) {
  if (!text || text.length <= max) return text || ''
  const sentences = text.match(/[^.!?\n]+[.!?\n]+/g) || []
  let result = ''
  for (const s of sentences) {
    if ((result + s).length > max) break
    result += s
  }
  return result.trim() || text.slice(0, max)
}

function Bg() {
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden"
      style={{background:'linear-gradient(135deg,#f0fdf9 0%,#e8f8ff 50%,#f5f0ff 100%)'}}>
      <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full opacity-30"
        style={{background:'radial-gradient(circle,#6ee7b7,transparent 70%)',filter:'blur(60px)'}}/>
      <div className="absolute bottom-0 right-0 w-80 h-80 rounded-full opacity-20"
        style={{background:'radial-gradient(circle,#a5f3fc,transparent 70%)',filter:'blur(50px)'}}/>
    </div>
  )
}

function VoiceOverlay({ isRecording, isSpeaking, isProcessing, statusText, onStop, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center"
      style={{background:'linear-gradient(180deg,#0f172a 0%,#1e293b 100%)'}}>

      <button onClick={onClose}
        className="absolute top-6 right-6 w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition">
        <X size={20}/>
      </button>

      <p className="text-[#00C58A] font-black text-sm uppercase tracking-widest mb-12">NutriNext AI</p>

      <div className="relative w-48 h-48 flex items-center justify-center mb-10">
        {isRecording && (
          <>
            <div className="absolute inset-0 rounded-full border-2 border-[#00C58A]/20 animate-ping"/>
            <div className="absolute inset-4 rounded-full border-2 border-[#00C58A]/30 animate-ping"
              style={{animationDelay:'0.3s'}}/>
            <div className="absolute inset-8 rounded-full border-2 border-[#00C58A]/40 animate-ping"
              style={{animationDelay:'0.6s'}}/>
          </>
        )}
        {isSpeaking && (
          <>
            <div className="absolute inset-0 rounded-full border-2 border-violet-400/20 animate-ping"/>
            <div className="absolute inset-4 rounded-full border-2 border-violet-400/30 animate-ping"
              style={{animationDelay:'0.4s'}}/>
          </>
        )}
        <div className={`w-28 h-28 rounded-full flex items-center justify-center transition-all duration-300 ${
          isRecording ? 'bg-red-500 scale-110 shadow-[0_0_60px_rgba(239,68,68,0.6)]'
          : isSpeaking ? 'shadow-[0_0_60px_rgba(139,92,246,0.6)]'
          : 'shadow-[0_0_40px_rgba(0,197,138,0.4)]'
        }`}
        style={isSpeaking ? {background:'linear-gradient(135deg,#7c3aed,#4f46e5)'} :
               !isRecording ? {background:'linear-gradient(135deg,#00C58A,#0891b2)'} : {}}>
          {isProcessing
            ? <Loader2 size={40} className="text-white animate-spin"/>
            : isRecording
              ? <MicOff size={40} className="text-white"/>
              : isSpeaking
                ? <Volume2 size={40} className="text-white"/>
                : <Mic size={40} className="text-white"/>
          }
        </div>
      </div>

      <p className="text-white/80 text-base font-medium mb-4 text-center px-8 min-h-[28px]">
        {statusText || 'Tap to speak'}
      </p>

      {(isRecording || isSpeaking) && (
        <button onClick={onStop}
          className="mt-4 px-8 py-3 bg-white/10 border border-white/20 rounded-2xl text-white text-sm font-semibold hover:bg-white/20 transition">
          {isRecording ? 'Done — tap to send' : 'Stop speaking'}
        </button>
      )}

      {!isRecording && !isSpeaking && !isProcessing && (
        <p className="text-white/40 text-xs mt-4 text-center px-8">
          Hold the mic button below or tap here to speak in any Indian language
        </p>
      )}
    </div>
  )
}

export default function ChatPage() {
  const { user }  = useAuth()
  const navigate  = useNavigate()

  const [family,    setFamily]    = useState(null)
  const [members,   setMembers]   = useState([])
  const [latestPlan,setLatestPlan]= useState(null)
  const [messages,  setMessages]  = useState([])
  const [dataLoaded,setDataLoaded]= useState(false)

  const [input,     setInput]     = useState('')
  const [sending,   setSending]   = useState(false)
  const [lang,      setLang]      = useState('en-IN')

  const [voiceMode,    setVoiceMode]    = useState(false)
  const [isRecording,  setIsRecording]  = useState(false)
  const [isSpeaking,   setIsSpeaking]   = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [voiceStatus,  setVoiceStatus]  = useState('')

  const [adjustBanner, setAdjustBanner] = useState(null)
  const [adjusting,    setAdjusting]    = useState(false)
  const [adjustResult, setAdjustResult] = useState(null)
  const [planId,       setPlanId]       = useState(null)

  const bottomRef        = useRef(null)
  const mediaRecorderRef = useRef(null)
  const chunksRef        = useRef([])
  const audioRef         = useRef(null)
  const streamRef        = useRef(null)
  const inputRef         = useRef(null)

  useEffect(() => { if (user) loadData() }, [user])

  const loadData = async () => {
    if (!user) return
    try {
      const { data: fams } = await supabase
        .from('families').select('*').eq('user_id', user.id).limit(1)
      const fam = fams?.[0] || null
      setFamily(fam)

      if (!fam) { setDataLoaded(true); return }

      const { data: mems } = await supabase
        .from('family_members').select('*').eq('family_id', fam.id).order('age', { ascending: false })
      setMembers(mems || [])

      const { data: plans } = await supabase
        .from('meal_plans').select('id,days,harmony_score,harmony_score_breakdown,week_start')
        .eq('family_id', fam.id).eq('generation_status', 'done')
        .order('created_at', { ascending: false }).limit(1)
      setLatestPlan(plans?.[0] || null)

      const { data: hist } = await supabase
        .from('chat_messages')
        .select('id,role,content,language_code,created_at')
        .eq('family_id', fam.id)
        .order('created_at', { ascending: false })
        .limit(HISTORY_LIMIT)
      const ordered = (hist || []).reverse()
      setMessages(ordered.map(h => ({ id: h.id, role: h.role, content: h.content, lang: h.language_code })))

      if (!ordered.length) {
        const firstName = mems?.[0]?.name?.split(' ')[0] || 'there'
        setMessages([{
          id: 'welcome',
          role: 'assistant',
          content: `Namaste! I'm your NutriNext AI assistant. I know your family's complete health profile and meal plan.\n\nYou can ask me anything about your family's nutrition, meals, health conditions, or grocery planning. You can also speak to me in Hindi, Tamil, Bengali, or any Indian language!\n\nWhat would you like to know, ${firstName}?`,
          lang: 'en-IN',
        }])
      }

    } catch (err) {
      console.error('[Chat] loadData error:', err.message)
    } finally {
      setDataLoaded(true)
    }
  }

  useEffect(() => {
    async function loadPlanId() {
      if (!family?.id) return
      try {
        const { data } = await supabase
          .from('meal_plans').select('id')
          .eq('family_id', family.id).eq('generation_status', 'done')
          .order('created_at', { ascending: false }).limit(1)
        if (data?.[0]) setPlanId(data[0].id)
      } catch(e) { console.warn('Could not load planId:', e.message) }
    }
    loadPlanId()
  }, [family])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop())
        streamRef.current = null
      }
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current.src = ''
        audioRef.current = null
      }
    }
  }, [])

  const buildContext = useCallback(() => {
    if (!family) return ''
    const memberLines = members.map(m => {
      const conds  = (m.health_conditions || []).filter(c => c && c !== 'none')
      const allerg = (m.allergies || []).filter(a => a && a !== 'none')
      return [
        `${m.name} (${m.age}yr ${m.gender}, ${m.dietary_type || 'mixed'})`,
        m.primary_goal  ? `  Goal: ${m.primary_goal}` : '',
        m.daily_calorie_target ? `  Calories: ${Math.round(m.daily_calorie_target)} kcal/day` : '',
        conds.length  ? `  Conditions: ${conds.join(', ')}` : '',
        allerg.length ? `  Allergies: ${allerg.join(', ')}` : '',
        m.medications ? `  Medications: ${m.medications}` : '',
      ].filter(Boolean).join('\n')
    }).join('\n\n')

    let planText = 'No meal plan this week.'
    if (latestPlan?.days?.length) {
      const dayLines = latestPlan.days.slice(0, 7).map(d => {
        const m = d.meals || {}
        const parts = []
        if (m.breakfast?.recipeName) parts.push(`B: ${m.breakfast.recipeName}`)
        if (m.lunch?.recipeName)     parts.push(`L: ${m.lunch.recipeName}`)
        if (m.dinner?.recipeName)    parts.push(`D: ${m.dinner.recipeName}`)
        return `  ${d.dayName}: ${parts.join(' | ')}`
      }).join('\n')
      planText = `Current meal plan (Score: ${latestPlan.harmony_score_breakdown?.score || latestPlan.harmony_score || '?'}/100):\n${dayLines}`
    }

    return `Family: ${family.state_region || 'India'} | Diet: ${family.household_dietary_baseline || 'mixed'} | Meals/day: ${family.meals_per_day || '3'}\n\nMembers:\n${memberLines}\n\n${planText}`
  }, [family, members, latestPlan])

  const saveMessage = async (role, content, langCode) => {
    if (!family || !user) return
    try {
      await supabase.from('chat_messages').insert({
        family_id: family.id,
        user_id:   user.id,
        role,
        content,
        language_code: langCode || lang,
      })
    } catch (err) {
      console.warn('[Chat] save error:', err.message)
    }
  }

  const sendMessage = async (text, langCode) => {
    const trimmed = (text || '').trim()
    if (!trimmed || sending) return

    const useLang = langCode || lang
    const userMsg = { id: Date.now() + '_u', role: 'user', content: trimmed, lang: useLang }
    const nextMessages = [...messages, userMsg]
    setMessages(nextMessages)
    setInput('')
    setSending(true)

    await saveMessage('user', trimmed, useLang)

    const historyForAPI = nextMessages
      .filter(m => m.id !== 'welcome')
      .slice(-16)
      .map(m => ({ role: m.role, content: m.content }))

    try {
      const { data: { session } } = await supabase.auth.getSession()
      const store = useAppStore.getState()
      const res = await fetch('/api/chat/message', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
          'X-Language': useLang?.split('-')[0] || store.language || 'en',
          'X-Member-Id': store.currentMemberId || '',
        },
        body: JSON.stringify({
          message:       trimmed,
          history:       historyForAPI.slice(0, -1),
          familyContext: buildContext(),
          language:      useLang,
          member_id:     store.currentMemberId || undefined,
        }),
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)

      if (data.adjustRecommended && data.adjustFood) {
        setAdjustBanner({ food: data.adjustFood, kcal: data.adjustKcal })
        setAdjustResult(null)
      }

      const aiMsg = { id: Date.now() + '_a', role: 'assistant', content: data.reply, lang: useLang }
      setMessages(prev => [...prev, aiMsg])
      await saveMessage('assistant', data.reply, useLang)

      if (voiceMode) speakText(data.reply, useLang)

    } catch (err) {
      setAdjustBanner(null)
      setAdjustResult(null)
      const errMsg = { id: Date.now() + '_e', role: 'assistant', content: 'Something went wrong. Please try again.', lang: useLang }
      setMessages(prev => [...prev, errMsg])
    } finally {
      setSending(false)
    }
  }

  async function handleAdjustPlan() {
    if (!planId || !adjustBanner) return
    setAdjusting(true)
    setAdjustResult(null)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const store = useAppStore.getState()
      const res = await fetch('/api/rebalance/log-and-adjust', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
          'X-Member-Id': store.currentMemberId || '',
        },
        body: JSON.stringify({
          member_id: store.currentMemberId,
          slot: 'lunch',
          new_status: 'altered',
          actual_food: adjustBanner.food,
          actual_kcal: adjustBanner.kcal,
        }),
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setAdjustResult(data)
      setAdjustBanner(null)
    } catch(e) {
      setAdjustResult({ error: e.message })
    } finally {
      setAdjusting(false)
    }
  }

  const speakText = async (text, langCode) => {
    stopSpeaking()
    const spoken   = getSpokenText(text)
    const useLang  = SARVAM_LANGUAGES.includes(langCode) ? langCode : 'en-IN'
    try {
      setIsSpeaking(true)
      setVoiceStatus('Speaking...')
      const { data: { session: ttsSession } } = await supabase.auth.getSession()
      const res = await fetch('/api/voice/tts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(ttsSession?.access_token ? { Authorization: `Bearer ${ttsSession.access_token}` } : {}),
        },
        body: JSON.stringify({ text: spoken, language_code: useLang }),
      })
      if (!res.ok) { setIsSpeaking(false); setVoiceStatus(''); return }
      const data = await res.json()
      if (!data.audio) { setIsSpeaking(false); setVoiceStatus(''); return }
      const audio = new Audio(`data:audio/wav;base64,${data.audio}`)
      audioRef.current = audio
      audio.onended = () => { setIsSpeaking(false); setVoiceStatus('') }
      audio.onerror = () => { setIsSpeaking(false); setVoiceStatus('') }
      audio.play().catch(() => { setIsSpeaking(false); setVoiceStatus('') })
    } catch { setIsSpeaking(false); setVoiceStatus('') }
  }

  const stopSpeaking = () => {
    if (audioRef.current) { audioRef.current.pause(); audioRef.current.src = ''; audioRef.current = null }
    setIsSpeaking(false)
    setVoiceStatus('')
  }

  const startRecording = async () => {
    try {
      stopSpeaking()
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      chunksRef.current = []
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' })
      recorder.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data) }
      recorder.onstop = async () => {
        if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null }
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
        if (blob.size < 800) { setVoiceStatus('Too short — try again'); setTimeout(() => setVoiceStatus(''), 3000); return }
        await processAudio(blob)
      }
      mediaRecorderRef.current = recorder
      recorder.start()
      setIsRecording(true)
      setVoiceStatus('Listening... tap to finish')
    } catch {
      setVoiceStatus('Microphone access denied — please allow microphone')
      setTimeout(() => setVoiceStatus(''), 4000)
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop()
      setIsRecording(false)
      setVoiceStatus('Processing your speech...')
    }
  }

  const processAudio = async blob => {
    setIsProcessing(true)
    setVoiceStatus('Converting speech to text...')
    try {
      const { data: { session: sttSession } } = await supabase.auth.getSession()
      const fd = new FormData()
      fd.append('audio', blob, 'recording.webm')
      fd.append('language', lang)
      const res  = await fetch('/api/voice/stt', {
        method: 'POST',
        body: fd,
        headers: sttSession?.access_token ? { Authorization: `Bearer ${sttSession.access_token}` } : {},
      })
      const data = await res.json()
      if (data.error || !data.transcript?.trim()) {
        setVoiceStatus("Couldn't understand — please try again")
        setTimeout(() => setVoiceStatus(''), 3500)
        setIsProcessing(false)
        return
      }
      const detectedLang = data.language_code || lang
      setLang(detectedLang)
      setVoiceStatus(`You said: "${data.transcript}"`)
      setIsProcessing(false)
      await sendMessage(data.transcript, detectedLang)
    } catch {
      setVoiceStatus('Audio processing failed — please try again')
      setIsProcessing(false)
      setTimeout(() => setVoiceStatus(''), 3500)
    }
  }

  const toggleRecording = () => {
    if (isRecording) stopRecording()
    else startRecording()
  }

  const clearHistory = async () => {
    if (!family || !user) return
    await supabase.from('chat_messages').delete().eq('family_id', family.id).eq('user_id', user.id)
    setMessages([{
      id: 'welcome',
      role: 'assistant',
      content: `Chat history cleared! I still remember your family's profile and meal plan. What can I help you with?`,
      lang: 'en-IN',
    }])
  }

  if (!dataLoaded) return (
    <div className="min-h-screen flex items-center justify-center"><Bg/>
      <Loader2 size={28} className="animate-spin text-[#00C58A]"/>
    </div>
  )

  return (
    <div className="min-h-screen flex flex-col"><Bg/>

      {voiceMode && (
        <VoiceOverlay
          isRecording={isRecording}
          isSpeaking={isSpeaking}
          isProcessing={isProcessing || sending}
          statusText={voiceStatus || (sending ? 'Thinking...' : isSpeaking ? 'Speaking...' : isRecording ? 'Listening...' : 'Tap the mic to speak')}
          onStop={isRecording ? stopRecording : stopSpeaking}
          onClose={() => {
            stopSpeaking()
            if (mediaRecorderRef.current?.state === 'recording') {
              mediaRecorderRef.current.ondataavailable = () => {}
              mediaRecorderRef.current.onstop = () => {}
              mediaRecorderRef.current.stop()
              if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null }
              setIsRecording(false)
            }
            setVoiceMode(false)
          }}
        />
      )}

      <header className="sticky top-0 z-20 bg-white/85 backdrop-blur-md border-b border-slate-100 safe-area-top">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/dashboard')}
              className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center hover:bg-slate-200 transition">
              <ArrowLeft size={18} className="text-slate-600"/>
            </button>
            <div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-[#00C58A] animate-pulse"/>
                <p className="text-sm font-black text-slate-800 tracking-tight">NutriNext AI</p>
              </div>
              <p className="text-[10px] text-slate-400 font-medium">
                {family ? `${family.state_region || 'Your'} family · ${members.length} members` : 'Specialized nutrition assistant'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => { setVoiceMode(true); setTimeout(() => startRecording(), 500) }}
              className="w-9 h-9 rounded-xl bg-violet-50 border border-violet-100 flex items-center justify-center hover:bg-violet-100 transition"
              title="Voice mode">
              <Mic size={16} className="text-violet-600"/>
            </button>
            <button onClick={clearHistory}
              className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center hover:bg-slate-200 transition"
              title="Clear chat">
              <X size={16} className="text-slate-500"/>
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4 max-w-2xl mx-auto w-full">

        {messages.length <= 1 && (
          <div className="mb-5">
            <p className="text-xs text-slate-400 font-semibold mb-3 text-center">Quick questions</p>
            <div className="flex flex-wrap gap-2 justify-center">
              {QUICK_CHIPS.map(chip => (
                <button key={chip}
                  onClick={() => sendMessage(chip, lang)}
                  className="px-3 py-2 text-xs rounded-2xl bg-white/80 border border-slate-200 text-slate-600 font-medium hover:border-[#00C58A] hover:text-[#00956A] transition-all">
                  {chip}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-4">
          {messages.map(msg => (
            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.role === 'assistant' && (
                <div className="w-8 h-8 rounded-2xl flex items-center justify-center mr-2 mt-1 shrink-0 flex-col"
                  style={{background:'linear-gradient(135deg,#00C58A,#0891b2)'}}>
                  <Sparkles size={14} className="text-white"/>
                </div>
              )}
              <div className={`max-w-[82%] px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-sm ${
                msg.role === 'user'
                  ? 'text-white rounded-br-sm'
                  : 'bg-white/90 border border-white/80 text-slate-800 rounded-bl-sm'
              }`}
              style={msg.role === 'user'
                ? {background:'linear-gradient(135deg,#00C58A,#0891b2)'}
                : {}}>
                <p className="whitespace-pre-wrap">{msg.content}</p>
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex justify-start">
              <div className="w-8 h-8 rounded-2xl flex items-center justify-center mr-2 mt-1 shrink-0"
                style={{background:'linear-gradient(135deg,#00C58A,#0891b2)'}}>
                <Sparkles size={14} className="text-white"/>
              </div>
              <div className="bg-white/90 border border-white/80 rounded-2xl rounded-bl-sm px-5 py-4 shadow-sm">
                <div className="flex gap-1.5 items-center">
                  {[0, 200, 400].map(d => (
                    <div key={d} className="w-2 h-2 bg-[#00C58A] rounded-full animate-bounce"
                      style={{animationDelay:`${d}ms`, animationDuration:'1s'}}/>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div ref={bottomRef}/>
        </div>
      </div>

      {adjustBanner && !adjustResult && (
        <div className="px-4 pb-2">
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3">
            <span className="text-xl shrink-0">🍽️</span>
            <div className="flex-1">
              <p className="text-sm font-black text-amber-800">Off-plan meal detected</p>
              <p className="text-xs text-amber-600 mt-0.5">
                You had <strong>{adjustBanner.food}</strong>
                {adjustBanner.kcal > 0 ? ` (~${adjustBanner.kcal} kcal)` : ''}.
                Adjust your remaining meals this week to compensate?
              </p>
              <div className="flex gap-2 mt-3">
                <button
                  onClick={handleAdjustPlan}
                  disabled={adjusting || !planId}
                  className="flex-1 py-2 rounded-xl bg-amber-500 text-white text-xs font-black disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {adjusting ? (
                    <><div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"/>Adjusting...</>
                  ) : '✓ Yes, lighten remaining meals'}
                </button>
                <button onClick={() => setAdjustBanner(null)}
                  className="px-4 py-2 rounded-xl bg-white border border-amber-200 text-amber-600 text-xs font-bold">
                  No thanks
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {adjustResult && (
        <div className="px-4 pb-2">
          {adjustResult.error ? (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-xs text-red-700 font-semibold">
              ⚠️ Adjustment failed: {adjustResult.error}
            </div>
          ) : (
            <div className="bg-green-50 border border-green-200 rounded-2xl p-4 flex items-start gap-3">
              <span className="text-xl shrink-0">✅</span>
              <div>
                <p className="text-sm font-black text-green-800">Plan adjusted!</p>
                <p className="text-xs text-green-600 mt-0.5">{adjustResult.reason}</p>
                <p className="text-[10px] text-green-500 mt-1">{adjustResult.daysAdjusted} day(s) updated in your meal plan.</p>
                <button onClick={() => setAdjustResult(null)}
                  className="mt-2 text-[10px] text-green-600 underline">Dismiss</button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="sticky bottom-0 bg-white/95 backdrop-blur-md border-t border-slate-100 safe-area-bottom px-4 py-3 pb-20">
        <div className="max-w-2xl mx-auto flex gap-2 items-end">

          <button
            onMouseDown={startRecording}
            onMouseUp={stopRecording}
            onTouchStart={e => { e.preventDefault(); startRecording() }}
            onTouchEnd={e => { e.preventDefault(); stopRecording() }}
            className={`w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 transition-all select-none ${
              isRecording
                ? 'bg-red-500 scale-110 shadow-lg shadow-red-200 animate-pulse'
                : 'bg-slate-100 hover:bg-violet-100 text-slate-500 hover:text-violet-600'
            }`}>
            {isRecording ? <MicOff size={18} className="text-white"/> : <Mic size={18}/>}
          </button>

          <div className="flex-1 relative">
            <textarea
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(input, lang) } }}
              placeholder="Ask about meals, nutrition, health..."
              rows={1}
              disabled={sending}
              className="w-full px-4 py-3 pr-12 rounded-2xl border border-white/50 bg-white/80 text-slate-700 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#00C58A]/40 disabled:opacity-60"
              style={{minHeight:'44px', maxHeight:'120px'}}
              onInput={e => {
                e.target.style.height = 'auto'
                e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px'
              }}
            />
          </div>

          <button
            onClick={() => sendMessage(input, lang)}
            disabled={!input.trim() || sending}
            className="w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            style={{background:'linear-gradient(135deg,#00C58A,#00956A)'}}>
            {sending
              ? <Loader2 size={18} className="text-white animate-spin"/>
              : <Send size={18} className="text-white"/>
            }
          </button>
        </div>

        {isRecording && (
          <p className="text-center text-xs text-red-500 font-semibold mt-2 animate-pulse">
            Recording... release to send
          </p>
        )}
        {!isRecording && (
          <p className="text-center text-[10px] text-slate-400 mt-1.5">
            Hold mic to speak in any Indian language · Enter to send
          </p>
        )}
      </div>
    </div>
  )
}
