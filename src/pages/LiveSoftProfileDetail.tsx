import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { ANKETA_DETAIL_COLUMN, AnketaLocations, type LocationLayout } from '@/components/AnketaLocations'
import { LiveSoftLocationCard } from '@/components/LiveSoftLocationCard'
import { LiveSoftAccess } from '@/components/LiveSoftAccess'
import { useLiveSoftProfiles } from '@/lib/liveSoftProfiles'
import { useT } from '@/i18n'

function LiveSoftProfile({ workerId, profileId }: { workerId: string; profileId: string }) {
  const t = useT()
  const { profiles, status, premiumReady, premiumIssue, marked, subscriptions, privateCards, access, subscription } = useLiveSoftProfiles(workerId, true)
  const [layout, setLayout] = useState<LocationLayout>('list')
  const profile = profiles.find(candidate => candidate.id === profileId)

  return (
    <div className="w-full pb-28 md:px-8 md:pb-8">
      <div className={`mx-auto mb-5 px-4 pt-6 md:px-0 ${ANKETA_DETAIL_COLUMN}`}>
        <Link to={`/workers/${encodeURIComponent(workerId)}/live`} aria-label="Live from soft"
          className="mb-5 flex size-9 items-center justify-center rounded-xl border border-border bg-card text-text-muted hover:text-text">
          <ArrowLeft size={18} aria-hidden="true" />
        </Link>
        {profile ? (
          <div className="mb-1 flex items-center gap-4">
            <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl border border-accent/20 bg-accent-glow" aria-hidden="true">
              <span className="gradient-text text-2xl font-bold">{Array.from(profile.name.trim())[0]?.toLocaleUpperCase()}</span>
            </div>
            <h2 className="design-heading min-w-0 break-words text-xl font-bold text-text">{profile.name}</h2>
          </div>
        ) : (
          <p className="text-sm text-text-muted" role="status">{status === 'loading' ? t('soft_profiles_loading') : status === 'unavailable' ? t('soft_profiles_unavailable') : t('not_found')}</p>
        )}
        {profile && <div className="mt-4"><LiveSoftAccess access={access} /></div>}
      </div>

      {profile && (
        <div className="flex flex-col items-center gap-4 px-4 md:px-0">
          {premiumIssue && premiumIssue !== 'loading' && <p className={`${ANKETA_DETAIL_COLUMN} text-sm text-text-muted`} role="status">
            {t(premiumIssue === 'setup' ? 'soft_premium_setup' : 'soft_premium_unavailable')}
          </p>}
          <AnketaLocations layout={layout} onLayoutChange={setLayout}>
            <LiveSoftLocationCard profile={profile} layout={layout}
              premiumReady={premiumReady} premiumMarked={marked.has(profile.id)}
              subscriptionLinked={subscriptions.has(profile.id)} privateCards={privateCards} subscription={subscription} />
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
