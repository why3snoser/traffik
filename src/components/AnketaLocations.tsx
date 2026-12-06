import type { ReactNode } from 'react'
import { LayoutGrid, LayoutList } from 'lucide-react'
import { useT } from '@/i18n'

export const ANKETA_DETAIL_COLUMN = 'w-full max-w-[44rem]'
export type LocationLayout = 'list' | 'grid'

export function AnketaLocations({ layout, onLayoutChange, children }: {
  layout: LocationLayout
  onLayoutChange: (layout: LocationLayout) => void
  children: ReactNode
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
      <div className={`grid gap-3 ${grid ? 'lg:auto-rows-fr lg:grid-cols-[repeat(auto-fit,minmax(23rem,1fr))]' : ''}`}>
        {children}
      </div>
    </section>
  )
}
