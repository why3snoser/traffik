import type { ReactNode } from 'react'
import { Gift, LayoutGrid, LayoutList, Link2, MapPin, type LucideIcon } from 'lucide-react'
import { useT } from '@/i18n'

export const ANKETA_DETAIL_COLUMN = 'w-full max-w-[44rem]'
export type LocationLayout = 'list' | 'grid'

export function AnketaLocations({ layout, onLayoutChange, children, grouped = false }: {
  layout: LocationLayout
  onLayoutChange: (layout: LocationLayout) => void
  children: ReactNode
  grouped?: boolean
}) {
  const t = useT()
  const grid = layout === 'grid'
  return (
    <section className={`${ANKETA_DETAIL_COLUMN} ${grid ? 'lg:max-w-none' : ''}`}>
      <div className="mb-3 flex items-center justify-between gap-3 px-1">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">{t('cities_header')}</h3>
        <div role="group" aria-label={t('cities_header')} className="hidden items-center gap-1 rounded-xl border border-border bg-card p-1 lg:inline-flex">
          {(['list', 'grid'] as const).map(mode => {
            const Icon = mode === 'list' ? LayoutList : LayoutGrid
            return (
              <button key={mode} type="button" aria-pressed={layout === mode} onClick={() => onLayoutChange(mode)}
                className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${layout === mode ? 'bg-accent text-bg' : 'text-text-muted hover:text-text'}`}>
                <Icon size={14} aria-hidden="true" />
                {t(mode === 'list' ? 'locations_list' : 'locations_grid')}
              </button>
            )
          })}
        </div>
      </div>
      <div data-layout={layout} className={grouped ? 'content-sequence grid gap-5' : `content-sequence grid gap-3 ${grid ? 'lg:auto-rows-fr lg:grid-cols-[repeat(auto-fit,minmax(23rem,1fr))]' : ''}`}>
        {children}
      </div>
    </section>
  )
}

export function AnketaLocationCard({ city, layout, statusIcon, onCityClick, children }: {
  city: string
  layout: LocationLayout
  statusIcon?: ReactNode
  onCityClick?: () => void
  children: ReactNode
}) {
  const grid = layout === 'grid'
  const headingClass = `grid min-h-16 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2.5 border-b border-border bg-accent/[0.045] px-3 py-3 text-left sm:px-4 ${grid ? 'lg:h-[4.375rem] lg:shrink-0 lg:items-center' : ''}`
  const Title = onCityClick ? 'span' : 'h4'
  const heading = (
    <>
      <span className="grid size-9 place-items-center rounded-xl border border-accent/15 bg-accent/[0.08] text-accent-light">
        <MapPin size={17} aria-hidden="true" />
      </span>
      <Title className={`min-w-0 pt-1.5 text-base font-semibold leading-snug text-text [overflow-wrap:anywhere] ${grid ? 'lg:line-clamp-2 lg:pt-0' : ''}`}>
        {city}
      </Title>
      {statusIcon && <span className={`flex items-center pt-2.5 ${grid ? 'lg:pt-0' : ''}`} aria-hidden="true">{statusIcon}</span>}
    </>
  )

  return (
    <article className={`min-w-0 overflow-hidden rounded-[20px] border border-border bg-card ${grid ? 'lg:flex lg:flex-col' : ''}`}>
      {onCityClick ? (
        <button type="button" title={city} onClick={onCityClick} className={`${headingClass} transition-colors hover:bg-accent/[0.08]`}>
          {heading}
        </button>
      ) : <header className={headingClass}>{heading}</header>}
      <div className={`grid gap-3 p-3 sm:p-4 ${grid ? 'lg:flex lg:flex-1 lg:flex-col' : ''}`}>
        {children}
      </div>
    </article>
  )
}

export function AnketaLinkedData({ children }: { children: ReactNode }) {
  const t = useT()
  return (
    <section className="min-w-0 rounded-2xl border border-border bg-text/5 p-2.5 sm:p-3">
      <h4 className="mb-2 flex items-center gap-2 px-0.5 text-xs font-semibold text-text">
        <Link2 size={14} className="text-text-muted" aria-hidden="true" />
        {t('locations_linked_data')}
      </h4>
      {children}
    </section>
  )
}

export function AnketaSubscriptionPanel({ layout, children }: { layout: LocationLayout; children: ReactNode }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-accent/15 bg-accent/[0.035] p-2.5 ${layout === 'grid' ? 'lg:mt-auto' : ''}`}>
      {children}
    </section>
  )
}

export function AnketaSubscriptionHeader({ title, onOpen }: { title: string; onOpen?: () => void }) {
  const t = useT()
  return (
    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2">
      <h4 className="flex items-center gap-2 px-0.5 text-xs font-semibold text-accent-light">
        <Gift size={14} aria-hidden="true" />{title}
      </h4>
      {onOpen && <button type="button" onClick={onOpen}
        className="min-h-10 rounded-lg px-2 text-xs font-medium text-text-muted hover:text-accent-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
        {t('subscription_accounts')}
      </button>}
    </div>
  )
}

export function AnketaAddSubscription({ layout, onClick, disabled }: { layout: LocationLayout; onClick: () => void; disabled?: boolean }) {
  const t = useT()
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-medium text-accent-light disabled:opacity-50 ${layout === 'grid' ? 'lg:min-h-10' : ''}`}>
      <Gift size={14} aria-hidden="true" />{t('subscription_add')}
    </button>
  )
}

export type CopyStatus = 'copied' | 'failed'

export function LocationCopyRow({ label, value, icon: Icon, status, onCopy, truncate, compact }: {
  label: string
  value: string
  icon: LucideIcon
  status?: CopyStatus
  onCopy: (value: string) => void
  truncate?: boolean
  compact?: boolean
}) {
  const t = useT()
  const feedback = status === 'copied' ? t('locations_copied') : status === 'failed' ? t('locations_copy_failed') : t('locations_copy')

  return (
    <button
      type="button"
      aria-label={`${t('locations_copy')} ${label}`}
      onClick={() => onCopy(value)}
      className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-border bg-bg/60 px-2.5 text-left transition-colors hover:border-accent/35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent sm:gap-3 sm:px-3 ${compact ? 'min-h-[3.25rem] py-1.5 sm:min-h-12' : 'min-h-14 py-2'}`}
    >
      <Icon size={15} className="text-text-muted" aria-hidden="true" />
      <span className="min-w-0">
        <span className="block text-[11px] font-medium text-text-muted">{label}</span>
        <span className={`block font-mono text-base text-text sm:text-sm ${truncate ? 'truncate' : '[overflow-wrap:anywhere]'}`}>{value}</span>
      </span>
      <span
        aria-live="polite"
        className={`rounded-md bg-accent/[0.07] px-1.5 py-1 text-[11px] font-medium ${status === 'copied' ? 'text-success' : status === 'failed' ? 'text-danger' : 'text-accent-light'}`}
      >
        {feedback}
      </span>
    </button>
  )
}
