import { useAppStore } from '../lib/store'
import { X, RefreshCw, TrendingUp } from 'lucide-react'

export default function RebalanceAlert() {
  const { rebalanceAlert, clearRebalanceAlert } = useAppStore()

  if (!rebalanceAlert) return null

  return (
    <div className="fixed top-4 left-4 right-4 z-50 max-w-lg mx-auto animate-in slide-in-from-top">
      <div className="bg-gradient-to-r from-amber-500 to-orange-500 rounded-2xl p-4 shadow-xl shadow-orange-500/20">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
            <RefreshCw size={20} className="text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white font-bold text-sm">Meals Adjusted</p>
            <p className="text-white/80 text-xs mt-1 leading-relaxed">
              {rebalanceAlert.message || 'Your remaining meals have been rebalanced to meet your daily calorie goal.'}
            </p>
            {rebalanceAlert.adjustments && (
              <div className="flex flex-wrap gap-2 mt-2">
                {rebalanceAlert.adjustments.map((adj, i) => (
                  <span key={i} className="bg-white/20 text-white text-[10px] font-bold px-2 py-1 rounded-lg flex items-center gap-1">
                    <TrendingUp size={10} />
                    {adj.slot}: {adj.new_kcal} kcal
                  </span>
                ))}
              </div>
            )}
          </div>
          <button
            onClick={clearRebalanceAlert}
            className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0 hover:bg-white/30 transition"
          >
            <X size={16} className="text-white" />
          </button>
        </div>
      </div>
    </div>
  )
}
