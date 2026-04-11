import { Clock, Package, Apple, GlassWater } from 'lucide-react'

export default function TiffinBox({ tiffin, memberName, schoolLunchTime }) {
  if (!tiffin) return null

  const isWeekday = () => {
    const day = new Date().getDay()
    return day >= 1 && day <= 5
  }

  if (!isWeekday()) return null

  const timeline = [
    { time: '6:45 AM', task: 'Start prep', icon: Clock },
    { time: '6:50 AM', task: tiffin.recipeName ? `Cook ${tiffin.recipeName}` : 'Cook main item', icon: Package },
    { time: '6:55 AM', task: 'Pack fruit & drink', icon: Apple },
    { time: '7:00 AM', task: 'Seal & place in bag', icon: Package },
  ]

  return (
    <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200/60 rounded-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.08)] overflow-hidden">
      <div className="px-5 pt-5 pb-3">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-400 flex items-center justify-center shadow-sm">
            <span className="text-xl">🍱</span>
          </div>
          <div>
            <p className="font-black text-slate-800 text-sm tracking-tight">
              {memberName}'s Tiffin Box
            </p>
            <p className="text-[11px] text-amber-600 font-medium">
              School lunch at {schoolLunchTime || '1:00 PM'}
            </p>
          </div>
        </div>

        {tiffin.recipeName && (
          <div className="bg-white/80 rounded-2xl p-4 mb-3">
            <div className="flex items-center justify-between mb-2">
              <p className="font-bold text-slate-800 text-sm">{tiffin.recipeName}</p>
              {tiffin.estimated_kcal && (
                <span className="text-xs font-bold text-amber-600 bg-amber-100 px-2 py-0.5 rounded-lg">
                  {tiffin.estimated_kcal} kcal
                </span>
              )}
            </div>
            {tiffin.prep_time_mins && (
              <p className="text-xs text-slate-500 flex items-center gap-1">
                <Clock size={12} /> {tiffin.prep_time_mins} min prep
              </p>
            )}
          </div>
        )}

        <div className="flex gap-2 mb-3">
          {tiffin.fruit && (
            <div className="flex-1 bg-white/60 rounded-xl px-3 py-2 text-center">
              <Apple size={14} className="text-green-500 mx-auto mb-1" />
              <p className="text-[10px] font-bold text-slate-600">{tiffin.fruit}</p>
            </div>
          )}
          {tiffin.drink && (
            <div className="flex-1 bg-white/60 rounded-xl px-3 py-2 text-center">
              <GlassWater size={14} className="text-blue-500 mx-auto mb-1" />
              <p className="text-[10px] font-bold text-slate-600">{tiffin.drink}</p>
            </div>
          )}
        </div>
      </div>

      <div className="px-5 pb-5">
        <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest mb-2">
          5-Minute Morning Timeline
        </p>
        <div className="space-y-2">
          {timeline.map((step, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="w-6 h-6 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0">
                <step.icon size={12} className="text-amber-600" />
              </div>
              <span className="text-[11px] font-bold text-amber-700 w-14 flex-shrink-0">
                {step.time}
              </span>
              <span className="text-[11px] text-slate-600 font-medium">{step.task}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
