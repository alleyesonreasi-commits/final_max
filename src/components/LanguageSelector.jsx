import { useAppStore } from '../lib/store'

const LANGUAGES = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা' },
  { code: 'mr', label: 'Marathi', native: 'मराठी' },
  { code: 'gu', label: 'Gujarati', native: 'ગુજરાતી' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'ml', label: 'Malayalam', native: 'മലയാളം' },
  { code: 'pa', label: 'Punjabi', native: 'ਪੰਜਾਬੀ' },
  { code: 'or', label: 'Odia', native: 'ଓଡ଼ିଆ' },
]

export default function LanguageSelector({ compact = false }) {
  const { language, setLanguage } = useAppStore()

  if (compact) {
    return (
      <div className="flex flex-wrap gap-1.5">
        {LANGUAGES.map(l => (
          <button
            key={l.code}
            onClick={() => setLanguage(l.code)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 ${
              language === l.code
                ? 'bg-[#00C58A] text-white shadow-sm'
                : 'bg-white/60 text-slate-500 border border-white/50 hover:bg-white/80'
            }`}
          >
            {l.native}
          </button>
        ))}
      </div>
    )
  }

  return (
    <div className="bg-white/70 backdrop-blur-xl border border-white/50 rounded-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.08)] p-5">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-lg">🌐</span>
        <p className="text-xs font-black text-slate-400 uppercase tracking-wider">Language</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {LANGUAGES.map(l => (
          <button
            key={l.code}
            onClick={() => setLanguage(l.code)}
            className={`px-4 py-2 rounded-2xl text-sm font-semibold transition-all duration-200 ${
              language === l.code
                ? 'bg-[#00C58A] text-white shadow-md shadow-[#00C58A]/20'
                : 'bg-white/60 text-slate-600 border border-white/50 hover:bg-green-50 hover:text-green-700'
            }`}
          >
            <span className="block text-sm">{l.native}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export { LANGUAGES }
