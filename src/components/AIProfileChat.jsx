import { useState, useRef, useEffect } from 'react'

const LANGUAGES = [
  { code: 'en-IN', label: 'English', native: 'English' },
  { code: 'hi-IN', label: 'Hindi', native: 'हिन्दी' },
  { code: 'bn-IN', label: 'Bengali', native: 'বাংলা' },
  { code: 'ta-IN', label: 'Tamil', native: 'தமிழ்' },
  { code: 'te-IN', label: 'Telugu', native: 'తెలుగు' },
  { code: 'mr-IN', label: 'Marathi', native: 'मराठी' },
  { code: 'gu-IN', label: 'Gujarati', native: 'ગુજરાતી' },
  { code: 'kn-IN', label: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'ml-IN', label: 'Malayalam', native: 'മലയാളം' },
  { code: 'pa-IN', label: 'Punjabi', native: 'ਪੰਜਾਬੀ' },
  { code: 'or-IN', label: 'Odia', native: 'ଓଡ଼ିଆ' },
]

const GREETINGS = {
  'en-IN': "Namaste! 🙏 I'm your NutriNext profile assistant. I'll collect your family's details through a quick conversation — just talk or type naturally!\n\nLet's begin: How many family members are we setting up profiles for? (1 to 8 people)",
  'hi-IN': "नमस्ते! 🙏 मैं आपका NutriNext प्रोफ़ाइल सहायक हूँ। मैं एक छोटी सी बातचीत के ज़रिए आपके परिवार की जानकारी लूँगा — बस बात करें या टाइप करें!\n\nचलिए शुरू करते हैं: आपके परिवार में कितने सदस्य हैं? (1 से 8 लोग)",
  'bn-IN': "নমস্কার! 🙏 আমি আপনার NutriNext প্রোফাইল সহায়ক। আমি একটি ছোট কথোপকথনের মাধ্যমে আপনার পরিবারের বিবরণ সংগ্রহ করব!\n\nচলুন শুরু করি: আপনার পরিবারে কতজন সদস্য আছেন? (১ থেকে ৮ জন)",
  'ta-IN': "வணக்கம்! 🙏 நான் உங்கள் NutriNext சுயவிவர உதவியாளர். ஒரு சிறிய உரையாடல் மூலம் உங்கள் குடும்ப விவரங்களை சேகரிப்பேன்!\n\nதொடங்குவோம்: உங்கள் குடும்பத்தில் எத்தனை உறுப்பினர்கள்? (1 முதல் 8 பேர்)",
  'te-IN': "నమస్కారం! 🙏 నేను మీ NutriNext ప్రొఫైల్ సహాయకుడిని. చిన్న సంభాషణ ద్వారా మీ కుటుంబ వివరాలు సేకరిస్తాను!\n\nప్రారంభిద్దాం: మీ కుటుంబంలో ఎంత మంది ఉన్నారు? (1 నుండి 8 మంది)",
  'mr-IN': "नमस्कार! 🙏 मी तुमचा NutriNext प्रोफाइल सहाय्यक आहे. एका छोट्या संवादातून तुमच्या कुटुंबाची माहिती गोळा करेन!\n\nसुरू करूया: तुमच्या कुटुंबात किती सदस्य आहेत? (१ ते ८ लोक)",
  'gu-IN': "નમસ્તે! 🙏 હું તમારો NutriNext પ્રોફાઇલ સહાયક છું. ટૂંકી વાતચીત દ્વારા તમારા પરિવારની વિગતો એકત્ર કરીશ!\n\nચાલો શરૂ કરીએ: તમારા પરિવારમાં કેટલા સભ્યો છે? (1 થી 8 લોકો)",
  'kn-IN': "ನಮಸ್ಕಾರ! 🙏 ನಾನು ನಿಮ್ಮ NutriNext ಪ್ರೊಫೈಲ್ ಸಹಾಯಕ. ಚಿಕ್ಕ ಸಂಭಾಷಣೆಯ ಮೂಲಕ ನಿಮ್ಮ ಕುಟುಂಬದ ವಿವರಗಳನ್ನು ಸಂಗ್ರಹಿಸುತ್ತೇನೆ!\n\nಪ್ರಾರಂಭಿಸೋಣ: ನಿಮ್ಮ ಕುಟುಂಬದಲ್ಲಿ ಎಷ್ಟು ಸದಸ್ಯರಿದ್ದಾರೆ? (1 ರಿಂದ 8 ಜನ)",
  'ml-IN': "നമസ്കാരം! 🙏 ഞാൻ നിങ്ങളുടെ NutriNext പ്രൊഫൈൽ സഹായിയാണ്. ഒരു ചെറിയ സംഭാഷണത്തിലൂടെ നിങ്ങളുടെ കുടുംബ വിവരങ്ങൾ ശേഖരിക്കും!\n\nതുടങ്ങാം: നിങ്ങളുടെ കുടുംബത്തിൽ എത്ര അംഗങ്ങളുണ്ട്? (1 മുതൽ 8 പേർ)",
  'pa-IN': "ਸਤ ਸ੍ਰੀ ਅਕਾਲ! 🙏 ਮੈਂ ਤੁਹਾਡਾ NutriNext ਪ੍ਰੋਫਾਈਲ ਸਹਾਇਕ ਹਾਂ। ਇੱਕ ਛੋਟੀ ਗੱਲਬਾਤ ਰਾਹੀਂ ਤੁਹਾਡੇ ਪਰਿਵਾਰ ਦੇ ਵੇਰਵੇ ਇਕੱਠੇ ਕਰਾਂਗਾ!\n\nਸ਼ੁਰੂ ਕਰੀਏ: ਤੁਹਾਡੇ ਪਰਿਵਾਰ ਵਿੱਚ ਕਿੰਨੇ ਮੈਂਬਰ ਹਨ? (1 ਤੋਂ 8 ਲੋਕ)",
  'or-IN': "ନମସ୍କାର! 🙏 ମୁଁ ଆପଣଙ୍କ NutriNext ପ୍ରୋଫାଇଲ୍ ସହାୟକ। ଏକ ଛୋଟ କଥାବାର୍ତ୍ତା ମାଧ୍ୟମରେ ଆପଣଙ୍କ ପରିବାରର ବିବରଣୀ ସଂଗ୍ରହ କରିବି!\n\nଆରମ୍ଭ କରିବା: ଆପଣଙ୍କ ପରିବାରରେ କେତେ ସଦସ୍ୟ ଅଛନ୍ତି? (୧ ରୁ ୮ ଜଣ)",
}

function getSpokenText(text, maxChars = 400) {
  if (!text || text.length <= maxChars) return text || ''
  const sentences = text.match(/[^.!?\n]+[.!?\n]+/g) || []
  let result = ''
  for (const s of sentences) {
    if ((result + s).length > maxChars) break
    result += s
  }
  return result.trim() || text.slice(0, maxChars)
}

function LanguagePickerModal({ onSelect }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm md:max-w-md overflow-hidden animate-in">
        <div className="px-6 pt-7 pb-4 text-center">
          <div className="w-14 h-14 bg-green-100 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-3">
            🌐
          </div>
          <h2 className="text-xl font-bold text-gray-800">Choose your language</h2>
          <p className="text-sm text-gray-400 mt-1">
            I'll chat with you in this language
          </p>
        </div>
        <div className="px-4 pb-6 max-h-[55vh] overflow-y-auto">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {LANGUAGES.map(lang => (
              <button
                key={lang.code}
                onClick={() => onSelect(lang.code)}
                className="flex flex-col items-center gap-0.5 px-3 py-3.5 rounded-xl border border-gray-100 hover:border-green-400 hover:bg-green-50 transition-all text-center active:scale-95"
              >
                <span className="text-sm font-semibold text-gray-800">{lang.native}</span>
                <span className="text-xs text-gray-400">{lang.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function AIProfileChat({ onProfileExtracted, onSwitchToForm }) {
  const [selectedLanguage, setSelectedLanguage] = useState(null)
  const [messages, setMessages] = useState([])
  const [inputText, setInputText] = useState('')
  const [isRecording, setIsRecording] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [statusText, setStatusText] = useState('')
  const [profileReady, setProfileReady] = useState(false)

  const messagesEndRef = useRef(null)
  const mediaRecorderRef = useRef(null)
  const chunksRef = useRef([])
  const audioRef = useRef(null)
  const streamRef = useRef(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isProcessing])

  const handleLanguageSelected = (langCode) => {
    setSelectedLanguage(langCode)
    const greeting = GREETINGS[langCode] || GREETINGS['en-IN']
    const initialMsg = { role: 'assistant', content: greeting }
    setMessages([initialMsg])
    setTimeout(() => speakText(greeting, langCode), 600)
  }

  const speakText = async (text, langCode) => {
    if (!text) return
    stopSpeaking()
    const spoken = getSpokenText(text)
    try {
      setIsSpeaking(true)
      setStatusText('Speaking...')
      const res = await fetch('/api/voice/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: spoken, language_code: langCode || selectedLanguage }),
      })
      if (!res.ok) { setIsSpeaking(false); setStatusText(''); return }
      const data = await res.json()
      if (!data.audio) { setIsSpeaking(false); setStatusText(''); return }

      const audio = new Audio(`data:audio/wav;base64,${data.audio}`)
      audioRef.current = audio
      audio.onended = () => { setIsSpeaking(false); setStatusText('') }
      audio.onerror = () => { setIsSpeaking(false); setStatusText('') }
      audio.play().catch(() => { setIsSpeaking(false); setStatusText('') })
    } catch {
      setIsSpeaking(false)
      setStatusText('')
    }
  }

  const stopSpeaking = () => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.src = ''
      audioRef.current = null
    }
    setIsSpeaking(false)
    setStatusText('')
  }

  const sendMessageToAI = async (userText, currentMessages) => {
    setIsProcessing(true)
    setStatusText('Thinking...')
    try {
      const res = await fetch('/api/ai/profile-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: currentMessages, detectedLanguage: selectedLanguage }),
      })
      const data = await res.json()

      if (data.error) {
        const errMsg = { role: 'assistant', content: '⚠️ Something went wrong. Please try again.' }
        setMessages(prev => [...prev, errMsg])
        setIsProcessing(false)
        setStatusText('')
        return
      }

      const aiMessage = { role: 'assistant', content: data.reply }
      setMessages(prev => [...prev, aiMessage])
      setIsProcessing(false)

      if (data.profileData) {
        setProfileReady(true)
        setStatusText('')
        setTimeout(() => onProfileExtracted(data.profileData), 2500)
      } else {
        speakText(data.reply, selectedLanguage)
      }
    } catch {
      const errMsg = { role: 'assistant', content: '⚠️ Network error. Please check your connection and try again.' }
      setMessages(prev => [...prev, errMsg])
      setIsProcessing(false)
      setStatusText('')
    }
  }

  const handleSendText = (text) => {
    if (!text.trim() || isProcessing || isRecording) return
    stopSpeaking()
    const userMsg = { role: 'user', content: text.trim() }
    const updated = [...messages, userMsg]
    setMessages(updated)
    setInputText('')
    sendMessageToAI(text.trim(), updated)
  }

  const startRecording = async () => {
    try {
      stopSpeaking()
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      chunksRef.current = []

      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' })
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data) }
      recorder.onstop = async () => {
        if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null }
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
        if (blob.size < 800) {
          setStatusText('Too short — hold the mic button a bit longer.')
          setTimeout(() => setStatusText(''), 3500)
          return
        }
        await processAudio(blob)
      }

      mediaRecorderRef.current = recorder
      recorder.start()
      setIsRecording(true)
      setStatusText('Listening... release button to send')
    } catch {
      setStatusText('Microphone access denied. Please allow mic access and try again, or type below.')
      setTimeout(() => setStatusText(''), 5000)
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop()
      setIsRecording(false)
      setStatusText('Processing your speech...')
    }
  }

  const processAudio = async (blob) => {
    try {
      setIsProcessing(true)
      setStatusText('Converting speech to text...')

      const formData = new FormData()
      formData.append('audio', blob, 'recording.webm')
      formData.append('language', selectedLanguage || 'unknown')

      const res = await fetch('/api/voice/stt', { method: 'POST', body: formData })
      const data = await res.json()

      if (data.error || !data.transcript || !data.transcript.trim()) {
        setStatusText("Couldn't understand. Please speak clearly, or type your message below.")
        setIsProcessing(false)
        setTimeout(() => setStatusText(''), 4500)
        return
      }

      const userMsg = { role: 'user', content: data.transcript }
      const updated = [...messages, userMsg]
      setMessages(updated)
      setStatusText('')
      setIsProcessing(false)
      await sendMessageToAI(data.transcript, updated)
    } catch {
      setStatusText('Audio processing failed. Please try again or type.')
      setIsProcessing(false)
      setTimeout(() => setStatusText(''), 4000)
    }
  }

  const onMicDown = (e) => { e.preventDefault(); if (!isProcessing && !isSpeaking && !isRecording) startRecording() }
  const onMicUp = (e) => { e.preventDefault(); if (isRecording) stopRecording() }

  const currentLangLabel = LANGUAGES.find(l => l.code === selectedLanguage)?.native || 'English'

  const headerStatus = isRecording ? '🎙️ Listening — release to send'
    : isSpeaking ? '🔊 Speaking...'
    : isProcessing ? '⏳ Processing...'
    : `✅ Ready — ${currentLangLabel}`

  const headerIcon = isRecording ? '🎙️' : isSpeaking ? '🔊' : isProcessing ? '⏳' : '🤖'
  const headerIconBg = isRecording ? 'bg-red-500 animate-pulse'
    : isSpeaking ? 'bg-blue-500 animate-pulse'
    : isProcessing ? 'bg-yellow-400'
    : 'bg-green-600'

  if (!selectedLanguage) {
    return <LanguagePickerModal onSelect={handleLanguageSelected} />
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-emerald-50 flex flex-col">

      <div className="sticky top-0 z-20 bg-white/90 backdrop-blur-sm border-b border-gray-100 px-4 md:px-8 py-3">
        <div className="flex items-center gap-3 max-w-lg md:max-w-2xl lg:max-w-3xl xl:max-w-4xl mx-auto">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 transition-all ${headerIconBg}`}>
            {headerIcon}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-gray-800 leading-none">NutriNext AI Assistant</p>
            <p className="text-xs text-gray-400 mt-0.5 truncate">{headerStatus}</p>
          </div>
          <button
            onClick={() => { stopSpeaking(); onSwitchToForm() }}
            className="text-xs text-gray-400 hover:text-green-600 border border-gray-200 hover:border-green-300 rounded-lg px-3 py-1.5 transition shrink-0">
            Form instead
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 md:px-8 py-5">
        <div className="max-w-lg md:max-w-2xl lg:max-w-3xl xl:max-w-4xl mx-auto space-y-3">

          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.role === 'assistant' && (
                <div className="w-7 h-7 bg-green-100 rounded-full flex items-center justify-center text-sm mr-2 mt-1 shrink-0 shadow-sm">
                  🤖
                </div>
              )}
              <div className={`max-w-[83%] px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-sm ${
                msg.role === 'user'
                  ? 'bg-green-600 text-white rounded-br-sm'
                  : 'bg-white text-gray-800 border border-gray-100 rounded-bl-sm'
              }`}>
                <p className="whitespace-pre-wrap">{msg.content}</p>
              </div>
            </div>
          ))}

          {isProcessing && (
            <div className="flex justify-start">
              <div className="w-7 h-7 bg-green-100 rounded-full flex items-center justify-center text-sm mr-2 mt-1 shrink-0">🤖</div>
              <div className="bg-white border border-gray-100 shadow-sm rounded-2xl rounded-bl-sm px-5 py-4">
                <div className="flex gap-1.5 items-center">
                  {[0, 200, 400].map(d => (
                    <div key={d} className="w-2 h-2 bg-green-400 rounded-full animate-bounce"
                      style={{ animationDelay: `${d}ms`, animationDuration: '1s' }} />
                  ))}
                </div>
              </div>
            </div>
          )}

          {profileReady && (
            <div className="bg-green-50 border-2 border-green-300 rounded-2xl p-5 text-center">
              <div className="text-4xl mb-2">✅</div>
              <p className="text-green-800 font-bold">Profile collected!</p>
              <p className="text-green-600 text-sm mt-1">Opening form for your review...</p>
              <div className="mt-3 h-1.5 bg-green-100 rounded-full overflow-hidden">
                <div className="h-full bg-green-500 rounded-full animate-pulse w-full" />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {statusText && !isProcessing && (
        <div className="px-4 md:px-8 pb-1">
          <p className="text-xs text-center text-gray-400 max-w-lg md:max-w-2xl lg:max-w-3xl xl:max-w-4xl mx-auto">{statusText}</p>
        </div>
      )}

      {!profileReady && (
        <div className="sticky bottom-0 bg-white/95 backdrop-blur-sm border-t border-gray-100 px-4 md:px-8 py-4">
          <div className="max-w-lg md:max-w-2xl lg:max-w-3xl xl:max-w-4xl mx-auto">
            <div className="flex gap-2 items-end">

              <input
                type="text"
                value={inputText}
                onChange={e => setInputText(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendText(inputText) } }}
                disabled={isProcessing || isRecording}
                placeholder={isRecording ? 'Recording... release mic to send' : `Type in ${currentLangLabel}...`}
                className="flex-1 px-4 py-3 border border-gray-200 rounded-xl text-sm text-gray-800 placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-green-400 disabled:bg-gray-50 transition min-w-0"
              />

              {inputText.trim() && !isRecording && (
                <button
                  onClick={() => handleSendText(inputText)}
                  disabled={isProcessing}
                  className="w-12 h-12 bg-green-600 hover:bg-green-700 disabled:bg-green-200 text-white rounded-xl flex items-center justify-center text-xl transition shrink-0">
                  ↑
                </button>
              )}

              {!inputText.trim() && (
                <button
                  onMouseDown={onMicDown}
                  onMouseUp={onMicUp}
                  onTouchStart={onMicDown}
                  onTouchEnd={onMicUp}
                  disabled={isProcessing}
                  className={`w-12 h-12 rounded-xl flex items-center justify-center text-xl transition shrink-0 select-none ${
                    isRecording
                      ? 'bg-red-500 text-white scale-110 shadow-lg shadow-red-200 animate-pulse'
                      : 'bg-gray-100 hover:bg-green-100 text-gray-600 disabled:opacity-40 active:scale-95'
                  }`}>
                  {isRecording ? '⏹' : '🎙️'}
                </button>
              )}

              {isSpeaking && !isRecording && (
                <button
                  onClick={stopSpeaking}
                  className="w-12 h-12 bg-orange-50 border border-orange-200 hover:bg-orange-100 text-orange-500 rounded-xl flex items-center justify-center text-xl transition shrink-0">
                  🔇
                </button>
              )}
            </div>

            <p className="text-xs text-center text-gray-400 mt-2.5 select-none">
              {isRecording
                ? '🔴 Release the mic button to send your message'
                : `Hold 🎙️ to speak in ${currentLangLabel} • Or type above`}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
