import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, Radio, X } from 'lucide-react'
import { lockBodyScroll, unlockBodyScroll } from '@/lib/bodyScrollLock'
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
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const profileTitleId = useId()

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
        setSelectedId(id => profiles.some(profile => profile.id === id) ? id : null)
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
  const selected = profiles.find(profile => profile.id === selectedId)
  const open = !!selected

  useLayoutEffect(() => {
    const element = dialog.current
    if (!open || !element) return
    const opener = document.activeElement
    element.showModal()
    lockBodyScroll()
    return () => {
      element.close()
      unlockBodyScroll()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [open])

  const statusText = status === 'loading' ? t('soft_profiles_loading')
    : status === 'unlinked' ? t('soft_profiles_unlinked')
    : status === 'unavailable' ? t('soft_profiles_unavailable')
    : t('tab_profiles')(profiles.length)

  return (
    <>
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
          <ul className="mx-4 grid gap-2 border-t border-border pb-4 pt-3">
            {profiles.map(profile => (
              <li key={profile.id}>
                <button type="button" aria-haspopup="dialog"
                  onClick={event => {
                    event.currentTarget.focus({ preventScroll: true })
                    setSelectedId(profile.id)
                  }}
                  className="flex w-full items-center gap-3 rounded-xl border border-border/70 bg-card px-3 py-2.5 text-left transition-colors hover:border-accent/40">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-glow font-semibold text-accent" aria-hidden="true">
                    {Array.from(profile.name.trim())[0]?.toLocaleUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1 break-words">
                    <span className="block text-sm font-medium text-text">{profile.name}</span>
                    {profile.city && <span className="block text-xs text-text-muted">{profile.city}</span>}
                  </span>
                  {profile.premium && <span className="shrink-0 rounded-full bg-accent-glow px-2 py-1 text-xs font-medium text-accent">Premium</span>}
                  <ChevronRight size={16} className="shrink-0 text-text-muted" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 pb-4 text-sm text-text-muted">{status === 'ready' ? t('no_profiles') : statusText}</p>
        )}
      </details>

      <dialog ref={dialog} aria-labelledby={profileTitleId} onCancel={event => {
        event.preventDefault()
        setSelectedId(null)
      }} className="m-auto max-w-md overflow-y-auto rounded-3xl border border-border bg-card p-5 text-text backdrop:bg-black/50"
        style={{ width: 'calc(100% - 28px)', maxHeight: 'calc(100dvh - 28px)' }}>
        {selected && (
          <>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 id={profileTitleId} className="min-w-0 break-words text-lg font-semibold">{selected.name}</h2>
              <button type="button" onClick={() => setSelectedId(null)} aria-label={t('goal_close')}
                className="grid size-11 shrink-0 place-items-center rounded-full text-text-muted hover:bg-text/5 hover:text-text">
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <dl className="divide-y divide-border rounded-xl border border-border px-4">
              <div className="py-3">
                <dt className="text-xs text-text-muted">{t('form_city_placeholder')}</dt>
                <dd className="break-words text-sm font-medium">{selected.city || '—'}</dd>
              </div>
              <div className="py-3">
                <dt className="text-xs text-text-muted">{t('soft_profile_plan')}</dt>
                <dd className="text-sm font-medium">{selected.premium ? 'Premium' : t('soft_profile_standard')}</dd>
              </div>
            </dl>
          </>
        )}
      </dialog>
    </>
  )
}
