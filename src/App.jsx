import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import Dashboard from './pages/Dashboard'
import FamilySetup from './pages/FamilySetup'
import MealPlanPage from './pages/MealPlanPage'
import ComingSoon from './pages/ComingSoon'
import RecipePage from './pages/RecipePage'
import GroceryPage from './pages/GroceryPage'
import ChatPage from './pages/ChatPage'
import ProfilePage from './pages/ProfilePage'
import ClinicalInsightsPage from './pages/ClinicalInsightsPage'

function CatchAll() {
  const { user, loading } = useAuth()
  if (loading) return null
  return <Navigate to={user ? '/dashboard' : '/login'} replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/family-setup"
            element={
              <ProtectedRoute>
                <FamilySetup />
              </ProtectedRoute>
            }
          />

          <Route
            path="/meal-plan/*"
            element={
              <ProtectedRoute>
                <MealPlanPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/recipe"
            element={
              <ProtectedRoute>
                <RecipePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/grocery"
            element={
              <ProtectedRoute>
                <GroceryPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/chat"
            element={
              <ProtectedRoute>
                <ChatPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/health"
            element={
              <ProtectedRoute>
                <ClinicalInsightsPage />
              </ProtectedRoute>
            }
          />

          {['/recipes'].map((path) => (
            <Route
              key={path}
              path={path}
              element={
                <ProtectedRoute>
                  <ComingSoon />
                </ProtectedRoute>
              }
            />
          ))}

          <Route path="/" element={<CatchAll />} />
          <Route path="*" element={<CatchAll />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
