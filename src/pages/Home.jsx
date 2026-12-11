import React from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../Auth/AuthContext'
import LoginPage from '../Auth/LoginPage'

// Root route: no public homepage. Signed-in users go straight to their
// profile; everyone else sees the login screen directly.
const Home = () => {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex-1 min-h-full flex items-center justify-center bg-[#f8fafc]">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600"></div>
          <p className="text-xs font-black text-gray-400 uppercase tracking-widest">SKA Master Dashboard</p>
        </div>
      </div>
    )
  }

  if (user) {
    return <Navigate to="/profile" replace />
  }

  return <LoginPage />
}

export default Home
