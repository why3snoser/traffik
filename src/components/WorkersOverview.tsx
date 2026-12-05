import { useMemo, useState, type ReactNode } from 'react'
import NumberFlow from '@number-flow/react'
import { BarChart3, Clock, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  ActivityByTime, Delta, GoalGauge, MiniSpark, MonthlyRevenue, OperationDonut, usdFormat, WidgetInfo, type OperationPoint,
} from '@/components/DashboardCharts'
import { SegmentedControl } from '@/components/SegmentedControl'
import { WorkspacePageHeading } from '@/components/WorkspaceNavigation'
import { localDayKey } from '@/lib/dates'
import { INTL_LOCALE, useLang, useT } from '@/i18n'
import { useStore } from '@/store'
import { fmtUah, fmtUsd, rubToUsd, usdToUah, type ProfitType } from '@/types'

type Scope = 'all' | 'payments' | 'refunds'
type Tone = 'featured' | 'white' | 'ash' | 'stone'

function deltaPercent(current: number, previous: number) {
  return previous > 0 ? (current - previous) / previous * 100 : null
}

function MiniBars({ data, equalizer = false }: { data: readonly number[]; equalizer?: boolean }) {
  const peak = Math.max(0, ...data.map(Math.abs)) || 1
  return (
    <span className={equalizer ? 'metric-equalizer' : 'metric-bars'} aria-hidden="true">
      {data.map((value, index) => (
        <span key={index}><i style={{ height: `${Math.abs(value) / peak * 100}%`, animationDelay: `${.08 + index * .037}s` }} /></span>
      ))}
    </span>
  )
}

function MiniRing({ progress }: { progress: number }) {
  return (
    <span className="metric-ring" aria-hidden="true">
      <svg viewBox="0 0 44 44">
        <circle cx={22} cy={22} r={17} className="metric-ring-track" />
        <circle cx={22} cy={22} r={17} pathLength={100} className="metric-ring-fill"
          style={{ strokeDasharray: `${progress} 100` }} />
      </svg>
      <b>{progress}%</b>
    </span>
  )
}

function Metric({ tone, label, value, context, hint, visual, link, href }: {
  tone: Tone
  label: string
  value: ReactNode
  context?: ReactNode
  hint?: string
  visual: ReactNode
  link: string
  href: string
}) {
  return (
    <article className="dashboard-metric" data-tone={tone}>
      <h2>{label} {hint && <WidgetInfo text={hint} />}</h2>
      <div className="dashboard-metric-row">
        <div className="dashboard-metric-reading">
          <div className="dashboard-metric-value">{value}</div>
          <div className="dashboard-metric-context">{context}</div>
        </div>
        <div className="dashboard-metric-mini">{visual}</div>
      </div>
      <Link to={href} className="dashboard-more">{link}</Link>
    </article>
  )
}

export function WorkersOverview({ onAdd }: { onAdd: () => void }) {
  const t = useT()
  const locale = INTL_LOCALE[useLang()]
  const workers = useStore(s => s.workers)
  const profits = useStore(s => s.profits)
  const profile = useStore(s => s.profile)
  const workerTime = useStore(s => s.workerTime)
  const workerBaseline = useStore(s => s.workerBaseline)
  const { rubToUsd: fromRub, usdToUah: toUah } = profile.settings
  const [scope, setScope] = useState<Scope>('all')
  const today = new Date()
  const todayKey = localDayKey(today)
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1)
  const priorMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1)
  const thirdMonth = new Date(today.getFullYear(), today.getMonth() - 2, 1)
  const allRecords = useMemo(() => {
    const parsed: OperationPoint[] = []
    for (const profit of profits) {
      const date = new Date(profit.createdAt)
      const usd = rubToUsd(profit.myShare, fromRub)
      if (Number.isFinite(date.getTime()) && Number.isFinite(usd)) parsed.push({ date, usd, type: profit.type })
    }
    return parsed
  }, [profits, fromRub])
  const records = allRecords.filter(record => {
    if (scope === 'all') return true
    const isRefund = record.type === 'vozvrat' || record.type === 'vozvrat_yurist'
    return scope === 'refunds' ? isRefund : !isRefund
  })

  const daily = new Map<string, number>()
  const typeCount = new Map<ProfitType, number>()
  const monthlyUsd = [0, 0, 0]
  let previousMonthCount = 0
  let scopedUsd = 0
  for (const { date, usd, type } of records) {
    const day = localDayKey(date)
    daily.set(day, (daily.get(day) ?? 0) + usd)
    scopedUsd += usd
    if (date >= monthStart) {
      monthlyUsd[2] += usd
      typeCount.set(type, (typeCount.get(type) ?? 0) + 1)
    } else if (date >= priorMonth) {
      monthlyUsd[1] += usd
      previousMonthCount += 1
    } else if (date >= thirdMonth) {
      monthlyUsd[0] += usd
    }
  }

  const readings = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(today)
    day.setDate(day.getDate() - (6 - index))
    const key = localDayKey(day)
    return { usd: daily.get(key) ?? 0, active: daily.has(key) }
  })

  const totalUsd = scope === 'all' ? rubToUsd(workers.reduce((sum, worker) => sum + worker.totalProfit, 0), fromRub) : scopedUsd
  const todayUsd = daily.get(todayKey) ?? 0
  const monthChange = deltaPercent(monthlyUsd[2], monthlyUsd[1])
  const dayChange = deltaPercent(todayUsd, readings[5].usd)
  const activeWeek = Math.round(readings.filter(item => item.active).length / readings.length * 100)

  const last = new Date(today)
  let streak = 0
  if (!daily.has(todayKey)) last.setDate(last.getDate() - 1)
  while (daily.has(localDayKey(last))) {
    streak += 1
    last.setDate(last.getDate() - 1)
  }

  const sessionMs = Object.values(workerTime).reduce((sum, time) => sum + time, 0)
  const workerSessions = workers.map(worker => {
    const time = workerTime[worker.id] ?? 0
    const baseline = workerBaseline[worker.id]
    const earned = baseline === undefined ? 0 : Math.max(0, worker.totalProfit - baseline)
    return { time, earned }
  })
  const sessionEarnUsd = rubToUsd(workerSessions.reduce((sum, { earned }) => sum + earned, 0), fromRub)
  const pace = sessionMs > 0 ? sessionEarnUsd / (sessionMs / 3600000) : 0
  const hourly = workerSessions.filter(({ time }) => time > 0).slice(0, 10).map(({ earned, time }) => earned / time)
  const equalizer = Array.from({ length: 10 }, (_, index) => hourly[index] ?? 0)
  const hours = Math.floor(sessionMs / 3600000)
  const minutes = Math.floor(sessionMs / 60000) % 60
  const sessionLabel = hours ? t('dur_hm')(hours, minutes) : t('dur_m')(minutes)
  const goalTotal = allRecords.reduce((sum, record) => sum + record.usd, 0)
  const goals = profile.goals.filter(goal => Number.isFinite(goal.targetAmount) && goal.targetAmount > 0)
  const goal = goals.find(goal => goal.targetAmount > goalTotal) ?? goals[0]
  const types = Array.from(typeCount.entries(), ([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count)
  const monthlyCount = types.reduce((sum, item) => sum + item.count, 0)
  const volumeChange = deltaPercent(monthlyCount, previousMonthCount)
  const date = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(today)
  const currency = (value: number) => <NumberFlow locales="en-US" format={usdFormat} value={value} />

  return (
    <>
      <WorkspacePageHeading title={t('workers_title')} status={t('workers_count')(workers.length)} />
      <div className="dashboard-toolbar">
        <SegmentedControl value={scope} onChange={setScope} label={t('dashboard_record_count')} options={[
          { value: 'all', label: t('dashboard_view') },
          { value: 'payments', label: t('dashboard_payments') },
          { value: 'refunds', label: t('dashboard_refunds') },
        ]} />
        <p className="dashboard-as-of"><Clock size={14} aria-hidden="true" />{date}, {t('dashboard_month_to_date')}</p>
        <div className="dashboard-toolbar-actions">
          <Link to="/stats" className="workspace-button"><BarChart3 size={15} aria-hidden="true" />{t('fin_analytics')}</Link>
          <button type="button" onClick={onAdd} className="workspace-button workspace-button-primary">
            <Plus size={16} aria-hidden="true" />{t('workers_new')}
          </button>
        </div>
      </div>

      <div className="dashboard-board">
        <section className="dashboard-metrics" aria-label={t('stats_overview')}>
          <Metric tone="featured" label={t('fin_total_income')} value={currency(totalUsd)} href="/finance" link={t('fin_history')}
            visual={<MiniBars data={monthlyUsd} />} context={monthChange === null ? fmtUah(usdToUah(totalUsd, toUah)) :
              <><Delta value={monthChange} /> <span className="metric-compare-caption">{t('dashboard_month_compare')}</span></>} />
          <Metric tone="white" label={t('stats_today')} value={currency(todayUsd)} href="/stats" link={t('fin_analytics')}
            visual={<MiniSpark values={readings.map(item => item.usd)} />} context={dayChange === null ? fmtUah(usdToUah(todayUsd, toUah)) :
              <><Delta value={dayChange} /> <span className="metric-compare-caption">{t('dashboard_yesterday_compare')}</span></>} />
          <Metric tone="ash" label={t('stats_activity')} value={streak ? t('days_count')(streak) : '—'} href="/stats" link={t('stats_activity')}
            visual={<MiniRing progress={activeWeek} />} context={streak ? t('streak_hint') : t('no_data')} />
          <Metric tone="stone" label={t('stats_time_money')} value={pace > 0 ? t('per_hour')(fmtUsd(pace)) : '—'} href="/stats" link={t('stats_session_history')}
            visual={<MiniBars data={equalizer} equalizer />} context={sessionMs > 0 ? `${t('stats_sessions_label')} ${sessionLabel}` : t('no_data')} />
        </section>
        <GoalGauge goal={goal} totalUsd={goalTotal} />
        <MonthlyRevenue records={records} today={today} />
        <ActivityByTime records={records} today={today} />
        <OperationDonut title={t('dashboard_record_count')} hint={t('dashboard_type_hint')} counts={types}
          detail={volumeChange !== null && <p className="distribution-detail">{t('dashboard_month_compare')} <Delta value={volumeChange} /></p>} />
      </div>
    </>
  )
}
