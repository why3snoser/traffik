import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { motion } from 'framer-motion'
import { ArrowUpRight, BarChart3, Gem, Moon, Search, Sun, UserRound, Users, Wallet, X } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { INTL_LOCALE, useLang, useT } from '@/i18n'
import { lockBodyScroll, unlockBodyScroll } from '@/lib/bodyScrollLock'
import { useStore } from '@/store'
import { fmtUsd, rubToUsd } from '@/types'

const sections = [
  { href: '/', label: 'nav_workers', icon: Users },
  { href: '/finance', label: 'nav_finance', icon: Wallet },
  { href: '/stats', label: 'nav_stats', icon: BarChart3 },
  { href: '/profile', label: 'nav_profile', icon: UserRound },
] as const

function WorkspaceSearch() {
  const t = useT()
  const lang = useLang()
  const workers = useStore(s => s.workers)
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const pendingHref = useRef<string | null>(null)
  const id = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [position, setPosition] = useState(0)
  const locale = INTL_LOCALE[lang]
  const keyword = query.trim().toLocaleLowerCase(locale)
  const shortcut = navigator.platform.startsWith('Mac') ? '⌘ K' : 'Ctrl K'

  const destinations = [
    ...sections.map(section => ({ ...section, label: t(section.label), detail: '' })),
    ...workers.map(worker => ({
      href: `/workers/${worker.id}`,
      label: worker.name,
      detail: t('nav_workers'),
      icon: UserRound,
    })),
  ]
  const matches = destinations.filter(item => item.label.toLocaleLowerCase(locale).includes(keyword)).slice(0, 10)
  const active = Math.min(position, matches.length - 1)

  const openFinder = useCallback(() => {
    const panel = dialog.current
    if (!panel) return
    if (panel.open) {
      input.current?.focus()
      return
    }
    if (document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) return
    setQuery('')
    setPosition(0)
    panel.showModal()
    input.current?.focus()
    setOpen(true)
  }, [])

  useEffect(() => {
    function onShortcut(event: globalThis.KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.isComposing || event.key.toLowerCase() !== 'k') return
      event.preventDefault()
      if (!event.repeat) openFinder()
    }
    window.addEventListener('keydown', onShortcut)
    return () => window.removeEventListener('keydown', onShortcut)
  }, [openFinder])

  useEffect(() => {
    if (!open) return
    lockBodyScroll()
    return unlockBodyScroll
  }, [open])

  function select(href: string) {
    pendingHref.current = href
    dialog.current?.close()
  }

  function finishClosing() {
    setOpen(false)
    const href = pendingHref.current
    pendingHref.current = null
    if (href) navigate(href)
  }

  function onInputKey(event: KeyboardEvent<HTMLInputElement>) {
    if (active < 0 || event.nativeEvent.isComposing) return
    if (event.key === 'Enter') {
      event.preventDefault()
      select(matches[active].href)
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const next = (active + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length
      setPosition(next)
      document.getElementById(`${id}-result-${next}`)?.scrollIntoView({ block: 'nearest' })
    }
  }

  return (
    <div className="workspace-search">
      <button
        type="button"
        className="workspace-search-trigger"
        aria-haspopup="dialog"
        aria-controls={`${id}-dialog`}
        aria-expanded={open}
        aria-keyshortcuts="Control+K Meta+K"
        aria-label={t('search')}
        onClick={openFinder}
      >
        <Search size={17} aria-hidden="true" />
        <span>{t('search')}</span>
        <kbd>{shortcut}</kbd>
      </button>
      <dialog
        ref={dialog}
        id={`${id}-dialog`}
        className="workspace-finder"
        aria-label={t('search')}
        onClose={finishClosing}
        onKeyDown={event => {
          if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
            event.preventDefault()
            event.currentTarget.close()
          }
        }}
        onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close() }}
      >
        <div className="workspace-finder-content">
          <div className="workspace-finder-field">
            <Search size={20} aria-hidden="true" />
            <input
              ref={input}
              type="search"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={open}
              aria-controls={`${id}-results`}
              aria-activedescendant={active < 0 ? undefined : `${id}-result-${active}`}
              aria-label={t('search_placeholder')}
              placeholder={t('search_placeholder')}
              value={query}
              onChange={event => { setQuery(event.target.value); setPosition(0) }}
              onKeyDown={onInputKey}
            />
            <button type="button" aria-label={t('goal_close')} onClick={() => dialog.current?.close()}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <ul id={`${id}-results`} role="listbox" aria-label={t('search')} className="workspace-finder-results">
            {matches.map(({ href, label, detail, icon: Icon }, index) => (
              <li
                key={href}
                id={`${id}-result-${index}`}
                role="option"
                aria-selected={index === active}
                onMouseMove={() => setPosition(index)}
                onClick={() => select(href)}
              >
                <span className="finder-result-icon"><Icon size={17} aria-hidden="true" /></span>
                <span className="finder-result-label">{label}{detail && <small>{detail}</small>}</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </li>
            ))}
          </ul>
          {matches.length === 0 && <p className="workspace-finder-empty" role="status">{t('search_empty')}</p>}
        </div>
      </dialog>
    </div>
  )
}

export function WorkspaceHeader() {
  const t = useT()
  const totalRub = useStore(s => s.workers).reduce((sum, worker) => sum + worker.totalProfit, 0)
  const rubRate = useStore(s => s.profile.settings.rubToUsd)

  return (
    <header className="design-toolbar">
      <Link to="/" className="design-brand">
        <span className="design-brand-mark" aria-hidden="true"><Gem size={20} strokeWidth={1.8} /></span>
        <span className="min-w-0">
          <strong className="design-brand-name">Traffik</strong>
          <span className="design-brand-tagline">{t('sidebar_tagline')}</span>
        </span>
      </Link>
      <WorkspaceSearch />
      <Link className="design-toolbar-total" to="/finance">
        <span className="design-toolbar-total-icon" aria-hidden="true"><Wallet size={17} /></span>
        <span className="min-w-0">
          <span className="design-toolbar-label">{t('total_earned')}</span>
          <strong className="block tabular-nums">{fmtUsd(rubToUsd(totalRub, rubRate))}</strong>
        </span>
      </Link>
    </header>
  )
}

export function WorkspaceDock({ dark, toggleTheme }: { dark: boolean; toggleTheme: () => void }) {
  const t = useT()
  const { pathname } = useLocation()
  const current = pathname.replace(/\/+$/, '') || '/'
  const memberDetail = current.startsWith('/workers/') || current.startsWith('/anketas/')
  const themeLabel = t(dark ? 'theme_light' : 'theme_dark')
  const ThemeIcon = dark ? Sun : Moon

  return (
    <nav className="workspace-dock" aria-label={t('nav_workspace')}>
      {sections.map(({ href, label, icon: Icon }) => {
        const active = current === href || (href === '/' && memberDetail)
        return (
          <Link
            key={href}
            to={href}
            className="workspace-dock-item"
            aria-label={t(label)}
            aria-current={current === href ? 'page' : active ? 'location' : undefined}
          >
            {active && (
              <motion.span
                layoutId="workspace-dock-selection"
                className="workspace-dock-selection"
                transition={{ type: 'spring', stiffness: 410, damping: 34 }}
                aria-hidden="true"
              />
            )}
            <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
            <span className="workspace-dock-label" aria-hidden="true">{t(label)}</span>
          </Link>
        )
      })}
      <span className="workspace-dock-divider" aria-hidden="true" />
      <button type="button" className="workspace-dock-item" aria-label={themeLabel} onClick={toggleTheme}>
        <ThemeIcon size={20} strokeWidth={1.8} aria-hidden="true" />
        <span className="workspace-dock-label workspace-theme-label" aria-hidden="true">{themeLabel}</span>
      </button>
    </nav>
  )
}
