import { ChevronRight } from 'lucide-react'
import { useT } from '@/i18n'

export function AnketaListCard({ name, age, cityCount, caption, premium, onOpen }: {
  name: string
  age?: number | null
  cityCount: number
  caption?: string | null
  premium?: boolean
  onOpen: () => void
}) {
  const t = useT()
  return (
    <button type="button" onClick={onOpen}
      className="glass-light neon-hover flex items-center gap-3 rounded-2xl p-4 text-left transition-transform active:scale-[0.98]">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-accent/20 bg-accent-glow" aria-hidden="true">
        <span className="gradient-text text-base font-bold">{Array.from(name.trim())[0]?.toLocaleUpperCase()}</span>
      </div>
      <div className="min-w-0 flex-1 break-words">
        <p className="font-semibold text-text">{name}{age ? `, ${age}` : ''}</p>
        <p className="mt-0.5 text-xs text-text-muted">
          {t('cities_count')(cityCount)}
          {caption && ` · ${caption}`}
        </p>
      </div>
      {premium && <span className="shrink-0 rounded-full bg-accent-glow px-2 py-1 text-xs font-medium text-accent">Premium</span>}
      <ChevronRight size={16} className="shrink-0 text-text-muted" aria-hidden="true" />
    </button>
  )
}
