import { NavLink } from 'react-router-dom'
import { Users, DollarSign, User, BarChart2, Gem } from 'lucide-react'
import { useT } from '@/i18n'
import { useStore } from '@/store'
import { rubToUsd, fmtUsd } from '@/types'

export default function Sidebar() {
  const t = useT()
  const { workers, profile } = useStore()
  const totalRub = workers.reduce((s, w) => s + w.totalProfit, 0)
  const totalUsd = rubToUsd(totalRub, profile.settings.rubToUsd)

  const navItems = [
    { to: '/', icon: Users, label: t('nav_workers'), exact: true },
    { to: '/finance', icon: DollarSign, label: t('nav_finance'), exact: false },
    { to: '/stats', icon: BarChart2, label: t('nav_stats'), exact: false },
    { to: '/profile', icon: User, label: t('nav_profile'), exact: false },
  ]

  return (
    <header className="design-toolbar">
      <div className="design-brand">
        <span className="design-brand-mark" aria-hidden="true"><Gem size={16} /></span>
        <div className="min-w-0">
          <p className="design-brand-name">TRAFFIK</p>
          <p className="design-brand-tagline">{t('sidebar_tagline')}</p>
        </div>
      </div>

      <nav className="design-desktop-nav">
        {navItems.map(({ to, icon: Icon, label, exact }) => (
          <NavLink key={to} to={to} end={exact}>
            <Icon size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="design-toolbar-balance">
        <div className="design-toolbar-meta">
          <p>{t('workers_count')(workers.length)}</p>
          <p>TRAFFIK v1.0</p>
        </div>
        <div className="design-toolbar-total">
          <p className="design-toolbar-label">{t('total_earned')}</p>
          <p className="tabular-nums font-semibold">{fmtUsd(totalUsd)}</p>
        </div>
      </div>
    </header>
  )
}
