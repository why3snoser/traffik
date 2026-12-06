import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Gift, MapPin } from 'lucide-react'
import { ANKETA_DETAIL_COLUMN, AnketaLocations, type LocationLayout } from '@/components/AnketaLocations'
import { useLiveSoftProfiles } from '@/lib/liveSoftProfiles'
import { useT } from '@/i18n'

let premiumEditorKey = ''

function LiveSoftProfile({ workerId, profileId }: { workerId: string; profileId: string }) {
  const t = useT()
  const { profiles, status, premiumReady, marked, setPremium } = useLiveSoftProfiles(workerId)
  const [layout, setLayout] = useState<LocationLayout>('list')
  const [askingKey, setAskingKey] = useState(false)
  const [entryKey, setEntryKey] = useState('')
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<'key' | 'save' | null>(null)
  const profile = profiles.find(candidate => candidate.id === profileId)
  const premiumMarked = marked.has(profileId)

  async function savePremium(key: string) {
    setSaving(true)
    setFailure(null)
    try {
      const error = await setPremium(profileId, !premiumMarked, key)
      if (!error) {
        premiumEditorKey = key
        setEntryKey('')
        setAskingKey(false)
        return
      }
      if (error.code === '42501') {
        premiumEditorKey = ''
        setEntryKey('')
        setAskingKey(true)
        setFailure('key')
      } else setFailure('save')
    } catch {
      setFailure('save')
    } finally {
      setSaving(false)
    }
  }

  const back = <Link to={`/workers/${encodeURIComponent(workerId)}`} state={{ openSoftProfiles: true }} aria-label="Live from soft"
    className="flex size-9 items-center justify-center rounded-xl border border-border bg-card text-text-muted hover:text-text">
    <ArrowLeft size={18} aria-hidden="true" />
  </Link>

  return (
    <div className="w-full pb-28 md:px-8 md:pb-8">
      <div className={`mx-auto mb-5 px-4 pt-6 md:px-0 ${ANKETA_DETAIL_COLUMN}`}>
        <div className="mb-5">{back}</div>
        {profile ? (
          <div className="mb-1 flex items-center gap-4">
            <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl border border-accent/20 bg-accent-glow" aria-hidden="true">
              <span className="gradient-text text-2xl font-bold">{Array.from(profile.name.trim())[0]?.toLocaleUpperCase()}</span>
            </div>
            <div className="min-w-0">
              <h2 className="design-heading break-words text-xl font-bold text-text">{profile.name}</h2>
              {Number.isInteger(profile.preset_number) && <p className="mt-0.5 text-sm text-text-muted">№ {profile.preset_number}</p>}
            </div>
          </div>
        ) : (
          <p className="text-sm text-text-muted" role="status">{status === 'loading' ? t('soft_profiles_loading') : status === 'unavailable' ? t('soft_profiles_unavailable') : t('not_found')}</p>
        )}
      </div>

      {profile && (
        <div className="flex flex-col items-center gap-4 px-4 md:px-0">
          <AnketaLocations layout={layout} onLayoutChange={setLayout}>
            <article className="min-w-0 overflow-hidden rounded-[20px] border border-border bg-card">
              <header className="flex min-h-16 items-center gap-2.5 border-b border-border bg-accent/[0.045] px-3 py-3 sm:px-4">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-glow text-accent" aria-hidden="true"><MapPin size={16} /></span>
                <h4 className="min-w-0 flex-1 break-words font-semibold text-text">{profile.city || t('form_city_placeholder')}</h4>
              </header>
              <div className="p-3 sm:p-4">
                <section className="rounded-2xl border border-accent/15 bg-accent/[0.035] p-2.5">
                  <p className="px-2 pt-1 text-xs font-medium text-text-muted" aria-live="polite">
                    {premiumMarked ? t('soft_premium_marked') : profile.premium ? 'Premium' : t('soft_profile_standard')}
                  </p>
                  {askingKey ? (
                    <form className="grid gap-2 p-2" onSubmit={event => {
                      event.preventDefault()
                      if (!saving && premiumReady && entryKey.trim()) void savePremium(entryKey.trim())
                    }}>
                      <label className="text-sm text-text-muted">
                        {t('soft_premium_editor_key')}
                        <input type="password" autoComplete="off" autoFocus required value={entryKey} onChange={event => setEntryKey(event.target.value)}
                          className="mt-1 block w-full rounded-xl border border-border bg-card px-3 py-2 text-text" />
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <button type="submit" disabled={saving || !entryKey.trim() || !premiumReady} className="workspace-button">{t('save')}</button>
                        <button type="button" disabled={saving} onClick={() => { setAskingKey(false); setEntryKey(''); setFailure(null) }} className="workspace-button">{t('cancel')}</button>
                      </div>
                    </form>
                  ) : (
                    <button type="button" disabled={saving || !premiumReady} onClick={() => {
                      if (premiumEditorKey) void savePremium(premiumEditorKey)
                      else setAskingKey(true)
                    }} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-medium text-accent-light enabled:hover:bg-accent/[0.06] disabled:opacity-50">
                      <Gift size={14} aria-hidden="true" />
                      {t(premiumMarked ? 'soft_premium_remove' : 'soft_premium_add')}
                    </button>
                  )}
                  {(!premiumReady || failure) && <p className="px-2 pb-1 text-xs text-text-muted" role="status">
                    {t(failure === 'key' ? 'soft_premium_invalid_key' : 'soft_premium_unavailable')}
                  </p>}
                </section>
              </div>
            </article>
          </AnketaLocations>
        </div>
      )}
    </div>
  )
}

export default function LiveSoftProfileDetail() {
  const { workerId = '', profileId = '' } = useParams()
  return <LiveSoftProfile key={`${workerId}/${profileId}`} workerId={workerId} profileId={profileId} />
}
