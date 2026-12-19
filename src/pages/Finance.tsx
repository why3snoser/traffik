import { useMemo, useState } from 'react'
import { ArrowUpRight, ChevronDown, Search } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '@/store'
import { fmtUah, fmtUsd, rubToUsd, usdToUah, type ProfitType } from '@/types'
import { INTL_LOCALE, useLang, useProfitLabels, useT } from '@/i18n'
import { TransactionList } from '@/components/TransactionList'
import { WorkerRankBadge } from '@/components/WorkerRankBadge'
import { SegmentedControl } from '@/components/SegmentedControl'
import { WorkspacePageHeading } from '@/components/WorkspaceNavigation'
import { startOf } from '@/lib/dates'

type Period = 'day' | 'week' | 'month' | 'all'

export default function Finance() {
  const { profits, workers, profile } = useStore()
  const navigate = useNavigate()
  const t = useT()
  const locale = INTL_LOCALE[useLang()]
  const profitLabels = useProfitLabels()
  const { rubToUsd: r2u, usdToUah: u2ua } = profile.settings
  const [period, setPeriod] = useState<Period>('all')
  const [query, setQuery] = useState('')
  const [type, setType] = useState<ProfitType | 'all'>('all')

  const boundaries = { day: +startOf('day'), week: +startOf('week'), month: +startOf('month'), all: -Infinity }
  const totals = { day: 0, week: 0, month: 0, all: 0 }
  const counts = new Map<string, number>()
  for (const profit of profits) {
    const timestamp = Date.parse(profit.createdAt)
    const usd = rubToUsd(profit.myShare, r2u)
    totals.all += usd
    if (timestamp >= boundaries.month) totals.month += usd
    if (timestamp >= boundaries.week) totals.week += usd
    if (timestamp >= boundaries.day) totals.day += usd
    counts.set(profit.workerId, (counts.get(profit.workerId) ?? 0) + 1)
  }

  const workerMap = useMemo(() => new Map(workers.map(worker => [worker.id, worker])), [workers])
  const sorted = useMemo(() => [...profits].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [profits])
  const search = query.trim().toLocaleLowerCase(locale)
  const entries = sorted.filter(profit => {
    if (period !== 'all' && Date.parse(profit.createdAt) < boundaries[period]) return false
    if (type !== 'all' && type !== profit.type) return false
    return !search
      || workerMap.get(profit.workerId)?.name.toLocaleLowerCase(locale).includes(search)
      || profit.note?.toLocaleLowerCase(locale).includes(search)
  })
  const active = workers.filter(worker => worker.totalProfit > 0).sort((a, b) => b.totalProfit - a.totalProfit)

  return (
    <div className="design-wide pb-28 md:pb-9">
      <WorkspacePageHeading title={t('nav_finance')} status={entries.length === profits.length ? t('fin_records')(profits.length) : `${t('matches_count')} · ${entries.length} / ${profits.length}`} />
      <section className="finance-metrics content-sequence">
        {[
          { id: 'all', label: t('fin_total_income') },
          { id: 'day', label: t('stats_today') },
          { id: 'week', label: t('stat_week') },
          { id: 'month', label: t('stat_month') },
        ].map(({ id, label }) => {
          const usd = totals[id as Period]
          return (
            <article key={id} className={id === 'all' ? 'metric-tile metric-tile-featured' : 'metric-tile'}>
              <h2 className="metric-title">{label}</h2>
              <p className="metric-value">{fmtUsd(usd)}</p>
              <p className="metric-detail">{fmtUah(usdToUah(usd, u2ua))}</p>
            </article>
          )
        })}
      </section>

      <section className="finance-ledger">
        <SegmentedControl value={period} onChange={setPeriod} label={t('dashboard_period')} options={[
          { value: 'all', label: t('stat_all_time') },
          { value: 'day', label: t('stats_today') },
          { value: 'week', label: t('stat_week') },
          { value: 'month', label: t('stat_month') },
        ]} />
        <div className="finance-filters">
          <label className="worker-filter">
            <Search size={15} aria-hidden="true" />
            <input type="search" value={query} onChange={event => setQuery(event.target.value)}
              aria-label={t('finance_search')} placeholder={t('finance_search')} />
          </label>
          <div className="worker-sort">
            <select value={type} onChange={event => setType(event.target.value as typeof type)} aria-label={t('finance_all_types')}>
              <option value="all">{t('finance_all_types')}</option>
              {(Object.keys(profitLabels) as ProfitType[]).map(key => <option value={key} key={key}>{profitLabels[key]}</option>)}
            </select>
            <ChevronDown size={14} aria-hidden="true" />
          </div>
          <Link to="/stats" className="workspace-button finance-analytics">{t('fin_analytics')} <ArrowUpRight size={14} aria-hidden="true" /></Link>
        </div>
        {(search || type !== 'all' || period !== 'all') && (
          <button type="button" className="mb-2 min-h-10 text-sm underline underline-offset-4"
            onClick={() => { setPeriod('all'); setQuery(''); setType('all') }}>
            {t('clear_filters')}
          </button>
        )}
        {entries.length > 0 ? (
          <TransactionList key={period} entries={entries} workerMap={workerMap} r2u={r2u} u2ua={u2ua} onOpenWorker={id => navigate(`/workers/${id}`)} />
        ) : (
          <div className="workspace-table-shell">
            <p className="worker-directory-empty" role="status">{profits.length ? t('finance_no_results') : t('fin_empty')}</p>
          </div>
        )}
      </section>

      {active.length > 0 && (
        <section className="finance-members">
          <div className="worker-directory-header"><h2>{t('fin_members')} · {t('stat_all_time')}</h2></div>
          <div className="workspace-table-shell">
            <table className="workspace-table" aria-label={t('fin_per_member')}>
              <thead>
                <tr>
                  <th scope="col">{t('finance_member')}</th>
                  <th scope="col" className="num table-narrow-hide">{t('dashboard_record_count')}</th>
                  <th scope="col" className="num">{t('fin_total_income')}</th>
                </tr>
              </thead>
              <tbody>
                {active.map(worker => {
                  const usd = rubToUsd(worker.totalProfit, r2u)
                  const uah = usdToUah(usd, u2ua)
                  return (
                    <tr key={worker.id}>
                      <td>
                        <Link to={`/workers/${worker.id}`} className="worker-directory-link">
                          <span className="workspace-avatar" aria-hidden="true">
                            {worker.avatarUrl ? <img src={worker.avatarUrl} alt="" loading="lazy" /> : <WorkerRankBadge totalUah={uah} />}
                          </span>
                          <strong>{worker.name}</strong>
                        </Link>
                      </td>
                      <td className="num table-narrow-hide">{counts.get(worker.id) ?? 0}</td>
                      <td className="num"><b>{fmtUsd(usd)}</b> <small>{fmtUah(uah)}</small></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
