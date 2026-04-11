import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { LanguageProvider } from './contexts/LanguageContext'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import BottomNav from './components/BottomNav'

const LoginPage = lazy(() => import('./pages/LoginPage'))
const RegisterPage = lazy(() => import('./pages/RegisterPage'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const DailyFeed = lazy(() => import('./pages/DailyFeed'))
const FamilySetup = lazy(() => import('./pages/FamilySetup'))
const MealPlanPage = lazy(() => import('./pages/MealPlanPage'))
const ComingSoon = lazy(() => import('./pages/ComingSoon'))
const RecipePage = lazy(() => import('./pages/RecipePage'))
const GroceryPage = lazy(() => import('./pages/GroceryPage'))
const ChatPage = lazy(() => import('./pages/ChatPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const ClinicalInsightsPage = lazy(() => import('./pages/ClinicalInsightsPage'))
const RecipesPage = lazy(() => import('./pages/RecipesPage'))
const FoodScannerPage = lazy(() => import('./pages/FoodScannerPage'))
const PantryScanPage = lazy(() => import('./pages/PantryScanPage'))
const LeftoverPage = lazy(() => import('./pages/LeftoverPage'))
const VratCalendar = lazy(() => import('./pages/VratCalendar'))
const LearningProfilePage = lazy(() => import('./pages/LearningProfilePage'))

function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-orange-50 to-green-50">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-3 border-orange-400 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-gray-500">Loading...</p>
      </div>
    </div>
  )
}

function CatchAll() {
  const { user, loading } = useAuth()
  if (loading) return null
  return <Navigate to={user ? '/daily-feed' : '/login'} replace />
}

function P({ children }) {
  return <ProtectedRoute><>{children}<BottomNav /></></ProtectedRoute>
}

export default function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
      <AuthProvider>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route path="/daily-feed" element={<P><DailyFeed /></P>} />
            <Route path="/dashboard" element={<P><Dashboard /></P>} />

            <Route path="/family-setup" element={<ProtectedRoute><FamilySetup /></ProtectedRoute>} />

            <Route path="/meal-plan/*" element={<P><MealPlanPage /></P>} />
            <Route path="/recipe" element={<P><RecipePage /></P>} />
            <Route path="/grocery" element={<P><GroceryPage /></P>} />
            <Route path="/chat" element={<P><ChatPage /></P>} />
            <Route path="/profile" element={<P><ProfilePage /></P>} />
            <Route path="/health" element={<P><ClinicalInsightsPage /></P>} />
            <Route path="/recipes" element={<P><RecipesPage /></P>} />
            <Route path="/scanner" element={<P><FoodScannerPage /></P>} />
            <Route path="/pantry-scan" element={<P><PantryScanPage /></P>} />
            <Route path="/leftovers" element={<P><LeftoverPage /></P>} />
            <Route path="/vrat-calendar" element={<P><VratCalendar /></P>} />
            <Route path="/learning" element={<P><LearningProfilePage /></P>} />

            <Route path="/" element={<CatchAll />} />
            <Route path="*" element={<CatchAll />} />
          </Routes>
        </Suspense>
      </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  )
}
