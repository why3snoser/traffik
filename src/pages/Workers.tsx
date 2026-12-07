import { useMemo, useRef, useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronDown, Pencil, Search, Users } from 'lucide-react'
import { useStore } from '@/store'
import { BottomSheet } from '@/components/BottomSheet'
import { WorkerRankBadge } from '@/components/WorkerRankBadge'
import { WorkersOverview } from '@/components/WorkersOverview'
import { rubToUsd, usdToUah, fmtUsd, fmtUah } from '@/types'
import { INTL_LOCALE, useLang, useT } from '@/i18n'
import { DEFAULT_WORKER_EMOJI } from '@/lib/emoji'

type SortOrder = 'income' | 'name' | 'recent'

export default function Workers() {
  const workers = useStore(s => s.workers)
  const profits = useStore(s => s.profits)
  const addWorker = useStore(s => s.addWorker)
  const refreshWorkers = useStore(s => s.refreshWorkers)
  const setWorkerAvatar = useStore(s => s.setWorkerAvatar)
  const { rubToUsd: fromRub, usdToUah: toUah } = useStore(s => s.profile.settings)
  const navigate = useNavigate()
  const t = useT()
  const locale = INTL_LOCALE[useLang()]
  const [showAdd, setShowAdd] = useState(false)
  const [name, setName] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [editAvatarId, setEditAvatarId] = useState<string | null>(null)
  const [editAvatarUrl, setEditAvatarUrl] = useState('')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortOrder>('income')

  const savingRef = useRef(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const sync = () => { if (document.visibilityState === 'visible') void refreshWorkers() }
    sync()
    const timer = window.setInterval(sync, 15_000)
    window.addEventListener('focus', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [refreshWorkers])

  const handleAdd = async () => {
    if (!name.trim() || savingRef.current) return
    savingRef.current = true
    setSaving(true)
    try {
      const worker = await addWorker(name.trim(), DEFAULT_WORKER_EMOJI)
      if (avatarUrl.trim()) await setWorkerAvatar(worker.id, avatarUrl.trim())
      setName('')
      setAvatarUrl('')
      setShowAdd(false)
      navigate(`/workers/${worker.id}`)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const visibleWorkers = useMemo(() => {
    const filter = query.trim().toLocaleLowerCase(locale)
    const matching = workers.filter(worker => worker.name.toLocaleLowerCase(locale).includes(filter))
    if (sort === 'name') return matching.sort((a, b) => a.name.localeCompare(b.name, locale, { sensitivity: 'base' }))
    if (sort === 'recent') return matching.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    return matching.sort((a, b) => b.totalProfit - a.totalProfit)
  }, [workers, query, sort, locale])

  const profitCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const profit of profits) counts.set(profit.workerId, (counts.get(profit.workerId) ?? 0) + 1)
    return counts
  }, [profits])
  const dateFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <div className="design-wide pb-28 md:pb-9">
      <WorkersOverview onAdd={() => setShowAdd(true)} />

      <section id="members" className="worker-directory design-reveal">
        <div className="worker-directory-header">
          <h2>{t('workers_directory')}</h2>
        </div>
        {workers.length > 0 && (
          <div className="worker-directory-controls mb-4">
            <label className="worker-filter">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                aria-label={t('workers_search')}
                placeholder={t('workers_search')}
                value={query}
                onChange={event => setQuery(event.target.value)}
              />
            </label>
            <div className="worker-sort">
              <select aria-label={t('workers_sort')} value={sort} onChange={event => setSort(event.target.value as SortOrder)}>
                <option value="income">{t('workers_sort_income')}</option>
                <option value="name">{t('workers_sort_name')}</option>
                <option value="recent">{t('workers_sort_recent')}</option>
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </div>
          </div>
        )}

        <div className="workspace-table-shell">
          {workers.length === 0 ? (
            <div className="worker-directory-empty">
              <span className="worker-directory-empty-icon"><Users size={23} aria-hidden="true" /></span>
              <div>
                <p className="font-semibold text-text">{t('workers_empty_title')}</p>
                <p className="mt-1">{t('workers_empty_hint')}</p>
              </div>
            </div>
          ) : visibleWorkers.length === 0 ? (
            <p className="worker-directory-empty" role="status">{t('search_empty')}</p>
          ) : (
            <table className="workspace-table" aria-label={t('workers_directory')}>
              <thead>
                <tr>
                  <th scope="col">{t('finance_member')}</th>
                  <th scope="col" className="table-wide">{t('finance_date')}</th>
                  <th scope="col" className="num table-narrow-hide">{t('dashboard_record_count')}</th>
                  <th scope="col" className="num">{t('stats_earnings')}</th>
                  <th scope="col"><span className="sr-only">{t('avatar_edit')}</span></th>
                </tr>
              </thead>
              <tbody>
                {visibleWorkers.map(worker => {
                  const usd = rubToUsd(worker.totalProfit, fromRub)
                  const uah = usdToUah(usd, toUah)
                  const created = new Date(worker.createdAt)
                  return (
                    <tr key={worker.id}>
                      <td>
                        <Link to={`/workers/${worker.id}`} className="worker-directory-link">
                          <span className="workspace-avatar" aria-hidden="true">
                            {worker.avatarUrl ? <img src={worker.avatarUrl} alt="" loading="lazy" /> : worker.emoji || DEFAULT_WORKER_EMOJI}
                          </span>
                          <strong>{worker.name}</strong>
                          <WorkerRankBadge totalUah={uah} />
                        </Link>
                      </td>
                      <td className="table-wide">{Number.isFinite(created.getTime()) ? dateFormat.format(created) : '—'}</td>
                      <td className="num table-narrow-hide">{profitCounts.get(worker.id) ?? 0}</td>
                      <td className="num">
                        <b className="block">{fmtUsd(usd)}</b>
                        <small>{worker.totalProfit > 0 ? fmtUah(uah) : t('workers_no_profits')}</small>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="worker-directory-edit"
                          aria-label={`${t('avatar_edit')} (${worker.name})`}
                          title={t('avatar_edit')}
                          onClick={() => { setEditAvatarId(worker.id); setEditAvatarUrl(worker.avatarUrl ?? '') }}
                        >
                          <Pencil size={14} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <BottomSheet
        open={editAvatarId !== null}
        onClose={() => setEditAvatarId(null)}
        title={t('avatar_title')}
        maxWidth="md"
        sideOnDesktop
        footer={(
          <button
            type="button"
            onClick={async () => {
              if (editAvatarId) await setWorkerAvatar(editAvatarId, editAvatarUrl.trim())
              setEditAvatarId(null)
            }}
            className="w-full btn-gradient rounded-2xl py-3.5 font-semibold"
          >
            {t('save')}
          </button>
        )}
      >
        {editAvatarUrl && (
          <div className="w-20 h-20 rounded-2xl overflow-hidden mx-auto mb-4">
            <img src={editAvatarUrl} alt="" className="w-full h-full object-cover" />
          </div>
        )}
        <input type="url" value={editAvatarUrl} onChange={e => setEditAvatarUrl(e.target.value)}
          aria-label={t('avatar_url_placeholder')} placeholder={t('avatar_url_placeholder')}
          className="w-full glass-light rounded-2xl px-4 py-3 text-text placeholder:text-text-muted focus:border-accent/50 text-sm" />
      </BottomSheet>

      <BottomSheet
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title={t('workers_new')}
        maxWidth="md"
        sideOnDesktop
        footer={(
          <button type="button" onClick={handleAdd} disabled={!name.trim() || saving}
            className="w-full btn-gradient rounded-2xl py-3.5 font-semibold disabled:opacity-40">
            {saving ? '…' : t('workers_create')}
          </button>
        )}
      >
        <input autoFocus type="text" value={name} onChange={e => setName(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) void handleAdd() }}
          aria-label={t('workers_name_placeholder')} placeholder={t('workers_name_placeholder')}
          className="w-full glass-light rounded-2xl px-4 py-3 text-text placeholder:text-text-muted focus:border-accent/50 mb-3" />
        <input type="url" value={avatarUrl} onChange={e => setAvatarUrl(e.target.value)}
          aria-label={t('avatar_optional_placeholder')} placeholder={t('avatar_optional_placeholder')}
          className="w-full glass-light rounded-2xl px-4 py-3 text-text placeholder:text-text-muted focus:border-accent/50 text-sm" />
      </BottomSheet>
    </div>
  )
}
