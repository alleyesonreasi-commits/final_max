import { useState } from 'react'
import { Clock, Flame, ChevronDown, ChevronUp, Users, Loader2 } from 'lucide-react'

const STATUS_STYLES = {
  planned: { bg: 'bg-white/70', border: 'border-white/50', text: 'text-slate-800' },
  eaten: { bg: 'bg-emerald-50/70', border: 'border-emerald-200/50', text: 'text-emerald-800' },
  skipped: { bg: 'bg-slate-50/70', border: 'border-slate-200/50', text: 'text-slate-400' },
  altered: { bg: 'bg-amber-50/70', border: 'border-amber-200/50', text: 'text-amber-800' },
}

const SLOT_ICONS = {
  breakfast: '🌅',
  lunch: '☀️',
  dinner: '🌙',
  snack: '🍎',
}

export default function MealCard({
  slot,
  meal,
  memberPlates,
  status = 'planned',
  onSkip,
  onEaten,
  onAltered,
  loading = false,
  currentMember,
  compact = false,
}) {
  const [expanded, setExpanded] = useState(false)
  const [showAlterInput, setShowAlterInput] = useState(false)
  const [alterFood, setAlterFood] = useState('')
  const [alterKcal, setAlterKcal] = useState('')

  if (!meal) return null

  const style = STATUS_STYLES[status] || STATUS_STYLES.planned

  const handleAlterSubmit = () => {
    if (alterFood.trim() && onAltered) {
      onAltered(alterFood.trim(), parseInt(alterKcal) || null)
      setShowAlterInput(false)
      setAlterFood('')
      setAlterKcal('')
    }
  }

  const plate = currentMember && memberPlates?.[currentMember]

  return (
    <div className={`${style.bg} backdrop-blur-xl border ${style.border} rounded-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.08)] overflow-hidden transition-all duration-300`}>
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <span className="text-2xl flex-shrink-0 mt-0.5">{SLOT_ICONS[slot] || '🍽️'}</span>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">
                {slot}
              </p>
              <p className={`font-bold text-sm leading-tight ${style.text} ${status === 'skipped' ? 'line-through' : ''}`}>
                {meal.recipeName}
              </p>
              <div className="flex items-center gap-3 mt-1.5">
                {meal.estimated_kcal && (
                  <span className="flex items-center gap-1 text-[11px] text-slate-500 font-medium">
                    <Flame size={11} className="text-orange-400" />
                    {meal.estimated_kcal} kcal
                  </span>
                )}
                {meal.prep_time_mins && (
                  <span className="flex items-center gap-1 text-[11px] text-slate-500 font-medium">
                    <Clock size={11} className="text-blue-400" />
                    {meal.prep_time_mins} min
                  </span>
                )}
                {meal.icmr_gi && (
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg ${
                    meal.icmr_gi === 'low' ? 'bg-green-100 text-green-700'
                    : meal.icmr_gi === 'medium' ? 'bg-amber-100 text-amber-700'
                    : 'bg-red-100 text-red-700'
                  }`}>
                    {meal.icmr_gi} GI
                  </span>
                )}
              </div>
            </div>
          </div>

          {!compact && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="w-8 h-8 rounded-xl bg-white/60 flex items-center justify-center flex-shrink-0 hover:bg-white/80 transition"
            >
              {expanded ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
            </button>
          )}
        </div>

        {plate && (
          <div className="mt-3 bg-white/50 rounded-xl px-3 py-2">
            <div className="flex items-center gap-1.5 mb-1">
              <Users size={11} className="text-[#00C58A]" />
              <span className="text-[10px] font-bold text-[#00C58A]">{currentMember}'s Plate</span>
            </div>
            <p className="text-[11px] text-slate-600">{plate.portion_note}</p>
            {plate.modifications?.length > 0 && (
              <p className="text-[10px] text-amber-600 mt-0.5">{plate.modifications.join(', ')}</p>
            )}
            {plate.clinical_warning && (
              <p className="text-[10px] text-red-500 font-semibold mt-0.5">{plate.clinical_warning}</p>
            )}
          </div>
        )}

        {expanded && meal.ingredients && (
          <div className="mt-3 space-y-1">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Ingredients</p>
            <div className="flex flex-wrap gap-1.5">
              {meal.ingredients.filter(i => !i.is_staple).map((ing, idx) => (
                <span key={idx} className="text-[11px] bg-white/60 text-slate-600 px-2 py-1 rounded-lg border border-white/50">
                  {ing.item} · {ing.quantity}
                </span>
              ))}
            </div>
          </div>
        )}

        {expanded && memberPlates && Object.keys(memberPlates).length > 0 && (
          <div className="mt-4">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2">
              One Base · Many Plates
            </p>
            <div className="space-y-2">
              {Object.entries(memberPlates).map(([memberName, mplate]) => {
                if (!mplate) return null
                const hasMods = mplate.modifications?.length > 0
                const hasAdditives = mplate.additives?.length > 0
                const hasClinical = mplate.clinical_warning
                const hasPull = mplate.pull_before_step || mplate.pull_before

                return (
                  <div key={memberName}
                    className={`rounded-xl border px-3 py-2.5 ${
                      hasClinical ? 'bg-red-50/70 border-red-200/50'
                      : hasMods ? 'bg-amber-50/70 border-amber-200/50'
                      : 'bg-emerald-50/70 border-emerald-200/50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-xs font-black ${
                        hasClinical ? 'text-red-700'
                        : hasMods ? 'text-amber-700'
                        : 'text-emerald-700'
                      }`}>
                        {hasClinical ? '⚠️' : hasMods ? '✏️' : '✅'} {memberName}
                      </span>
                      {mplate.portion_note && (
                        <span className="text-[10px] text-slate-500 font-medium">{mplate.portion_note}</span>
                      )}
                    </div>

                    {hasPull && (
                      <p className="text-[10px] font-bold text-red-600 mb-1">
                        PULL BEFORE: {mplate.pull_before_step || mplate.pull_before}
                      </p>
                    )}

                    {hasClinical && (
                      <p className="text-[10px] text-red-600 font-semibold mb-1">{mplate.clinical_warning}</p>
                    )}

                    {hasMods && mplate.modifications.slice(0, 2).map((mod, i) => (
                      <p key={i} className="text-[10px] text-amber-700 leading-relaxed">• {mod}</p>
                    ))}

                    {hasAdditives && (
                      <p className="text-[10px] text-emerald-700 mt-0.5">
                        + {mplate.additives.slice(0, 2).join(' · ')}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {!compact && status === 'planned' && (
          <div className="flex gap-2 mt-4">
            <button
              onClick={onEaten}
              disabled={loading}
              className="flex-1 py-2.5 rounded-xl bg-gradient-to-br from-[#00C58A] to-[#00A572] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50"
            >
              {loading ? <Loader2 size={14} className="animate-spin" /> : '✓'} Eaten
            </button>
            <button
              onClick={onSkip}
              disabled={loading}
              className="flex-1 py-2.5 rounded-xl bg-white/60 border border-white/50 text-slate-600 text-xs font-bold hover:bg-white/80 active:scale-95 transition-all disabled:opacity-50"
            >
              Skip
            </button>
            <button
              onClick={() => setShowAlterInput(!showAlterInput)}
              disabled={loading}
              className="flex-1 py-2.5 rounded-xl bg-amber-50 border border-amber-200/50 text-amber-700 text-xs font-bold hover:bg-amber-100 active:scale-95 transition-all disabled:opacity-50"
            >
              Other
            </button>
          </div>
        )}

        {showAlterInput && (
          <div className="mt-3 space-y-2">
            <input
              type="text"
              value={alterFood}
              onChange={e => setAlterFood(e.target.value)}
              placeholder="What did you eat instead?"
              className="w-full px-3 py-2.5 rounded-xl border border-white/50 bg-white/60 text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C58A]/40"
            />
            <div className="flex gap-2">
              <input
                type="number"
                value={alterKcal}
                onChange={e => setAlterKcal(e.target.value)}
                placeholder="Approx kcal (optional)"
                className="flex-1 px-3 py-2.5 rounded-xl border border-white/50 bg-white/60 text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C58A]/40"
              />
              <button
                onClick={handleAlterSubmit}
                disabled={!alterFood.trim()}
                className="px-4 py-2.5 rounded-xl bg-amber-500 text-white text-xs font-bold disabled:opacity-50 hover:bg-amber-600 transition"
              >
                Log
              </button>
            </div>
          </div>
        )}

        {status === 'eaten' && (
          <div className="mt-3 flex items-center gap-2">
            <span className="text-[11px] font-bold text-emerald-600 bg-emerald-100 px-3 py-1 rounded-lg">Eaten</span>
          </div>
        )}
        {status === 'skipped' && (
          <div className="mt-3 flex items-center gap-2">
            <span className="text-[11px] font-bold text-slate-400 bg-slate-100 px-3 py-1 rounded-lg">Skipped</span>
          </div>
        )}
        {status === 'altered' && (
          <div className="mt-3 flex items-center gap-2">
            <span className="text-[11px] font-bold text-amber-600 bg-amber-100 px-3 py-1 rounded-lg">Ate something else</span>
          </div>
        )}
      </div>
    </div>
  )
}
