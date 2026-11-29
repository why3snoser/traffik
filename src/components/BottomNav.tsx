import { NavLink } from 'react-router-dom'
import { Users, DollarSign, BarChart2, User } from 'lucide-react'
import { useT } from '@/i18n'

export default function BottomNav() {
  const t = useT()

  const navItems = [
    { to: '/', icon: Users, label: t('nav_workers'), exact: true },
    { to: '/finance', icon: DollarSign, label: t('nav_finance'), exact: false },
    { to: '/stats', icon: BarChart2, label: t('nav_stats'), exact: false },
    { to: '/profile', icon: User, label: t('nav_profile'), exact: false },
  ]

  return (
    /* No `safe-bottom` here on purpose. The wrapper used to add
       `padding-bottom: env(safe-area-inset-bottom)` *and* the capsule added
       `margin-bottom: max(10px, env(safe-area-inset-bottom))`, so on a notched
       phone the home-indicator inset was counted twice and the bar floated
       ~70px off the bottom edge. The capsule owns the inset now. */
    <div className="fixed bottom-0 left-0 right-0 z-40 flex justify-center pointer-events-none">
      <nav className="design-mobile-nav pointer-events-auto">
        <div className="flex items-center gap-1">
          {navItems.map(({ to, icon: Icon, label, exact }) => (
            <NavLink
              key={to}
              to={to}
              end={exact}
              className="design-mobile-link"
            >
              {({ isActive }) => (
                <>
                  <Icon
                    size={20}
                    strokeWidth={isActive ? 2.4 : 1.9}
                    aria-hidden="true"
                  />
                  {/* Labels are translated, so a long one (e.g. "Statistiken")
                      must clip rather than force the capsule wider than the phone. */}
                  <span
                    className="max-w-full truncate px-1 text-[10px] font-semibold leading-none"
                  >
                    {label}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
