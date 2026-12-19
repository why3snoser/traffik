import { Avatar, AvatarField } from '@/components/Avatar'
import { playSound } from '@/lib/uiSounds'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Plus, TrendingUp, User, Trash2, Edit3 } from 'lucide-react'
import { useStore } from '@/store'
import { rubToUsd, usdToUah, fmtUsd, fmtUah } from '@/types'
import { useMemo, useState } from 'react'
import { INTL_LOCALE, useLang, useProfitLabels, useT } from '@/i18n'
import WorkerTimer from '@/components/WorkerTimer'
import { WorkerProfitCard } from '@/components/WorkerProfitCard'
import { WorkerRankBadge } from '@/components/WorkerRankBadge'
import { BottomSheet } from '@/components/BottomSheet'
import { LiveSoftProfiles } from '@/components/LiveSoftProfiles'
import { AnketaListCard } from '@/components/AnketaListCard'
import { startOf } from '@/lib/dates'

export default function WorkerDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const t = useT()
  const locale = INTL_LOCALE[useLang()]
  const profitLabels = useProfitLabels()
  const { workers, anketas, profits, deleteWorker, updateWorker, setAvatar, profile } = useStore()
  const finishingSession = useStore(s => id ? s.workerTimers[id]?.running : false)
  const [tab, setTab] = useState<'anketas' | 'profits'>('anketas')
  const [editOpen, setEditOpen] = useState(false)
  const [editName, setEditName] = useState('')
  const [editAvatar, setEditAvatar] = useState('')
  const [avatarBusy, setAvatarBusy] = useState(false)
  const [avatarFailed, setAvatarFailed] = useState(false)
  const { rubToUsd: r2u, usdToUah: u2ua } = profile.settings

  const worker = workers.find(w => w.id === id)
  const myAnketas = anketas.filter(a => a.workerId === id)
  const myProfits = profits.filter(p => p.workerId === id)

  const stats = useMemo(() => {
    const weekStart = startOf('week').getTime()
    const monthStart = startOf('month').getTime()
    return {
      week: myProfits.filter(p => new Date(p.createdAt).getTime() >= weekStart).reduce((s, p) => s + p.myShare, 0),
      month: myProfits.filter(p => new Date(p.createdAt).getTime() >= monthStart).reduce((s, p) => s + p.myShare, 0),
      total: worker?.totalProfit ?? 0,
    }
  }, [myProfits, worker])

  const grouped = useMemo(() => {
    const map = new Map<string, typeof myProfits>()
    myProfits.forEach(p => {
      const date = new Date(p.createdAt).toLocaleDateString(locale, { day: 'numeric', month: 'long' })
      if (!map.has(date)) map.set(date, [])
      map.get(date)!.push(p)
    })
    return Array.from(map.entries())
  }, [myProfits, locale])

  if (!worker) return <div className="p-8 text-text-muted">{t('not_found')}</div>

  const handleDelete = () => {
    if (confirm(t('worker_delete_confirm')(worker.name))) {
      deleteWorker(worker.id)
      navigate('/')
    }
  }

  return (
    <div className="pb-28 md:pb-8 w-full lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-x-6 lg:content-start lg:grid-rows-[auto_1fr]">
      <div className="lg:row-span-2 mb-5 content-sequence">
        <div className="flex items-center gap-3 mb-5">
          <button aria-label={t('go_back')} onClick={() => navigate(-1)} className="w-9 h-9 rounded-xl bg-card border border-border flex items-center justify-center text-text-muted hover:text-text hover:border-accent/40">
            <ArrowLeft size={18} />
          </button>
          <div className="flex-1" />
          <button
            aria-label={t('form_edit_profile')}
            onClick={() => {
              setEditName(worker.name)
              setAvatarFailed(false)
              setEditAvatar(profile.workerAvatars?.[worker.id] ?? '')
              setEditOpen(true)
            }}
            className="w-9 h-9 rounded-xl bg-card border border-border flex items-center justify-center text-text-muted hover:text-text hover:border-accent/40">
            <Edit3 size={16} />
          </button>
          <button aria-label={t('photo_delete')} onClick={handleDelete} className="w-9 h-9 rounded-xl bg-danger/10 border border-danger/20 flex items-center justify-center text-danger">
            <Trash2 size={16} />
          </button>
        </div>

        {/* `min-w-0` is load-bearing: a flex item defaults to `min-width: auto`,
            which floors it at the name's min-content width, so a long unbroken
            name (a pasted @handle) pushed past the viewport edge and was silently
            clipped by `#root { overflow-x: clip }`. This is the worker's own page,
            so the name wraps rather than truncating — there is vertical room. */}
        <div className="flex items-center gap-4 mb-5">
          <Avatar editable avatarKey={worker.id} className="size-16 rounded-2xl" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="design-heading min-w-0 break-words text-2xl font-bold text-text tracking-tight">{worker.name}</h1>
              <WorkerRankBadge totalUah={usdToUah(rubToUsd(worker.totalProfit, r2u), u2ua)} size={20} />
            </div>
            <p className="text-text-muted text-sm">{t('worker_anketas')(myAnketas.length)}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-5">
          {[
            { label: t('stat_week'), rub: stats.week },
            { label: t('stat_month'), rub: stats.month },
            { label: t('stat_total'), rub: stats.total },
          ].map(({ label, rub }) => (
            <div key={label} className="glass-light rounded-xl p-2 sm:p-3">
              <p className="text-text-muted text-xs mb-1">{label}</p>
              <p className="text-sm font-bold text-text tabular-nums">{fmtUsd(rubToUsd(rub, r2u))}</p>
              <p className="text-xs text-text-muted tabular-nums break-words">{fmtUah(usdToUah(rubToUsd(rub, r2u), u2ua))}</p>
            </div>
          ))}
        </div>

        {/* Let pre-existing sessions finish without starting any new ones. */}
        {finishingSession && <WorkerTimer workerId={worker.id} />}

        <button onClick={() => navigate(`/workers/${id}/profit/new`)}
          className="w-full btn-gradient rounded-2xl py-3.5 font-semibold flex items-center justify-center gap-2 mb-1 active:scale-[0.98] transition-transform">
          <TrendingUp size={18} />
          {t('add_profit_btn')}
        </button>
      </div>

      <div className="flex gap-1 mb-4 lg:self-start p-1 rounded-2xl bg-text/5 border border-border/70">
        {(['anketas', 'profits'] as const).map(tab_key => (
          <button key={tab_key} aria-pressed={tab === tab_key} onClick={() => { if (tab !== tab_key) playSound('toggle'); setTab(tab_key) }}
            className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-colors ${tab === tab_key ? 'btn-gradient' : 'text-text-muted hover:text-text'}`}>
            {tab_key === 'anketas' ? t('tab_profiles')(myAnketas.length) : t('tab_profits')(myProfits.length)}
          </button>
        ))}
      </div>

      <div key={tab} className="min-w-0 lg:self-start content-sequence">
        {tab === 'anketas' && (
          <>
            <LiveSoftProfiles key={worker.id} workerId={worker.id} />
            <button onClick={() => navigate(`/workers/${id}/anketas/new`)}
              className="w-full flex items-center justify-center gap-2 border border-dashed border-border rounded-2xl py-3 text-text-muted text-sm hover:border-accent hover:text-accent transition-colors mb-3">
              <Plus size={16} />
              {t('new_profile')}
            </button>
            {myAnketas.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 gap-3">
                <User size={32} className="text-text-muted" />
                <p className="text-text-muted text-sm">{t('no_profiles')}</p>
              </div>
            ) : (
              <div className="flex flex-col gap-2 stagger">
                {myAnketas.map(anketa => (
                  <AnketaListCard key={anketa.id} id={anketa.id} name={anketa.name} age={anketa.age}
                    cityCount={anketa.cities.length} caption={anketa.telegram}
                    onOpen={() => navigate(`/anketas/${anketa.id}`)} />
                ))}
              </div>
            )}
          </>
        )}

        {tab === 'profits' && (
          grouped.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <TrendingUp size={32} className="text-text-muted" />
              <p className="text-text-muted text-sm">{t('no_profits')}</p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {grouped.map(([date, entries]) => (
                <div key={date}>
                  <div className="flex items-center gap-2 mb-2 px-1">
                    <span className="text-xs text-text-muted font-medium">{date}</span>
                    <div className="flex-1 h-px bg-border" />
                    <span className="text-xs text-success font-medium tabular-nums">
                      +{fmtUsd(rubToUsd(entries.reduce((s, e) => s + e.myShare, 0), r2u))}
                    </span>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    {entries.map(entry => (
                      <WorkerProfitCard
                        key={entry.id}
                        worker={worker}
                        entry={entry}
                        label={profitLabels[entry.type]}
                        r2u={r2u}
                        u2ua={u2ua}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </div>

      {/* Edit worker sheet. The pencil used to navigate to /workers/:id/edit,
          which App.tsx mapped to the workers *list* — so it silently threw the
          user back to the grid. That route is gone; this edits in place. */}
      <BottomSheet
        open={editOpen}
        onClose={() => { if (!avatarBusy) setEditOpen(false) }}
        title={t('form_edit_profile')}
        maxWidth="md"
        centerOnDesktop
        footer={
          <button
            onClick={async () => {
              if (!editName.trim() || avatarBusy) return
              setAvatarBusy(true)
              try {
                if (editAvatar.trim() !== (worker.avatarUrl ?? '') && !await setAvatar(worker.id, editAvatar.trim())) {
                  setAvatarFailed(true)
                  return
                }
                if (worker.name !== editName.trim()) await updateWorker(worker.id, { name: editName.trim() })
                setEditOpen(false)
              } catch {
                setAvatarFailed(true)
              } finally {
                setAvatarBusy(false)
              }
            }}
            disabled={!editName.trim() || avatarBusy}
            className="w-full btn-gradient rounded-2xl py-3.5 font-semibold disabled:opacity-40 shadow-glow">
            {t('save')}
          </button>
        }
      >
        <input type="text" value={editName} onChange={e => setEditName(e.target.value)}
          placeholder={t('workers_name_placeholder')}
          className="w-full glass-light rounded-2xl px-4 py-3 text-text placeholder:text-text-muted focus:outline-none focus:border-accent/50 transition-colors mb-3" />
        <fieldset disabled={avatarBusy}>
          <AvatarField value={editAvatar} onChange={setEditAvatar} onBusy={setAvatarBusy} />
          {avatarFailed && <p className="mt-2 text-sm text-danger" role="alert">{t('avatar_save_error')}</p>}
        </fieldset>
      </BottomSheet>
    </div>
  )
}
