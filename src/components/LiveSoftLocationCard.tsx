import { useEffect, useRef, useState } from 'react'
import { AtSign, Key, Loader2, Phone, Unlink } from 'lucide-react'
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
  const removeAllAppleIdsFromCities = useStore(state => state.removeAllAppleIdsFromCities)
  const [subscriptionOpen, setSubscriptionOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [unlinking, setUnlinking] = useState(false)
  const [unlinkError, setUnlinkError] = useState('')
  const [unlinkDone, setUnlinkDone] = useState(false)
  const [failure, setFailure] = useState<'denied' | 'save' | 'occupied' | null>(null)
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
    setSubscriptionOpen(false)
    setFailure(null)
    setUnlinkError('')
    setUnlinkDone(false)
  }

  async function unlinkAll() {
    if (busy || unlinking || !window.confirm(t('subscription_unlink_all_confirm'))) return
    setUnlinking(true)
    setUnlinkError('')
    setUnlinkDone(false)
    try {
      // IN USE combines synced soft subscriptions and ordinary Traffik anketa cities.
      // Clearing only one source leaves the other visibly occupied.
      await removeAllAppleIdsFromCities()
      const error = await subscription.unlinkAllSubscriptions()
      if (error) setUnlinkError(`${error.code || 'RPC'}: ${error.message}`)
      else setUnlinkDone(true)
    } catch (error) {
      setUnlinkError(error instanceof Error ? error.message : 'Network error')
    } finally {
      setUnlinking(false)
    }
  }

  async function save(action: 'attach' | 'mark' | 'remove', email = '') {
    setBusy(true)
    setFailure(null)
    try {
      const error = action === 'attach'
        ? await subscription.setSubscription(profile.id, email)
        : await subscription.setPremium(profile.id, action === 'mark')
      if (error) setFailure(error.code === '42501' ? 'denied' : error.code === '23505' ? 'occupied' : 'save')
      else closeEditor()
    } catch {
      setFailure('save')
    } finally {
      setBusy(false)
    }
  }

  const card = privateCards?.cards[profile.id]
  const occupied = new Set(subscriptionOpen ? privateCards?.occupied_emails ?? [] : [])
  if (subscriptionOpen && privateCards) {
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
        ) : <p className="px-0.5 text-xs text-text-muted">{t('soft_premium_unavailable')}</p>}
      </AnketaLinkedData>

      <AnketaSubscriptionPanel layout={layout}>
        {title && <AnketaSubscriptionHeader title={title} onOpen={premiumReady && subscriptionLinked && privateCards ? () => setSubscriptionOpen(true) : undefined} />}
        {card?.email && <LocationCopyRow label="Email" value={card.email} icon={AtSign} compact
          status={copyFeedback?.key === 'subscription' ? copyFeedback.status : undefined} onCopy={value => copy(value, 'subscription')} />}
        {!subscriptionLinked && <AnketaAddSubscription layout={layout} onClick={() => setSubscriptionOpen(true)} disabled={!privateCards || !premiumReady} />}
      </AnketaSubscriptionPanel>

      {subscriptionOpen && <BottomSheet open onClose={() => { if (!busy && !unlinking) closeEditor() }} title={t('subscription_accounts')}>
        {privateCards ? (
          <div className="grid gap-2">
            <button type="button" onClick={() => void unlinkAll()} disabled={busy || unlinking}
              className="flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs font-semibold text-danger transition-colors hover:bg-danger/20 disabled:opacity-50">
              {unlinking ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <Unlink size={13} aria-hidden="true" />}
              {t(unlinking ? 'subscription_unlinking_all' : 'subscription_unlink_all')}
            </button>
            {unlinkError && <p role="alert" className="break-words text-xs text-danger">{t('subscription_unlink_all_failed')} ({unlinkError})</p>}
            {unlinkDone && <p role="status" className="text-xs text-success">Почты отвязаны от анкет Traffik и софта.</p>}
            {!appleIds?.length && <p className="text-sm text-text-muted">{t('apple_empty')}</p>}
            {appleIds?.map(appleId => {
              const email = appleId.email.trim().toLowerCase()
              const inUse = occupied.has(email)
              return <SubscriptionAccountRow key={appleId.email} appleId={appleId} occupied={inUse}
                canConnect={!busy && !unlinking && !inUse} copied={copyFeedback?.status === 'copied' ? copyFeedback.key : null}
                copy={copy} onConnect={account => void save('attach', account.email)} />
            })}
            <button type="button" disabled={busy || unlinking} onClick={() => void save(premiumMarked ? 'remove' : 'mark')} className="workspace-button">
              {t(premiumMarked ? 'subscription_remove' : 'soft_premium_add')}
            </button>
          </div>
        ) : <p className="text-sm text-text-muted">{t('soft_premium_unavailable')}</p>}
        {failure && <p className="mt-2 text-xs text-text-muted" role="status">
          {t(failure === 'denied' ? 'soft_access_denied' : failure === 'occupied' ? 'apple_busy' : 'soft_premium_unavailable')}
        </p>}
      </BottomSheet>}
    </AnketaLocationCard>
  )
}
