import { useState } from 'react'
import { Gift } from 'lucide-react'
import { AnketaLinkedData, AnketaLocationCard, type LocationLayout } from '@/components/AnketaLocations'
import type { SoftProfile, useLiveSoftProfiles } from '@/lib/liveSoftProfiles'
import { useT } from '@/i18n'

let premiumEditorKey = ''

export function LiveSoftLocationCard({ profile, layout, premiumReady, premiumMarked, setPremium }: {
  profile: SoftProfile
  layout: LocationLayout
  premiumReady: boolean
  premiumMarked: boolean
  setPremium: ReturnType<typeof useLiveSoftProfiles>['setPremium']
}) {
  const t = useT()
  const [askingKey, setAskingKey] = useState(false)
  const [entryKey, setEntryKey] = useState('')
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<'key' | 'save' | null>(null)
  const hasNumber = Number.isInteger(profile.preset_number)

  async function savePremium(key: string) {
    setSaving(true)
    setFailure(null)
    try {
      const error = await setPremium(profile.id, !premiumMarked, key)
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

  return (
    <AnketaLocationCard city={profile.city || t('form_city_placeholder')} layout={layout}>
      <AnketaLinkedData>
        <dl className={`grid gap-2 ${hasNumber ? 'sm:grid-cols-2' : ''}`}>
          <div className="min-w-0 rounded-xl border border-border bg-card px-3 py-2">
            <dt className="text-xs text-text-muted">{t('form_name')}</dt>
            <dd className="break-words text-sm font-medium text-text">{profile.name}</dd>
          </div>
          {hasNumber && <div className="min-w-0 rounded-xl border border-border bg-card px-3 py-2">
            <dt className="text-xs text-text-muted">№</dt>
            <dd className="text-sm font-medium text-text">{profile.preset_number}</dd>
          </div>}
        </dl>
      </AnketaLinkedData>

      <section className={`min-w-0 rounded-2xl border border-accent/15 bg-accent/[0.035] p-2.5 ${layout === 'grid' ? 'lg:mt-auto' : ''}`}>
        <p className="px-2 pt-1 text-xs font-medium text-text-muted" aria-live="polite">
          {premiumMarked ? t('soft_premium_marked') : profile.premium ? 'Premium' : t('soft_profile_standard')}
        </p>
        {premiumReady && (askingKey ? (
          <form className="grid gap-2 p-2" onSubmit={event => {
            event.preventDefault()
            if (!saving && entryKey.trim()) void savePremium(entryKey.trim())
          }}>
            <label className="text-sm text-text-muted">
              {t('soft_premium_editor_key')}
              <input type="password" autoComplete="off" autoFocus required value={entryKey} onChange={event => setEntryKey(event.target.value)}
                className="mt-1 block w-full rounded-xl border border-border bg-card px-3 py-2 text-text" />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={saving || !entryKey.trim()} className="workspace-button">{t('save')}</button>
              <button type="button" disabled={saving} onClick={() => { setAskingKey(false); setEntryKey(''); setFailure(null) }} className="workspace-button">{t('cancel')}</button>
            </div>
          </form>
        ) : (
          <button type="button" disabled={saving} onClick={() => {
            if (premiumEditorKey) void savePremium(premiumEditorKey)
            else setAskingKey(true)
          }} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-medium text-accent-light enabled:hover:bg-accent/[0.06] disabled:opacity-50">
            <Gift size={14} aria-hidden="true" />
            {t(premiumMarked ? 'soft_premium_remove' : 'soft_premium_add')}
          </button>
        ))}
        {failure && premiumReady && <p className="px-2 pb-1 text-xs text-text-muted" role="status">
          {t(failure === 'key' ? 'soft_premium_invalid_key' : 'soft_premium_unavailable')}
        </p>}
      </section>
    </AnketaLocationCard>
  )
}
