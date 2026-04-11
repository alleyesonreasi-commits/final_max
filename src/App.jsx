import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { LanguageProvider } from './contexts/LanguageContext'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import BottomNav from './components/BottomNav'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import Dashboard from './pages/Dashboard'
import DailyFeed from './pages/DailyFeed'
import FamilySetup from './pages/FamilySetup'
import MealPlanPage from './pages/MealPlanPage'
import ComingSoon from './pages/ComingSoon'
import RecipePage from './pages/RecipePage'
import GroceryPage from './pages/GroceryPage'
import ChatPage from './pages/ChatPage'
import ProfilePage from './pages/ProfilePage'
import ClinicalInsightsPage from './pages/ClinicalInsightsPage'
import RecipesPage from './pages/RecipesPage'
import FoodScannerPage from './pages/FoodScannerPage'
import PantryScanPage from './pages/PantryScanPage'
import LeftoverPage from './pages/LeftoverPage'
import VratCalendar from './pages/VratCalendar'

function CatchAll() {
  const { user, loading } = useAuth()
  if (loading) return null
  return <Navigate to={user ? '/daily-feed' : '/login'} replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route path="/daily-feed" element={<ProtectedRoute><><DailyFeed /><BottomNav /></></ProtectedRoute>} />
          <Route path="/dashboard" element={<ProtectedRoute><><Dashboard /><BottomNav /></></ProtectedRoute>} />

          <Route
            path="/family-setup"
            element={
              <ProtectedRoute>
                <FamilySetup />
              </ProtectedRoute>
            }
          />

          <Route path="/meal-plan/*" element={<ProtectedRoute><><MealPlanPage /><BottomNav /></></ProtectedRoute>} />

          <Route path="/recipe" element={<ProtectedRoute><><RecipePage /><BottomNav /></></ProtectedRoute>} />

          <Route path="/grocery" element={<ProtectedRoute><><GroceryPage /><BottomNav /></></ProtectedRoute>} />

          <Route path="/chat" element={<ProtectedRoute><><ChatPage /><BottomNav /></></ProtectedRoute>} />

          <Route path="/profile" element={<ProtectedRoute><><ProfilePage /><BottomNav /></></ProtectedRoute>} />

          <Route path="/health" element={<ProtectedRoute><><ClinicalInsightsPage /><BottomNav /></></ProtectedRoute>} />

          <Route path="/recipes" element={<ProtectedRoute><><RecipesPage /><BottomNav /></></ProtectedRoute>} />

          <Route path="/scanner" element={<ProtectedRoute><><FoodScannerPage /><BottomNav /></></ProtectedRoute>} />
          <Route path="/pantry-scan" element={<ProtectedRoute><><PantryScanPage /><BottomNav /></></ProtectedRoute>} />
          <Route path="/leftovers" element={<ProtectedRoute><><LeftoverPage /><BottomNav /></></ProtectedRoute>} />
          <Route path="/vrat-calendar" element={<ProtectedRoute><><VratCalendar /><BottomNav /></></ProtectedRoute>} />

          <Route path="/" element={<CatchAll />} />
          <Route path="*" element={<CatchAll />} />
        </Routes>
      </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  )
}
