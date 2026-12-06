import { Link, useLocation } from 'react-router-dom'
import { ChevronDown, ChevronRight, Radio } from 'lucide-react'
import { useLiveSoftProfiles } from '@/lib/liveSoftProfiles'
import { useT } from '@/i18n'

export function LiveSoftProfiles({ workerId }: { workerId: string }) {
  const t = useT()
  const location = useLocation()
  const { profiles, status, marked } = useLiveSoftProfiles(workerId)
  const statusText = status === 'loading' ? t('soft_profiles_loading')
    : status === 'unlinked' ? t('soft_profiles_unlinked')
    : status === 'unavailable' ? t('soft_profiles_unavailable')
    : t('tab_profiles')(profiles.length)

  return (
    <details open={location.state?.openSoftProfiles || undefined} className="glass-light group mb-3 rounded-2xl">
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-2xl p-4 [&::-webkit-details-marker]:hidden">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-accent/20 bg-accent-glow text-accent" aria-hidden="true">
          <Radio size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-text">Live from soft</span>
          <span className="block text-xs text-text-muted" aria-live="polite">{statusText}</span>
        </span>
        <ChevronDown size={17} className="shrink-0 text-text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      {profiles.length > 0 ? (
        <ul className="mx-4 grid gap-2 border-t border-border pb-4 pt-3">
          {profiles.map(profile => (
            <li key={profile.id}>
              <Link to={`/workers/${encodeURIComponent(workerId)}/live/${encodeURIComponent(profile.id)}`}
                className="flex w-full items-center gap-3 rounded-xl border border-border/70 bg-card px-3 py-2.5 text-left transition-colors hover:border-accent/40">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-glow font-semibold text-accent" aria-hidden="true">
                  {Array.from(profile.name.trim())[0]?.toLocaleUpperCase()}
                </span>
                <span className="min-w-0 flex-1 break-words">
                  <span className="block text-sm font-medium text-text">{profile.name}</span>
                  {profile.city && <span className="block text-xs text-text-muted">{profile.city}</span>}
                </span>
                {(profile.premium || marked.has(profile.id)) && <span className="shrink-0 rounded-full bg-accent-glow px-2 py-1 text-xs font-medium text-accent">Premium</span>}
                <ChevronRight size={16} className="shrink-0 text-text-muted" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 pb-4 text-sm text-text-muted">{status === 'ready' ? t('no_profiles') : statusText}</p>
      )}
    </details>
  )
}
