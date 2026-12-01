import { useEffect } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import BottomNav from '@/components/BottomNav'
import Sidebar from '@/components/Sidebar'
import DesignPage from '@/design/DesignPage'
import ValleyBackdrop from '@/design/ValleyBackdrop'
import GoalView from '@/components/GoalView'
import { PaymentTicket } from '@/components/PaymentTicket'
import Workers from '@/pages/Workers'
import WorkerDetail from '@/pages/WorkerDetail'
import AnketaDetail from '@/pages/AnketaDetail'
import AnketaForm from '@/pages/AnketaForm'
import Finance from '@/pages/Finance'
import ProfitForm from '@/pages/ProfitForm'
import Profile from '@/pages/Profile'
import Stats from '@/pages/Stats'
import { useStore } from '@/store'
import { startUsageTracking, stopUsageTracking } from '@/lib/usage'

export default function App() {
  /* Selectors, not a bare `useStore()`. Subscribing to the whole store re-rendered
     App — and with it the WebGL backdrop and every route — on any state change. */
  const initialized = useStore(s => s.initialized)
  const initialize = useStore(s => s.initialize)
  const openedGoalId = useStore(s => s.openedGoalId)
  const location = useLocation()

  useEffect(() => {
    initialize()
    startUsageTracking()
    return stopUsageTracking
  }, [])

  if (!initialized) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="design-loader-dot" aria-hidden="true" />
          <p className="text-text-muted text-sm">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh">
      <ValleyBackdrop muted={location.pathname !== '/'} />
      <Sidebar />
      <div className="design-content min-w-0">
        <div className="relative">
          <DesignPage key={location.pathname}>
            <Routes>
              <Route path="/" element={<Workers />} />
              <Route path="/workers/:id" element={<WorkerDetail />} />
              <Route path="/workers/:workerId/anketas/new" element={<AnketaForm />} />
              <Route path="/workers/:id/profit/new" element={<ProfitForm />} />
              <Route path="/anketas/:id" element={<AnketaDetail />} />
              <Route path="/anketas/:id/edit" element={<AnketaForm />} />
              <Route path="/finance" element={<Finance />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/stats" element={<Stats />} />
            </Routes>
          </DesignPage>
          {/* Bottom nav only on mobile */}
          <div className="md:hidden">
            <BottomNav />
          </div>
        </div>

        {/* The goal overlay is `fixed inset-0` and opaque, so it stacks on top
            of the page instead of replacing it. Routing both through a single
            `mode="wait"` presence kept the page unmounted until the overlay's
            exit finished — and switching goals inside the overlay left a
            `layoutId` handoff in flight that stalled that exit, leaving a
            blank, unclickable screen. The overlay now owns its own fade-out
            and clears the store when it ends, so no presence bookkeeping sits
            between the close button and the page. */}
        {openedGoalId && <GoalView goalId={openedGoalId} />}
      </div>

      {/* Sits outside the content column so the receipt centres on the whole
          viewport, not just the page area beside the sidebar. */}
      <PaymentTicket />
    </div>
  )
}
