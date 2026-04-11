import { useLocation, useNavigate } from 'react-router-dom'
import { Home, UtensilsCrossed, MessageCircle, ShoppingCart, User } from 'lucide-react'

const NAV_ITEMS = [
  { path: '/daily-feed', icon: Home,            label: 'Home'    },
  { path: '/meal-plan',  icon: UtensilsCrossed, label: 'Meals'   },
  { path: '/chat',       icon: MessageCircle,   label: 'AI Chat' },
  { path: '/grocery',    icon: ShoppingCart,    label: 'Grocery' },
  { path: '/profile',    icon: User,            label: 'Profile' },
]

export default function BottomNav() {
  const location = useLocation()
  const navigate = useNavigate()

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-xl border-t border-white/50 safe-area-inset-bottom"
         style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="flex items-center justify-around h-16 max-w-md mx-auto px-2">
        {NAV_ITEMS.map(({ path, icon: Icon, label }) => {
          const active = location.pathname.startsWith(path)
          return (
            <button
              key={path}
              onClick={() => navigate(path)}
              className={`flex flex-col items-center justify-center gap-1 px-3 py-2 rounded-2xl transition-all duration-200 ${
                active
                  ? 'text-[#00C58A] bg-[#00C58A]/10'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <Icon size={22} strokeWidth={active ? 2.5 : 1.8} />
              <span className={`text-[10px] ${active ? 'font-bold' : 'font-medium'}`}>{label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
