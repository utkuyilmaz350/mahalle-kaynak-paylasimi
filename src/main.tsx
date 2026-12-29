import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import './index.css'
import Layout from './components/Layout'
import { ToastProvider } from './components/ui'
import Board from './pages/Board'
import ListingPage from './pages/ListingPage'
import NewListing from './pages/NewListing'
import Mine from './pages/Mine'
import Impact from './pages/Impact'
import Admin from './pages/Admin'
import Login from './pages/Login'
import How from './pages/How'
import { useStore } from './lib/store'

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo({ top: 0 }) }, [pathname])
  return null
}

function RequireAuth({ children, admin }: { children: JSX.Element; admin?: boolean }) {
  const { me } = useStore()
  const loc = useLocation()
  if (!me) return <Navigate to="/giris" state={{ from: loc.pathname }} replace />
  if (admin && me.role !== 'admin') return <Navigate to="/" replace />
  return children
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <HashRouter>
        <ScrollTop />
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Board />} />
            <Route path="ilan/:id" element={<ListingPage />} />
            <Route path="ilan-ver" element={<RequireAuth><NewListing /></RequireAuth>} />
            <Route path="ilan/:id/duzenle" element={<RequireAuth><NewListing /></RequireAuth>} />
            <Route path="panom" element={<RequireAuth><Mine /></RequireAuth>} />
            <Route path="etki" element={<Impact />} />
            <Route path="nasil" element={<How />} />
            <Route path="yonetim" element={<RequireAuth admin><Admin /></RequireAuth>} />
            <Route path="giris" element={<Login />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </ToastProvider>
  </StrictMode>,
)
