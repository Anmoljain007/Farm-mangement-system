import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Sprout } from 'lucide-react'
import Sidebar from './components/Sidebar'
import Header from './components/Header'
import Dashboard from './features/Dashboard'
import ModulePage from './features/ModulePage'
import LandingPage from './features/LandingPage'
import AuthPage from './features/AuthPage'
import ProfilePage from './features/ProfilePage'
import ReportsPage from './features/ReportsPage'
import WeatherPage from './features/WeatherPage'
import SettingsPage from './features/SettingsPage'
import { modules } from './features/config'
import { initializeWorkspace, migrateWorkspaceRelations, readStore, writeStore } from './lib/storage'
import { apiRequest, hasBackend } from './lib/api'

const defaults = Object.fromEntries(Object.entries(modules).map(([key, config]) => [key, config.seed]))
defaults.activity = []
defaults.fields = modules.fields.seed
defaults.selectedFarm = 'all'
defaults.weatherLocation = 'Meerut, Uttar Pradesh'
defaults.profile = { unit: 'Acres', currency: 'INR (₹)', location: 'Meerut, Uttar Pradesh' }
defaults.preferences = { compactTables: false, emailReminders: false, motion: 'system' }
for (const key of ['stockMovements','cropActivities','attendance','equipmentMaintenance','equipmentFuel','budgets','taskComments']) defaults[key] = []

function StorageFeedback() {
  const [message, setMessage] = useState('')
  useEffect(() => {
    const show = event => setMessage(event.detail?.message || 'Could not save data.')
    window.addEventListener('smartfarm:storage-error', show)
    return () => window.removeEventListener('smartfarm:storage-error', show)
  }, [])
  if (!message) return null
  return <div className="storage-toast" role="alert"><span>{message}</span><button onClick={() => setMessage('')} aria-label="Dismiss notification">×</button></div>
}

function WorkspacePreferenceSync() {
  useEffect(() => {
    const apply = preferences => {
      const next = preferences || {}
      document.documentElement.dataset.motion = next.motion || 'system'
      document.documentElement.dataset.compactTables = next.compactTables ? 'true' : 'false'
    }
    apply(readStore('preferences', {}))
    const sync = event => { if (event.detail?.key === 'preferences') apply(event.detail.value) }
    window.addEventListener('smartfarm:store', sync)
    return () => window.removeEventListener('smartfarm:store', sync)
  }, [])
  return null
}

function ProtectedApp() {
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [session, setSession] = useState(hasBackend ? 'checking' : (readStore('authUser', null) ? 'initializing' : 'guest'))
  const [initError, setInitError] = useState('')

  useEffect(() => {
    let active = true
    const initialize = user => {
      if (!active) return
      writeStore('authUser', user)
      const result = initializeWorkspace(defaults)
      const migration = result.ok ? migrateWorkspaceRelations() : { ok: false, message: result.message }
      if (!active) return
      const ok = result.ok && migration.ok
      setInitError(ok ? '' : (migration.message || result.message || 'Workspace migration could not be completed.'))
      setSession(ok ? 'ready' : 'error')
    }
    if (hasBackend) {
      apiRequest('/api/v1/auth/me').then(result => initialize(result.user)).catch(() => {
        if (!active) return
        writeStore('authUser', null)
        setSession('guest')
      })
    } else {
      const user = readStore('authUser', null)
      if (user) Promise.resolve().then(() => initialize(user))
      else Promise.resolve().then(() => { if (active) setSession('guest') })
    }
    return () => { active = false }
  }, [])

  const handleNavigation = () => { setQuery(''); setMenuOpen(false) }
  if (session === 'checking' || session === 'initializing') return <div className="boot-screen"><div className="boot-mark"><Sprout size={24} aria-hidden="true"/></div><span>Preparing your farm workspace…</span></div>
  if (session === 'guest') return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (session === 'error') return <div className="boot-screen"><h2>Workspace unavailable</h2><p>{initError}</p><button className="button button-primary" onClick={() => window.location.reload()}>Try again</button></div>

  return <div className="app-shell">
    <StorageFeedback />
    <WorkspacePreferenceSync />
    <Sidebar open={menuOpen} close={() => setMenuOpen(false)} onNavigate={handleNavigation} />
    <main className="main-area">
      <Header onMenu={() => setMenuOpen(true)} onNavigate={handleNavigation} query={query} setQuery={setQuery} />
      <div className="page-content">
        <Routes>
          <Route path="/dashboard" element={<Dashboard />} />
          {Object.keys(modules).map(key => <Route key={key} path={`/${key}`} element={<ModulePage key={key} moduleKey={key} globalQuery={query} />} />)}
          <Route path="/weather" element={<WeatherPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </div>
    </main>
  </div>
}

export default function App() {
  return <Routes>
    <Route path="/" element={<LandingPage />} />
    <Route path="/login" element={<AuthPage mode="login" />} />
    <Route path="/register" element={<AuthPage mode="register" />} />
    <Route path="/forgot-password" element={<AuthPage mode="forgot" />} />
    <Route path="/*" element={<ProtectedApp />} />
  </Routes>
}
