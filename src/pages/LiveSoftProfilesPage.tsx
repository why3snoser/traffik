import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, User } from 'lucide-react'
import { ANKETA_DETAIL_COLUMN, AnketaLocations, type LocationLayout } from '@/components/AnketaLocations'
import { LiveSoftLocationCard } from '@/components/LiveSoftLocationCard'
import { LiveSoftAccess } from '@/components/LiveSoftAccess'
import { useLiveSoftProfiles } from '@/lib/liveSoftProfiles'
import { useStore } from '@/store'
import { useT } from '@/i18n'

function LiveSoftProfilesList({ workerId }: { workerId: string }) {
  const t = useT()
  const worker = useStore(state => state.workers.find(item => item.id === workerId))
  const { profiles, status, premiumReady, premiumIssue, marked, subscriptions, privateCards, access, subscription } = useLiveSoftProfiles(workerId, true)
  const [layout, setLayout] = useState<LocationLayout>('list')
  const workerPath = `/workers/${encodeURIComponent(workerId)}`
  const message = status === 'loading' ? t('soft_profiles_loading')
    : status === 'unlinked' ? t('soft_profiles_unlinked')
    : status === 'unavailable' ? t('soft_profiles_unavailable')
    : t('no_profiles')

  return (
    <div className="w-full pb-28 md:px-8 md:pb-8">
      <header className={`mx-auto mb-5 px-4 pt-6 md:px-0 ${ANKETA_DETAIL_COLUMN}`}>
        <Link to={workerPath} aria-label={worker?.name || t('nav_workers')}
          className="mb-5 flex size-9 items-center justify-center rounded-xl border border-border bg-card text-text-muted hover:border-accent/40 hover:text-text">
          <ArrowLeft size={18} aria-hidden="true" />
        </Link>
        <h1 className="design-heading text-2xl font-bold text-text">Live from soft</h1>
        {worker && <p className="mt-1 break-words text-sm text-text-muted">{worker.name}</p>}
        {profiles.length > 0 && <div className="mt-4"><LiveSoftAccess access={access} /></div>}
      </header>

      {profiles.length > 0 ? (
        <div className="flex flex-col items-center gap-4 px-4 md:px-0">
          {premiumIssue && premiumIssue !== 'loading' && <p className={`${ANKETA_DETAIL_COLUMN} text-sm text-text-muted`} role="status">
            {t(premiumIssue === 'setup' ? 'soft_premium_setup' : 'soft_premium_unavailable')}
          </p>}
          <AnketaLocations layout={layout} onLayoutChange={setLayout}>
            {profiles.map(profile => (
              <LiveSoftLocationCard key={profile.id} profile={profile} layout={layout}
                premiumReady={premiumReady} premiumMarked={marked.has(profile.id)}
                subscriptionLinked={subscriptions.has(profile.id)} privateCards={privateCards} subscription={subscription} />
            ))}
          </AnketaLocations>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-3 py-12 text-text-muted" role="status">
          <User size={32} aria-hidden="true" />
          <p className="text-sm">{message}</p>
        </div>
      )}
    </div>
  )
}

export default function LiveSoftProfilesPage() {
  const { workerId = '' } = useParams()
  return <LiveSoftProfilesList key={workerId} workerId={workerId} />
}
