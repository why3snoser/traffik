import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, User } from 'lucide-react'
import { AnketaListCard } from '@/components/AnketaListCard'
import { useLiveSoftProfiles } from '@/lib/liveSoftProfiles'
import { useStore } from '@/store'
import { useT } from '@/i18n'

function LiveSoftProfilesList({ workerId }: { workerId: string }) {
  const t = useT()
  const navigate = useNavigate()
  const worker = useStore(state => state.workers.find(item => item.id === workerId))
  const { profiles, status, marked } = useLiveSoftProfiles(workerId)
  const workerPath = `/workers/${encodeURIComponent(workerId)}`
  const message = status === 'loading' ? t('soft_profiles_loading')
    : status === 'unlinked' ? t('soft_profiles_unlinked')
    : status === 'unavailable' ? t('soft_profiles_unavailable')
    : t('no_profiles')

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-28 pt-6 md:px-8 md:pb-8">
      <header className="mb-5">
        <Link to={workerPath} aria-label={worker?.name || t('nav_workers')}
          className="mb-5 flex size-9 items-center justify-center rounded-xl border border-border bg-card text-text-muted hover:border-accent/40 hover:text-text">
          <ArrowLeft size={18} aria-hidden="true" />
        </Link>
        <h1 className="design-heading text-2xl font-bold text-text">Live from soft</h1>
        {worker && <p className="mt-1 break-words text-sm text-text-muted">{worker.name}</p>}
      </header>

      {profiles.length > 0 ? (
        <div className="stagger flex flex-col gap-2">
          {profiles.map(profile => (
            <AnketaListCard key={profile.id} name={profile.name} cityCount={profile.city ? 1 : 0}
              caption={profile.city} premium={profile.premium || marked.has(profile.id)}
              onOpen={() => navigate(`${workerPath}/live/${encodeURIComponent(profile.id)}`)} />
          ))}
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
