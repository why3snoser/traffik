import { useEffect, useLayoutEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { listenForWidgetSounds } from '@/lib/uiSounds'
import { MotionConfig } from 'framer-motion'
import { Routes, Route, useLocation, useNavigationType } from 'react-router-dom'
import { WorkspaceNavigation } from '@/components/WorkspaceNavigation'
import DesignPage from '@/design/DesignPage'
import GoalView from '@/components/GoalView'
import { PaymentTicket } from '@/components/PaymentTicket'
import Workers from '@/pages/Workers'
import WorkerDetail from '@/pages/WorkerDetail'
import AnketaDetail from '@/pages/AnketaDetail'
import LiveSoftProfileDetail from '@/pages/LiveSoftProfileDetail'
import LiveSoftProfilesPage from '@/pages/LiveSoftProfilesPage'
import AnketaForm from '@/pages/AnketaForm'
import Finance from '@/pages/Finance'
import ProfitForm from '@/pages/ProfitForm'
import Profile from '@/pages/Profile'
import Stats from '@/pages/Stats'
import { useStore } from '@/store'
import { startUsageTracking, stopUsageTracking } from '@/lib/usage'
import { useLang, useT } from '@/i18n'

const themeStorageKey = 'traffik-theme'

export default function App() {
  const loadFailed = useStore(s => s.loadFailed)
  const initialized = useStore(s => s.initialized)
  const initialize = useStore(s => s.initialize)
  const openedGoalId = useStore(s => s.openedGoalId)
  const location = useLocation()
  const navigationType = useNavigationType()
  const lang = useLang()
  const t = useT()
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem(themeStorageKey) === 'dark'
    } catch {
      return false
    }
  })

  useEffect(listenForWidgetSounds, [])

  function changeTheme(next: boolean, trigger: HTMLElement) {
    if (next === dark) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDark(next)
      return
    }

    const root = document.documentElement
    if (!document.startViewTransition) {
      root.classList.add('theme-fade')
      setDark(next)
      window.setTimeout(() => root.classList.remove('theme-fade'), 360)
      return
    }

    const rect = trigger.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    root.style.setProperty('--theme-origin', x + 'px ' + y + 'px')
    root.style.setProperty('--theme-radius', Math.ceil(radius) + 'px')
    const transition = document.startViewTransition(() => {
      flushSync(() => setDark(next))
    })
    // A second click or a background tab may skip the reveal.
    void transition.ready.catch(() => {})
  }

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b0b0b' : '#efefed')
    try {
      localStorage.setItem(themeStorageKey, dark ? 'dark' : 'light')
    } catch {
      // The current theme still applies when storage is unavailable.
    }
  }, [dark])

  useEffect(() => { document.documentElement.lang = lang }, [lang])

  useEffect(() => {
    if (!initialized) return
    if (location.hash === '#members') {
      document.getElementById('members')?.scrollIntoView()
    } else if (navigationType !== 'POP') {
      window.scrollTo(0, 0)
    }
  }, [initialized, location.pathname, location.hash, navigationType])

  useEffect(() => {
    void initialize()
  }, [initialize])

  useEffect(() => {
    if (!initialized) return
    startUsageTracking()
    return stopUsageTracking
  }, [initialized])

  if (loadFailed) {
    return (
      <main className="min-h-dvh flex flex-col items-center justify-center gap-4 px-6 text-center">
        <p role="alert">{t('load_failed')}</p>
        <button type="button" onClick={() => void initialize()} className="btn-gradient rounded-xl px-6 py-3">
          {t('try_again')}
        </button>
      </main>
    )
  }

  if (!initialized) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <div role="status" className="flex flex-col items-center gap-4">
          <div className="design-loader-dot" aria-hidden="true" />
          <p className="text-text-muted text-sm">{t('loading')}</p>
        </div>
      </div>
    )
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh">
        <div className="design-mesh" aria-hidden="true"><i /><i /><i /></div>
        <div className="design-content">
          <WorkspaceNavigation dark={dark} toggleTheme={button => changeTheme(!dark, button)} />
          <DesignPage key={location.pathname}>
            <Routes>
              <Route path="/" element={<Workers />} />
              <Route path="/workers/:id" element={<WorkerDetail />} />
              <Route path="/workers/:workerId/live" element={<LiveSoftProfilesPage />} />
              <Route path="/workers/:workerId/live/:profileId" element={<LiveSoftProfileDetail />} />
              <Route path="/workers/:workerId/anketas/new" element={<AnketaForm />} />
              <Route path="/workers/:id/profit/new" element={<ProfitForm />} />
              <Route path="/anketas/:id" element={<AnketaDetail />} />
              <Route path="/anketas/:id/edit" element={<AnketaForm />} />
              <Route path="/finance" element={<Finance />} />
              <Route path="/profile" element={<Profile dark={dark} setDark={changeTheme} />} />
              <Route path="/stats" element={<Stats />} />
            </Routes>
          </DesignPage>
        </div>
        {openedGoalId && <GoalView goalId={openedGoalId} />}
        <PaymentTicket />
      </div>
    </MotionConfig>
  )
}
