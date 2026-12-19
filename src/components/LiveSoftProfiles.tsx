import { Link } from 'react-router-dom'
import { ChevronRight, Radio } from 'lucide-react'
import { useLiveSoftProfiles } from '@/lib/liveSoftProfiles'
import { useT } from '@/i18n'

export function LiveSoftProfiles({ workerId }: { workerId: string }) {
  const t = useT()
  const { profiles, status } = useLiveSoftProfiles(workerId)
  const statusText = status === 'loading' ? t('soft_profiles_loading')
    : status === 'unlinked' ? t('soft_profiles_unlinked')
    : status === 'unavailable' ? t('soft_profiles_unavailable')
    : t('tab_profiles')(profiles.length)

  return (
    <Link to={`/workers/${encodeURIComponent(workerId)}/live`}
      className="glass-light neon-hover mb-3 flex min-h-16 items-center gap-3 rounded-2xl p-4 text-left transition-transform active:scale-[0.98]">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-accent/20 bg-accent-glow text-accent" aria-hidden="true">
        <Radio size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-text">{t('synced_profiles')}</span>
        <span className="block text-xs text-text-muted" aria-live="polite">{statusText}</span>
      </span>
      <ChevronRight size={16} className="shrink-0 text-text-muted" aria-hidden="true" />
    </Link>
  )
}
