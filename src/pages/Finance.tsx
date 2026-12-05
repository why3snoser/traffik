import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { ChevronUp, ChevronDown, TrendingUp, ArrowRight, ChartColumn } from 'lucide-react'
import { useStore } from '@/store'
import { rubToUsd, usdToUah, fmtUsd, fmtUah } from '@/types'
import { useNavigate } from 'react-router-dom'
import { INTL_LOCALE, useLang, useT } from '@/i18n'
import { TransactionList } from '@/components/TransactionList'
import { WorkerRankBadge } from '@/components/WorkerRankBadge'
import { startOf } from '@/lib/dates'

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.08 } },
}

const itemVariants = {
  hidden: { y: 16, opacity: 0 },
  visible: { y: 0, opacity: 1, transition: { type: 'spring', stiffness: 120, damping: 18 } },
}

export default function Finance() {
  const { profits, workers, profile } = useStore()
  const navigate = useNavigate()
  const t = useT()
  const locale = INTL_LOCALE[useLang()]
  const { rubToUsd: r2u, usdToUah: u2ua } = profile.settings

  const stats = useMemo(() => {
    const dayStart = startOf('day').getTime()
    const weekStart = startOf('week').getTime()
    const monthStart = startOf('month').getTime()
    const toUsd = (rub: number) => rubToUsd(rub, r2u)
    return {
      today: toUsd(profits.filter(p => new Date(p.createdAt).getTime() >= dayStart).reduce((s, p) => s + p.myShare, 0)),
      week: toUsd(profits.filter(p => new Date(p.createdAt).getTime() >= weekStart).reduce((s, p) => s + p.myShare, 0)),
      month: toUsd(profits.filter(p => new Date(p.createdAt).getTime() >= monthStart).reduce((s, p) => s + p.myShare, 0)),
      total: toUsd(profits.reduce((s, p) => s + p.myShare, 0)),
    }
  }, [profits, r2u])

  // The list reads newest-first; `profits` order from the store is not guaranteed.
  const recent = useMemo(
    () => [...profits].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [profits],
  )

  const workerMap = useMemo(() =>
    new Map(workers.map(w => [w.id, w])), [workers])

  const activeWorkers = workers
    .filter(w => w.totalProfit > 0)
    .sort((a, b) => b.totalProfit - a.totalProfit)

  const workerProfitsCount = (workerId: string) =>
    profits.filter(p => p.workerId === workerId).length

  // activeWorkers is sorted by totalProfit desc, so the first entry is the max —
  // used to scale the per-member revenue-share bars.
  const maxWorkerUsd = activeWorkers.length > 0 ? rubToUsd(activeWorkers[0].totalProfit, r2u) : 0

  const isPositive = stats.today >= 0
  const asOf = new Date().toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div className="design-wide pb-28 md:pb-9">
      <div className="design-section-heading">
        <h1 className="display-title">{t('nav_finance')}</h1>
      </div>
      <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-5">
        {/* ── Header — portfolio gain ─────────────────────────────────── */}
        <motion.div variants={itemVariants} className="design-finance-summary card-gradient p-5 sm:p-7">

          <div className="relative flex flex-col sm:flex-row justify-between items-start sm:items-center">
            <div>
              <p className="text-sm font-semibold text-text-muted mb-1">{t('fin_total_income')}</p>
              <h2 className="design-balance font-bold tracking-tight text-text num-pop tabular-nums">
                {fmtUsd(stats.total)}
              </h2>
              <div className={`mt-1.5 flex items-center gap-1.5 text-sm font-medium ${isPositive ? 'text-success' : 'text-danger'}`}>
                {isPositive ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                {isPositive ? '+' : ''}{fmtUsd(stats.today)} <span className="text-text-muted">{t('fin_today_suffix')}</span>
              </div>
            </div>
            <p className="text-xs text-text-muted mt-2 sm:mt-0">{t('fin_as_of')(asOf)}</p>
          </div>

          {/* Mini stat row */}
          <div className="relative grid grid-cols-2 gap-2.5 mt-5">
            {[
              { label: t('stat_week'), usd: stats.week },
              { label: t('stat_month'), usd: stats.month },
            ].map(({ label, usd }) => (
              <div key={label} className="rounded-2xl bg-card/60 border border-border/70 px-3 py-2.5">
                <p className="text-xs font-medium text-text-muted mb-1">{label}</p>
                <p className="text-[13px] sm:text-sm font-bold text-text tabular-nums">{fmtUsd(usd)}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* ── Two-column workspace on desktop: holdings + history ──────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* ── Holdings — workers ────────────────────────────────────── */}
          {activeWorkers.length > 0 && (
            <motion.div variants={itemVariants} className="glass-light rounded-[20px] p-5">
              <h3 className="text-base font-semibold text-text mb-1">{t('fin_members')}</h3>
              <p className="text-xs text-text-muted mb-2">{t('fin_per_member')}</p>

              <div className="divide-y divide-border/65">
                {activeWorkers.map(w => {
                  const usd = rubToUsd(w.totalProfit, r2u)
                  const uah = usdToUah(usd, u2ua)
                  return (
                    <button
                      key={w.id}
                      onClick={() => navigate(`/workers/${w.id}`)}
                      className="w-full py-3 text-left active:scale-[0.98] transition-transform"
                    >
                      <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="relative flex-shrink-0 w-10 h-10 rounded-full overflow-hidden flex items-center justify-center bg-accent/15 border border-accent/25">
                          {w.avatarUrl ? (
                            <img src={w.avatarUrl} alt={w.name} className="w-full h-full object-cover" style={{ filter: 'brightness(0.85) saturate(0.7)' }} />
                          ) : (
                            <WorkerRankBadge totalUah={uah} size={20} />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-text truncate text-sm">{w.name}</p>
                          <p className="text-xs text-text-muted tabular-nums">{workerProfitsCount(w.id)} {t('fin_ops_count')(workerProfitsCount(w.id))}</p>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="font-bold text-text tabular-nums text-sm">{fmtUsd(usd)}</p>
                        <div className="flex items-center justify-end gap-1 text-xs text-success">
                          <TrendingUp className="h-3.5 w-3.5" />
                          <span className="tabular-nums">{fmtUah(uah)}</span>
                        </div>
                      </div>
                      </div>
                      {/* Revenue-share bar — relative to the top member, so the
                          list reads as a mini leaderboard instead of a flat list. */}
                      {maxWorkerUsd > 0 && (
                        <div className="mt-2.5 h-[3px] rounded-full bg-text/5 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(6, (usd / maxWorkerUsd) * 100)}%`,
                              background: 'linear-gradient(90deg, var(--ui-accent), rgb(var(--color-accent) / .38))',
                            }}
                          />
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            </motion.div>
          )}

          {/* ── Profit history — expandable transaction rows ─────────────── */}
          <motion.div variants={itemVariants} className="glass-light rounded-[20px] p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-semibold text-text">{t('fin_history')}</h3>
              <span className="text-xs text-text-muted bg-text/5 border border-border/60 px-2 py-1 rounded-lg tabular-nums">
                {t('fin_records')(profits.length)}
              </span>
            </div>

            {recent.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 gap-3 text-text-muted">
                <div className="w-14 h-14 rounded-2xl glass-light flex items-center justify-center">
                  <ChartColumn size={24} className="text-accent-light" aria-hidden="true" />
                </div>
                <p className="text-sm text-center">{t('fin_empty')}</p>
              </div>
            ) : (
              <TransactionList
                entries={recent}
                workerMap={workerMap}
                r2u={r2u}
                u2ua={u2ua}
                onViewAll={() => navigate('/stats')}
                onOpenWorker={id => navigate(`/workers/${id}`)}
              />
            )}

            {recent.length > 0 && (
              <button
                onClick={() => navigate('/stats')}
                className="group w-full flex items-center justify-center gap-1.5 mt-4 pt-3 border-t border-border/70 text-sm font-semibold text-accent-light"
              >
                {t('fin_analytics')}
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
              </button>
            )}
          </motion.div>
        </div>
      </motion.div>
    </div>
  )
}
