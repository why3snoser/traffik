import { useEffect, useRef, useState } from 'react'
import { AtSign, Key, Phone } from 'lucide-react'
import { AnketaAddSubscription, AnketaLinkedData, AnketaLocationCard, AnketaSubscriptionHeader, AnketaSubscriptionPanel, LocationCopyRow, type CopyStatus, type LocationLayout } from '@/components/AnketaLocations'
import { BottomSheet } from '@/components/BottomSheet'
import { SubscriptionAccountRow } from '@/components/SubscriptionAccountRow'
import type { SoftProfile, useLiveSoftProfiles } from '@/lib/liveSoftProfiles'
import { useStore } from '@/store'
import { useT } from '@/i18n'

export function LiveSoftLocationCard({ profile, layout, premiumReady, premiumMarked, subscriptionLinked, privateCards, subscription }: {
  profile: SoftProfile
  layout: LocationLayout
  premiumReady: boolean
  premiumMarked: boolean
  subscriptionLinked: boolean
  privateCards: ReturnType<typeof useLiveSoftProfiles>['privateCards']
  subscription: ReturnType<typeof useLiveSoftProfiles>['subscription']
}) {
  const t = useT()
  const appleIds = useStore(state => state.profile.appleIds)
  const anketas = useStore(state => state.anketas)
  const [editor, setEditor] = useState<'credentials' | 'subscription' | null>(null)
  const [entryKey, setEntryKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<'key' | 'save' | 'occupied' | null>(null)
  const [copyFeedback, setCopyFeedback] = useState<{ key: string; status: CopyStatus } | null>(null)
  const copyTimer = useRef<number>()
  const copyRequest = useRef(0)

  useEffect(() => () => {
    copyRequest.current++
    window.clearTimeout(copyTimer.current)
  }, [])

  async function copy(value: string, key: string) {
    const request = ++copyRequest.current
    let status: CopyStatus = 'copied'
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      status = 'failed'
    }
    if (request !== copyRequest.current) return
    window.clearTimeout(copyTimer.current)
    setCopyFeedback({ key, status })
    copyTimer.current = window.setTimeout(() => setCopyFeedback(null), 1600)
  }

  function closeEditor() {
    setEditor(null)
    setEntryKey('')
    setFailure(null)
  }

  async function unlock() {
    setBusy(true)
    setFailure(null)
    try {
      const error = await subscription.unlock(entryKey.trim())
      if (error) setFailure(error.code === '42501' ? 'key' : 'save')
      else if (editor === 'credentials') closeEditor()
      else setEntryKey('')
    } catch {
      setFailure('save')
    } finally {
      setBusy(false)
    }
  }

  async function save(action: 'attach' | 'mark' | 'remove', email = '') {
    setBusy(true)
    setFailure(null)
    try {
      const error = action === 'attach'
        ? await subscription.setSubscription(profile.id, email)
        : await subscription.setPremium(profile.id, action === 'mark')
      if (error) setFailure(error.code === '42501' ? 'key' : error.code === '23505' ? 'occupied' : 'save')
      else closeEditor()
    } catch {
      setFailure('save')
    } finally {
      setBusy(false)
    }
  }

  const card = privateCards?.cards[profile.id]
  const occupied = new Set(editor === 'subscription' ? privateCards?.occupied_emails ?? [] : [])
  if (editor === 'subscription' && privateCards) {
    for (const anketa of anketas) {
      for (const city of anketa.cities) {
        if (city.appleId?.email) occupied.add(city.appleId.email.trim().toLowerCase())
      }
    }
  }

  const title = subscriptionLinked ? t('subscription_attached') : premiumMarked ? t('soft_premium_marked') : profile.premium ? 'Premium' : null

  return (
    <AnketaLocationCard city={profile.city || t('form_city_placeholder')} layout={layout}>
      <AnketaLinkedData>
        <div className="mb-2 flex items-center justify-between gap-2 px-0.5 text-sm font-medium text-text">
          <span className="min-w-0 break-words">{profile.name}</span>
          {Number.isInteger(profile.preset_number) && <span className="shrink-0 text-xs text-text-muted">№ {profile.preset_number}</span>}
        </div>
        {privateCards ? (
          <div className="grid gap-2">
            {card?.login && <LocationCopyRow label={t('locations_login')} value={card.login} icon={Phone}
              status={copyFeedback?.key === 'login' ? copyFeedback.status : undefined} onCopy={value => copy(value, 'login')} />}
            {card?.password && <LocationCopyRow label={t('apple_password')} value={card.password} icon={Key}
              status={copyFeedback?.key === 'password' ? copyFeedback.status : undefined} onCopy={value => copy(value, 'password')} />}
            {!card?.login && !card?.password && <p className="px-0.5 text-xs text-text-muted">{t('soft_credentials_missing')}</p>}
          </div>
        ) : (
          <button type="button" className="workspace-button" onClick={() => setEditor('credentials')}>
            {t('soft_credentials_open')}
          </button>
        )}
      </AnketaLinkedData>

      <AnketaSubscriptionPanel layout={layout}>
        {title && <AnketaSubscriptionHeader title={title} onOpen={premiumReady && subscriptionLinked ? () => setEditor('subscription') : undefined} />}
        {card?.email && <LocationCopyRow label="Email" value={card.email} icon={AtSign} compact
          status={copyFeedback?.key === 'subscription' ? copyFeedback.status : undefined} onCopy={value => copy(value, 'subscription')} />}
        {premiumReady && !subscriptionLinked && <AnketaAddSubscription layout={layout} onClick={() => setEditor('subscription')} />}
      </AnketaSubscriptionPanel>

      {editor && <BottomSheet open onClose={() => { if (!busy) closeEditor() }}
        title={editor === 'credentials' ? t('soft_credentials_open') : t('subscription_accounts')}>
        {!privateCards ? (
          <form className="grid gap-2" onSubmit={event => {
            event.preventDefault()
            if (!busy && entryKey.trim()) void unlock()
          }}>
            <label className="text-sm text-text-muted">
              {t('soft_premium_editor_key')}
              <input type="password" autoComplete="off" autoFocus required value={entryKey} onChange={event => setEntryKey(event.target.value)}
                className="mt-1 block w-full rounded-xl border border-border bg-card px-3 py-2 text-text" />
            </label>
            <button type="submit" disabled={busy || !entryKey.trim()} className="workspace-button">{t('soft_premium_unlock')}</button>
          </form>
        ) : editor === 'subscription' && (
          <div className="grid gap-2">
            {!appleIds?.length && <p className="text-sm text-text-muted">{t('apple_empty')}</p>}
            {appleIds?.map(appleId => {
              const email = appleId.email.trim().toLowerCase()
              const inUse = occupied.has(email)
              return <SubscriptionAccountRow key={appleId.email} appleId={appleId} occupied={inUse}
                canConnect={!busy && !inUse} copied={copyFeedback?.status === 'copied' ? copyFeedback.key : null}
                copy={copy} onConnect={account => void save('attach', account.email)} />
            })}
            <button type="button" disabled={busy} onClick={() => void save(premiumMarked ? 'remove' : 'mark')} className="workspace-button">
              {t(premiumMarked ? 'subscription_remove' : 'soft_premium_add')}
            </button>
          </div>
        )}
        {failure && <p className="mt-2 text-xs text-text-muted" role="status">
          {t(failure === 'key' ? 'soft_premium_invalid_key' : failure === 'occupied' ? 'apple_busy' : 'soft_premium_unavailable')}
        </p>}
      </BottomSheet>}
    </AnketaLocationCard>
  )
}
