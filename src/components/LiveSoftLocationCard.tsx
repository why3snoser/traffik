import { useState } from 'react'
import { AtSign, UserRound } from 'lucide-react'
import { AnketaAddSubscription, AnketaLinkedData, AnketaLocationCard, AnketaSubscriptionHeader, AnketaSubscriptionPanel, type LocationLayout } from '@/components/AnketaLocations'
import type { SoftProfile, useLiveSoftProfiles } from '@/lib/liveSoftProfiles'
import { useT } from '@/i18n'

let premiumEditorKey = ''

export function LiveSoftLocationCard({ profile, layout, premiumReady, premiumMarked, subscriptionLinked, subscription }: {
  profile: SoftProfile
  layout: LocationLayout
  premiumReady: boolean
  premiumMarked: boolean
  subscriptionLinked: boolean
  subscription: ReturnType<typeof useLiveSoftProfiles>['subscription']
}) {
  const t = useT()
  const [editorOpen, setEditorOpen] = useState(false)
  const [authorized, setAuthorized] = useState(false)
  const [entryKey, setEntryKey] = useState('')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<'key' | 'save' | null>(null)

  function handleError(code?: string) {
    if (code === '42501') {
      premiumEditorKey = ''
      setAuthorized(false)
      setEntryKey('')
      setEmail('')
      setFailure('key')
    } else setFailure('save')
  }

  function closeEditor() {
    setEditorOpen(false)
    setAuthorized(false)
    setEntryKey('')
    setEmail('')
    setFailure(null)
  }

  async function openAccounts(key: string) {
    setBusy(true)
    setFailure(null)
    try {
      const { data, error } = await subscription.getSubscription(profile.id, key)
      if (error) handleError(error.code)
      else {
        premiumEditorKey = key
        setAuthorized(true)
        setEmail(typeof data === 'string' ? data : '')
        setEntryKey('')
      }
    } catch {
      handleError()
    } finally {
      setBusy(false)
    }
  }

  async function save(action: 'attach' | 'mark' | 'remove') {
    setBusy(true)
    setFailure(null)
    try {
      const error = action === 'attach'
        ? await subscription.setSubscription(profile.id, premiumEditorKey, email.trim())
        : await subscription.setPremium(profile.id, action === 'mark', premiumEditorKey)
      if (error) handleError(error.code)
      else closeEditor()
    } catch {
      handleError()
    } finally {
      setBusy(false)
    }
  }

  function openEditor() {
    setEditorOpen(true)
    if (premiumEditorKey) void openAccounts(premiumEditorKey)
  }

  const title = subscriptionLinked ? t('subscription_attached') : premiumMarked ? t('soft_premium_marked') : profile.premium ? 'Premium' : null

  return (
    <AnketaLocationCard city={profile.city || t('form_city_placeholder')} layout={layout}>
      <AnketaLinkedData>
        <div className="flex min-h-14 items-center gap-2 rounded-xl border border-border bg-bg/60 px-2.5 py-2 sm:gap-3 sm:px-3">
          <UserRound size={15} className="shrink-0 text-text-muted" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-medium text-text-muted">{t('form_name')}</span>
            <span className="block break-words font-mono text-base text-text sm:text-sm">{profile.name}</span>
            {profile.vk_linked === true && <span className="block text-[11px] font-medium text-accent-light">{t('soft_vk_linked')}</span>}
          </div>
          {Number.isInteger(profile.preset_number) && <span className="shrink-0 text-xs text-text-muted">№ {profile.preset_number}</span>}
        </div>
      </AnketaLinkedData>

      <AnketaSubscriptionPanel layout={layout}>
        {title && <AnketaSubscriptionHeader title={title} onOpen={premiumReady && premiumMarked && !editorOpen ? openEditor : undefined} />}
        {premiumReady && !premiumMarked && !editorOpen && <AnketaAddSubscription layout={layout} onClick={openEditor} />}
        {!premiumReady && !title && <p className="px-2 py-1 text-xs font-medium text-text-muted">{t('soft_profile_standard')}</p>}

        {editorOpen && premiumReady && (
          <>
            {authorized ? (
              <form className="grid gap-2 p-2" onSubmit={event => {
                event.preventDefault()
                if (!busy && email.trim()) void save('attach')
              }}>
                <label className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-xl border border-border bg-bg/60 px-2.5 py-2 sm:gap-3 sm:px-3">
                  <AtSign size={15} className="text-text-muted" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block text-[11px] font-medium text-text-muted">Email</span>
                    <input type="email" maxLength={254} required value={email} onChange={event => setEmail(event.target.value)}
                      className="block w-full bg-transparent font-mono text-sm text-text" />
                  </span>
                </label>
                <div className="flex flex-wrap gap-2">
                  <button type="submit" disabled={busy || !email.trim()} className="workspace-button">{t('save')}</button>
                  <button type="button" disabled={busy} onClick={() => void save(premiumMarked ? 'remove' : 'mark')}
                    className="workspace-button">{t(premiumMarked ? 'subscription_remove' : 'soft_premium_add')}</button>
                  <button type="button" disabled={busy} onClick={closeEditor} className="workspace-button">{t('cancel')}</button>
                </div>
              </form>
            ) : (
              <form className="grid gap-2 p-2" onSubmit={event => {
                event.preventDefault()
                if (!busy && entryKey.trim()) void openAccounts(entryKey.trim())
              }}>
                <label className="text-sm text-text-muted">
                  {t('soft_premium_editor_key')}
                  <input type="password" autoComplete="off" autoFocus required value={entryKey} onChange={event => setEntryKey(event.target.value)}
                    className="mt-1 block w-full rounded-xl border border-border bg-card px-3 py-2 text-text" />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button type="submit" disabled={busy || !entryKey.trim()} className="workspace-button">{t('soft_premium_unlock')}</button>
                  <button type="button" disabled={busy} onClick={closeEditor} className="workspace-button">{t('cancel')}</button>
                </div>
              </form>
            )}
            {failure && <p className="px-2 pb-1 text-xs text-text-muted" role="status">
              {t(failure === 'key' ? 'soft_premium_invalid_key' : 'soft_premium_unavailable')}
            </p>}
          </>
        )}
      </AnketaSubscriptionPanel>
    </AnketaLocationCard>
  )
}
