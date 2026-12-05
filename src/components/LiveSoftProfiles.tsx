import { useEffect, useState } from 'react'
import { ChevronDown, Radio } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useT } from '@/i18n'

type SoftProfile = { id: string; name: string; city: string | null; premium: boolean }
type Snapshot = {
  profiles: SoftProfile[]
  status: 'loading' | 'ready' | 'unlinked' | 'unavailable'
}

function isSoftProfile(value: unknown): value is SoftProfile {
  if (!value || typeof value !== 'object') return false
  const row = value as Partial<SoftProfile>
  return typeof row.id === 'string' && typeof row.name === 'string' &&
    (row.city === null || typeof row.city === 'string') && typeof row.premium === 'boolean'
}

export function LiveSoftProfiles({ workerId }: { workerId: string }) {
  const t = useT()
  const [snapshot, setSnapshot] = useState<Snapshot>({ profiles: [], status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    let timer: number | undefined

    async function load() {
      const { data, error } = await supabase.from('soft_profile_snapshots')
        .select('profiles').eq('worker_id', workerId).abortSignal(controller.signal).maybeSingle()
      if (controller.signal.aborted) return

      if (error) {
        const missing = error.code === '42P01' || error.code === 'PGRST205'
        setSnapshot(previous => ({ ...previous, status: missing ? 'unlinked' : 'unavailable' }))
      } else {
        const profiles = Array.isArray(data?.profiles) ? data.profiles.filter(isSoftProfile) : []
        setSnapshot({ profiles, status: data ? 'ready' : 'unlinked' })
      }
      timer = window.setTimeout(load, 15_000)
    }

    void load()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [workerId])

  const { profiles, status } = snapshot
  const statusText = status === 'loading' ? t('soft_profiles_loading')
    : status === 'unlinked' ? t('soft_profiles_unlinked')
    : status === 'unavailable' ? t('soft_profiles_unavailable')
    : t('tab_profiles')(profiles.length)

  return (
    <details className="glass-light group mb-3 rounded-2xl">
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
        <ul className="mx-4 mb-2 divide-y divide-border border-t border-border">
          {profiles.map(profile => (
            <li key={profile.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0 break-words">
                <p className="text-sm font-medium text-text">{profile.name}</p>
                {profile.city && <p className="text-xs text-text-muted">{profile.city}</p>}
              </div>
              {profile.premium && <span className="shrink-0 rounded-full bg-accent-glow px-2 py-1 text-xs font-medium text-accent">Premium</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 pb-4 text-sm text-text-muted">{status === 'ready' ? t('no_profiles') : statusText}</p>
      )}
    </details>
  )
}
