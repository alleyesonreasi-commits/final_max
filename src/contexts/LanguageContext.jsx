import { createContext, useContext, useState, useCallback } from 'react'

export const LANGUAGES = {
  'en-IN': { label: 'English', sarvam: 'en-IN', gemini: 'English' },
  'hi-IN': { label: 'हिंदी', sarvam: 'hi-IN', gemini: 'Hindi' },
  'ta-IN': { label: 'தமிழ்', sarvam: 'ta-IN', gemini: 'Tamil' },
  'te-IN': { label: 'తెలుగు', sarvam: 'te-IN', gemini: 'Telugu' },
  'bn-IN': { label: 'বাংলা', sarvam: 'bn-IN', gemini: 'Bengali' },
  'mr-IN': { label: 'मराठी', sarvam: 'mr-IN', gemini: 'Marathi' },
  'gu-IN': { label: 'ગુજરાતી', sarvam: 'gu-IN', gemini: 'Gujarati' },
  'kn-IN': { label: 'ಕನ್ನಡ', sarvam: 'kn-IN', gemini: 'Kannada' },
  'pa-IN': { label: 'ਪੰਜਾਬੀ', sarvam: 'pa-IN', gemini: 'Punjabi' },
  'ml-IN': { label: 'മലയാളം', sarvam: 'ml-IN', gemini: 'Malayalam' },
}

const UI_STRINGS = {
  dashboard_greeting: {
    'en-IN': 'Good morning', 'hi-IN': 'सुप्रभात',
    'ta-IN': 'காலை வணக்கம்', 'te-IN': 'శుభోదయం',
    'bn-IN': 'সুপ্রভাত', 'mr-IN': 'शुभ सकाळ',
    'gu-IN': 'શુભ સવાર', 'kn-IN': 'ಶುಭೋದಯ',
    'pa-IN': 'ਸ਼ੁਭ ਸਵੇਰ', 'ml-IN': 'ശുഭോദയം',
  },
  todays_meals: {
    'en-IN': "Today's Meals", 'hi-IN': 'आज का खाना',
    'ta-IN': 'இன்றைய உணவு', 'te-IN': 'నేటి భోజనం',
    'bn-IN': 'আজকের খাবার', 'mr-IN': 'आजचे जेवण',
    'gu-IN': 'આજ નો ભોજન', 'kn-IN': 'ಇಂದಿನ ಊಟ',
    'pa-IN': 'ਅੱਜ ਦਾ ਭੋਜਨ', 'ml-IN': 'ഇന്നത്തെ ഭക്ഷണം',
  },
  grocery_list: {
    'en-IN': 'Grocery List', 'hi-IN': 'राशन सूची',
    'ta-IN': 'மளிகை பட்டியல்', 'te-IN': 'కిరాణా జాబితా',
    'bn-IN': 'মুদিখানার তালিকা', 'mr-IN': 'किराणा यादी',
    'gu-IN': 'કિરાણા યાદી', 'kn-IN': 'ದಿನಸಿ ಪಟ್ಟಿ',
    'pa-IN': 'ਕਿਰਾਨਾ ਸੂਚੀ', 'ml-IN': 'കിരാണ പട്ടിക',
  },
  generate_plan: {
    'en-IN': 'Generate Plan', 'hi-IN': 'प्लान बनाएं',
    'ta-IN': 'திட்டம் உருவாக்கு', 'te-IN': 'ప్లాన్ తయారు చేయి',
    'bn-IN': 'প্ল্যান তৈরি করুন', 'mr-IN': 'आराखडा तयार करा',
    'gu-IN': 'પ્લાન બનાવો', 'kn-IN': 'ಯೋಜನೆ ರಚಿಸಿ',
    'pa-IN': 'ਯੋਜਨਾ ਬਣਾਓ', 'ml-IN': 'പ്ലാൻ ഉണ്ടാക്കൂ',
  },
  cook_today: {
    'en-IN': 'Cook Today', 'hi-IN': 'आज पकाएं',
    'ta-IN': 'இன்று சமையல்', 'te-IN': 'నేడు వంట',
    'bn-IN': 'আজ রান্না করুন', 'mr-IN': 'आज स्वयंपाक',
    'gu-IN': 'આજ રસોઈ', 'kn-IN': 'ಇಂದು ಅಡುಗೆ',
    'pa-IN': 'ਅੱਜ ਖਾਣਾ ਪਕਾਓ', 'ml-IN': 'ഇന്ന് പാചകം',
  },
  meals_adjusted: {
    'en-IN': 'Remaining meals adjusted to meet your daily goal!',
    'hi-IN': 'बाकी खाने आपके दैनिक लक्ष्य के लिए अपडेट हुए!',
    'ta-IN': 'மீதமுள்ள உணவுகள் உங்கள் தினசரி இலக்கிற்கு சரிசெய்யப்பட்டன!',
    'te-IN': 'మిగిలిన భోజనాలు మీ రోజువారీ లక్ష్యానికి సర్దుబాటు అయ్యాయి!',
    'bn-IN': 'বাকি খাবার আপনার দৈনিক লক্ষ্য পূরণে সামঞ্জস্য করা হয়েছে!',
    'mr-IN': 'उर्वरित जेवण तुमच्या दैनिक उद्दिष्टासाठी अपडेट केले!',
    'gu-IN': 'બાકીનું ભોજન તમારા દૈનિક ધ્યેય માટે સ્વીકારવામાં આવ્યું!',
    'kn-IN': 'ಉಳಿದ ಊಟಗಳನ್ನು ನಿಮ್ಮ ದೈನಂದಿನ ಗುರಿಗಾಗಿ ಸರಿಹೊಂದಿಸಲಾಗಿದೆ!',
    'pa-IN': 'ਬਾਕੀ ਖਾਣਾ ਤੁਹਾਡੇ ਰੋਜ਼ਾਨਾ ਟੀਚੇ ਲਈ ਅਪਡੇਟ ਕੀਤਾ ਗਿਆ!',
    'ml-IN': 'ബാക്കി ഭക്ഷണം നിങ്ങളുടെ ദൈനിക ലക്ഷ്യത്തിനായി ക്രമീകരിച്ചു!',
  },
  family_harmony: {
    'en-IN': 'Family Harmony Score', 'hi-IN': 'पारिवारिक सामंजस्य स्कोर',
    'ta-IN': 'குடும்ப இணக்க மதிப்பெண்', 'te-IN': 'కుటుంబ సామరస్య స్కోర్',
    'bn-IN': 'পারিবারিক সামঞ্জস্য স্কোর', 'mr-IN': 'कौटुंबिक सुसंवाद स्कोअर',
    'gu-IN': 'કૌટુંબિક સંવાદિતા સ્કોર', 'kn-IN': 'ಕುಟುಂಬ ಸಾಮರಸ್ಯ ಸ್ಕೋರ್',
    'pa-IN': 'ਪਰਿਵਾਰਕ ਸਦਭਾਵਨਾ ਸਕੋਰ', 'ml-IN': 'കുടുംബ ഐക്യ സ്കോർ',
  },
  profile: {
    'en-IN': 'Profile', 'hi-IN': 'प्रोफ़ाइल',
    'ta-IN': 'சுயவிவரம்', 'te-IN': 'ప్రొఫైల్',
    'bn-IN': 'প্রোফাইল', 'mr-IN': 'प्रोफाइल',
    'gu-IN': 'પ્રોફાઇલ', 'kn-IN': 'ಪ್ರೊಫೈಲ್',
    'pa-IN': 'ਪ੍ਰੋਫਾਈਲ', 'ml-IN': 'പ്രൊഫൈൽ',
  },
  clinical_insights: {
    'en-IN': 'Clinical Insights', 'hi-IN': 'स्वास्थ्य विश्लेषण',
    'ta-IN': 'மருத்துவ நுண்ணறிவு', 'te-IN': 'వైద్య అంతర్దృష్టులు',
    'bn-IN': 'চিকিৎসা অন্তর্দৃষ্টি', 'mr-IN': 'वैद्यकीय अंतर्दृष्टी',
    'gu-IN': 'તબીબી આંતરદૃષ્ટિ', 'kn-IN': 'ವೈದ್ಯಕೀಯ ಒಳನೋಟಗಳು',
    'pa-IN': 'ਡਾਕਟਰੀ ਸੂਝ', 'ml-IN': 'ചികിത്സാ ഉൾക്കാഴ്ചകൾ',
  },
  share_report: {
    'en-IN': 'Share Weekly Report', 'hi-IN': 'साप्ताहिक रिपोर्ट शेयर करें',
    'ta-IN': 'வாராந்திர அறிக்கை பகிர்', 'te-IN': 'వారపు నివేదిక భాగస్వామ్యం',
    'bn-IN': 'সাপ্তাহিক রিপোর্ট শেয়ার', 'mr-IN': 'साप्ताहिक अहवाल शेअर करा',
    'gu-IN': 'સાપ્તાહિક રિપોર્ટ શેર કરો', 'kn-IN': 'ವಾರದ ವರದಿ ಹಂಚಿ',
    'pa-IN': 'ਹਫ਼ਤਾਵਾਰੀ ਰਿਪੋਰਟ ਸਾਂਝੀ ਕਰੋ', 'ml-IN': 'പ്രതിവാര റിപ്പോർട്ട് പങ്കിടൂ',
  },
}

const LanguageContext = createContext(null)

export function LanguageProvider({ children }) {
  const saved = (() => {
    try { return localStorage.getItem('nutrinext_lang') || 'en-IN' }
    catch (_) { return 'en-IN' }
  })()

  const [lang, _setLang] = useState(saved)

  const setLang = useCallback((code) => {
    try { localStorage.setItem('nutrinext_lang', code) } catch (_) {}
    _setLang(code)
  }, [])

  const t = useCallback((key) => {
    return UI_STRINGS[key]?.[lang] || UI_STRINGS[key]?.['en-IN'] || key
  }, [lang])

  const geminiLang = LANGUAGES[lang]?.gemini || 'English'
  const sarvamLang = LANGUAGES[lang]?.sarvam || 'en-IN'

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, geminiLang, sarvamLang, LANGUAGES }}>
      {children}
    </LanguageContext.Provider>
  )
}

export const useLanguage = () => useContext(LanguageContext)
