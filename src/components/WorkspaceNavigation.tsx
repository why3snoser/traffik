import { playSound } from '@/lib/uiSounds'
import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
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
    playSound('open')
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
    playSound('navigate')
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
        className="workspace-dock-item"
        aria-haspopup="dialog"
        aria-controls={`${id}-dialog`}
        aria-expanded={open}
        aria-keyshortcuts="Control+K Meta+K"
        aria-label={t('search')}
        onClick={openFinder}
      >
        <Search size={16} strokeWidth={1.65} aria-hidden="true" />
        <span className="workspace-dock-label" aria-hidden="true">{t('search')} <kbd>{shortcut}</kbd></span>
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

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0] ?? '').join('').toLocaleUpperCase()
}

function playNavigationSound(event: React.MouseEvent<HTMLAnchorElement>) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  if (event.currentTarget.href !== location.href) playSound('navigate')
}

function WorkspaceTabs({ active }: { active?: string }) {
  const t = useT()
  const track = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const element = track.current
    if (!element) return
    const activeLink = element.querySelector<HTMLAnchorElement>(':scope > [aria-current]')
    if (!activeLink) {
      delete element.dataset.ready
      return
    }

    function measure() {
      if (!element || !activeLink) return
      const padding = parseFloat(getComputedStyle(element).paddingLeft)
      const start = activeLink.offsetLeft - padding
      element.style.setProperty('--tab-offset', `${start}px`)
      element.style.setProperty('--tab-edge', `${start + activeLink.offsetWidth}px`)
    }

    measure()
    element.dataset.ready = ''
    activeLink.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    observer.observe(activeLink)
    return () => observer.disconnect()
  }, [active])

  return (
    <nav className="workspace-tabs" aria-label={t('nav_workspace')}>
      <div ref={track} className="workspace-tabs-track">
        {sections.map(({ href, label }) => (
          <Link key={href} to={href} onClick={playNavigationSound} className="workspace-tab" aria-current={href === active ? 'page' : undefined}>
            {t(label)}
          </Link>
        ))}
        <div className="workspace-tab-pill" aria-hidden="true">
          {sections.map(({ href, label }) => <span key={href} className="workspace-tab">{t(label)}</span>)}
        </div>
      </div>
    </nav>
  )
}

export function WorkspacePageHeading({ title, status, children }: { title: string; status?: string; children?: ReactNode }) {
  return (
    <div className="design-section-heading">
      <h1 className="display-title">{title}</h1>
      {children ?? (status && <span className="workspace-page-badge">{status}</span>)}
    </div>
  )
}

export function WorkspaceNavigation({ dark, toggleTheme }: { dark: boolean; toggleTheme: () => void }) {
  const t = useT()
  const { pathname } = useLocation()
  const current = pathname.replace(/\/+$/, '') || '/'
  const memberDetail = current.startsWith('/workers/') || current.startsWith('/anketas/')
  const active = memberDetail ? '/' : sections.find(section => section.href === current)?.href
  const workers = useStore(s => s.workers)
  const profile = useStore(s => s.profile)
  const totalRub = workers.reduce((sum, worker) => sum + worker.totalProfit, 0)
  const incomeLabel = `${t('total_earned')} ${fmtUsd(rubToUsd(totalRub, profile.settings.rubToUsd))}`
  const themeLabel = t(dark ? 'theme_light' : 'theme_dark')
  const ThemeIcon = dark ? Sun : Moon
  const dockSections = [sections[0], sections[3], sections[2], sections[1]]

  return (
    <>
      <header className="design-toolbar">
        <Link to="/" className="design-brand">
          <span className="design-brand-mark" aria-hidden="true"><Gem size={18} strokeWidth={1.8} /></span>
          <span className="min-w-0">
            <strong className="design-brand-name">Traffik</strong>
            <span className="design-brand-tagline">{t('sidebar_tagline')}</span>
          </span>
        </Link>
        <WorkspaceTabs active={active} />
        <div className="workspace-toolbar-actions">
          <Link to="/finance" className="workspace-wallet" title={incomeLabel} aria-label={incomeLabel}>
            <Wallet size={16} strokeWidth={1.7} aria-hidden="true" />
          </Link>
          {workers.length > 0 && (
            <div className="workspace-team">
              {workers.slice(0, 3).map(worker => (
                <Link key={worker.id} to={`/workers/${worker.id}`} title={worker.name} aria-label={worker.name} className="workspace-avatar">
                  {worker.avatarUrl ? <img src={worker.avatarUrl} alt="" /> : initials(worker.name)}
                </Link>
              ))}
              {workers.length > 3 && (
                <Link to="/#members" className="workspace-avatar workspace-avatar-more" aria-label={t('workers_count')(workers.length)}>
                  +{workers.length - 3}
                </Link>
              )}
            </div>
          )}
          <Link to="/profile" className="workspace-avatar workspace-avatar-profile" aria-label={t('nav_profile')} title={profile.name}>
            {initials(profile.name) || <UserRound size={17} aria-hidden="true" />}
          </Link>
        </div>
      </header>

      <nav className="workspace-dock" aria-label={t('dashboard_tools')}>
        <WorkspaceSearch />
        <span className="workspace-dock-divider" aria-hidden="true" />
        {dockSections.map(({ href, label, icon: Icon }, index) => (
          <Fragment key={href}>
            {index === 3 && <span className="workspace-dock-divider" aria-hidden="true" />}
            <Link to={href} onClick={playNavigationSound} className="workspace-dock-item" aria-label={t(label)} aria-current={href === active ? 'location' : undefined}>
              <Icon size={17} strokeWidth={1.65} aria-hidden="true" />
              <span className="workspace-dock-label" aria-hidden="true">{t(label)}</span>
            </Link>
          </Fragment>
        ))}
        <button type="button" className="workspace-dock-item" aria-label={themeLabel} onClick={() => { playSound('toggle'); toggleTheme() }}>
          <ThemeIcon size={16} strokeWidth={1.65} aria-hidden="true" />
          <span className="workspace-dock-label" aria-hidden="true">{themeLabel}</span>
        </button>
      </nav>
    </>
  )
}
