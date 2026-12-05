import { useMemo, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import NumberFlow from '@number-flow/react'
import { ArrowUpRight, Flame, Target, TrendingUp, Wallet, Zap, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { SegmentedControl } from '@/components/SegmentedControl'
import { localDayKey, startOf } from '@/lib/dates'
import { INTL_LOCALE, useLang, useT } from '@/i18n'
import { useStore } from '@/store'
import { fmtUah, fmtUsd, rubToUsd, usdToUah, type Goal } from '@/types'

const periods = [7, 30, 90] as const
const usdFormat = { style: 'currency', currency: 'USD', maximumFractionDigits: 0 } as const

type Period = typeof periods[number]
type Day = { rub: number; count: number }
type IncomeBar = { start: Date; end: Date; usd: number }

function recentDays(today: Date, count: number) {
  return Array.from({ length: count }, (_, index) => {
    const day = new Date(today)
    day.setDate(today.getDate() - count + index + 1)
    return day
  })
}

function incomeBars(daily: ReadonlyMap<string, Day>, today: Date, period: Period, rate: number) {
  const days = recentDays(today, period)
  const step = Math.ceil(period / 12)
  const bars: IncomeBar[] = []
  for (let end = days.length; end > 0; end -= step) {
    const start = Math.max(0, end - step)
    const rub = days.slice(start, end).reduce((sum, day) => sum + (daily.get(localDayKey(day))?.rub ?? 0), 0)
    bars.unshift({ start: days[start], end: days[end - 1], usd: rubToUsd(rub, rate) })
  }
  return bars
}

function MiniBars({ values }: { values: readonly number[] }) {
  const max = Math.max(0, ...values.map(Math.abs)) || 1
  return (
    <span className="metric-mini-bars" aria-hidden="true">
      {values.map((value, index) => (
        <span key={index}>
          <i style={{ height: `${(Math.abs(value) / max) * 100}%`, animationDelay: `${index * 34}ms` }} />
        </span>
      ))}
    </span>
  )
}

function MetricTile({ title, icon: Icon, tone, value, detail, series }: {
  title: string
  icon: LucideIcon
  tone: 'blue' | 'mint' | 'peach' | 'sand'
  value: ReactNode
  detail?: string
  series: readonly number[]
}) {
  return (
    <article className={`metric-tile metric-tile-${tone}`}>
      <h2 className="metric-title"><span><Icon size={15} aria-hidden="true" /></span>{title}</h2>
      <div className="metric-reading">
        <div className="metric-value">{value}</div>
        <MiniBars values={series} />
      </div>
      {detail && <p className="metric-detail">{detail}</p>}
    </article>
  )
}

function GoalGauge({ goal, totalUsd }: { goal?: Goal; totalUsd: number }) {
  const t = useT()
  const openGoal = useStore(s => s.setOpenedGoalId)
  const saved = goal ? Math.min(goal.targetAmount, Math.max(0, totalUsd)) : 0
  const progress = goal ? saved / goal.targetAmount * 100 : 0
  const percentage = Math.round(progress)

  return (
    <section className="dashboard-gauge">
      <h2><Target size={16} aria-hidden="true" />{t('dashboard_goal')}</h2>
      {goal ? (
        <>
          <div className="goal-meter" role="progressbar" aria-label={goal.title} aria-valuenow={percentage}
            aria-valuetext={t('goal_saved_of')(fmtUsd(saved), fmtUsd(goal.targetAmount))}>
            <div className="goal-meter-arc" style={{ '--meter-angle': `${progress * 1.8}deg` } as CSSProperties} />
            <div className="goal-meter-ticks" />
            <div className="goal-meter-caption" aria-hidden="true">
              <strong><NumberFlow value={percentage} suffix="%" /></strong>
              <small>{fmtUsd(saved)} / {fmtUsd(goal.targetAmount)}</small>
            </div>
          </div>
          <button type="button" className="dashboard-gauge-link" onClick={() => openGoal(goal.id)}>
            <span>{goal.title}</span><ArrowUpRight size={17} aria-hidden="true" />
          </button>
        </>
      ) : (
        <Link className="dashboard-gauge-link mt-auto" to="/profile">
          <span>{t('dashboard_no_goal')}</span><ArrowUpRight size={17} aria-hidden="true" />
        </Link>
      )}
    </section>
  )
}

function EarningsChart({ bars }: { bars: readonly IncomeBar[] }) {
  const t = useT()
  const locale = INTL_LOCALE[useLang()]
  const [selected, setSelected] = useState<number | null>(null)
  const [hovered, setHovered] = useState<number | null>(null)
  const values = bars.map(bar => bar.usd)
  const recentValue = values.reduce((last, value, index) => value !== 0 ? index : last, values.length - 1)
  const active = hovered ?? selected ?? recentValue
  const max = Math.max(0, ...values)
  const min = Math.min(0, ...values)
  const empty = max === min
  const scale = max - min || 1
  const zero = -min / scale
  const dateFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' })
  const tickFormat = new Intl.DateTimeFormat(locale, { day: 'numeric' })
  const axisFormat = new Intl.NumberFormat('en-US', { ...usdFormat, notation: 'compact', maximumFractionDigits: 1 })
  const barLabel = ({ start, end }: IncomeBar) => start.getTime() === end.getTime()
    ? dateFormat.format(start)
    : dateFormat.formatRange(start, end)

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
    const index = buttons.indexOf(event.target as HTMLButtonElement)
    if (index < 0) return
    event.preventDefault()
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? bars.length - 1 :
      (index + (event.key === 'ArrowRight' ? 1 : -1) + bars.length) % bars.length
    setHovered(null)
    buttons[next]?.focus()
  }

  return (
    <>
      <div className="earnings-chart-meta">
        <strong><NumberFlow value={values.reduce((sum, value) => sum + value, 0)} format={usdFormat} locales="en-US" /></strong>
        {!empty && (
          <span className="earnings-chart-reading">
            <span>{barLabel(bars[active])}</span> <b>{fmtUsd(values[active])}</b>
          </span>
        )}
      </div>
      <div className="earnings-chart" data-empty={empty || undefined}>
        <div className="earnings-chart-grid" aria-hidden="true">
          {[0, 1, 2, 3].map(index => (
            <div key={index}>
              {!empty && <span>{axisFormat.format(max - scale * index / 3)}</span>}
            </div>
          ))}
        </div>
        {empty && <p className="earnings-chart-empty">{t('no_data')}</p>}
        <div className="earnings-chart-columns" role="group" aria-label={t('dashboard_revenue')} onKeyDown={moveFocus} onPointerLeave={() => setHovered(null)}>
          {bars.map((bar, index) => {
            const offset = Math.min(zero, (bar.usd - min) / scale) * 100
            return (
              <button
                key={localDayKey(bar.start)}
                type="button"
                className="earnings-chart-column"
                aria-label={`${barLabel(bar)} · ${fmtUsd(bar.usd)}`}
                aria-pressed={index === (selected ?? recentValue)}
                data-highlighted={(!empty && index === active) || undefined}
                tabIndex={index === (selected ?? recentValue) ? 0 : -1}
                onFocus={() => setSelected(index)}
                onClick={() => setSelected(index)}
                onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(index) }}
              >
                <span className="earnings-chart-track" aria-hidden="true">
                  <span
                    className="earnings-chart-fill"
                    style={{
                      height: `${Math.abs(bar.usd) / scale * 100}%`,
                      bottom: `${offset}%`,
                      transformOrigin: bar.usd < 0 ? 'top' : 'bottom',
                      animationDelay: `${index * 28}ms`,
                    }}
                  />
                </span>
                <span className="earnings-chart-date" aria-hidden="true">{tickFormat.format(bar.end)}</span>
              </button>
            )
          })}
        </div>
      </div>
    </>
  )
}

export function WorkersOverview() {
  const t = useT()
  const workers = useStore(s => s.workers)
  const profits = useStore(s => s.profits)
  const profile = useStore(s => s.profile)
  const workerTime = useStore(s => s.workerTime)
  const workerBaseline = useStore(s => s.workerBaseline)
  const { rubToUsd: fromRub, usdToUah: toUah } = profile.settings
  const [period, setPeriod] = useState<Period>(7)
  const today = startOf('day')
  const todayKey = localDayKey(today)

  const { daily, totalProfitRub } = useMemo(() => {
    const daily = new Map<string, Day>()
    let totalProfitRub = 0
    for (const profit of profits) {
      const day = new Date(profit.createdAt)
      if (!Number.isFinite(profit.myShare) || !Number.isFinite(day.getTime())) continue
      totalProfitRub += profit.myShare
      const key = localDayKey(day)
      const previous = daily.get(key)
      daily.set(key, { rub: (previous?.rub ?? 0) + profit.myShare, count: (previous?.count ?? 0) + 1 })
    }
    return { daily, totalProfitRub }
  }, [profits])

  const totalUsd = rubToUsd(workers.reduce((sum, worker) => sum + worker.totalProfit, 0), fromRub)
  const todayUsd = rubToUsd(daily.get(todayKey)?.rub ?? 0, fromRub)
  const week = recentDays(today, 7).map(date => daily.get(localDayKey(date)) ?? { rub: 0, count: 0 })
  const sessionMs = Object.values(workerTime).reduce((sum, time) => sum + time, 0)
  const workerSessions = workers.map(worker => {
    const time = workerTime[worker.id] ?? 0
    const baseline = workerBaseline[worker.id]
    const earned = baseline === undefined ? 0 : Math.max(0, worker.totalProfit - baseline)
    return { time, earned }
  })
  const sessionEarnUsd = rubToUsd(workerSessions.reduce((sum, { earned }) => sum + earned, 0), fromRub)
  const pace = sessionMs > 0 ? sessionEarnUsd / (sessionMs / 3600000) : 0
  const sessionHours = Math.floor(sessionMs / 3600000)
  const sessionMinutes = Math.floor(sessionMs / 60000) % 60
  const sessionLabel = sessionHours ? t('dur_hm')(sessionHours, sessionMinutes) : t('dur_m')(sessionMinutes)
  const goalTotal = rubToUsd(totalProfitRub, fromRub)
  const goals = profile.goals.filter(goal => Number.isFinite(goal.targetAmount) && goal.targetAmount > 0)
  const goal = goals.find(goal => goal.targetAmount > goalTotal) ?? goals[0]

  let streak = 0
  const last = new Date(today)
  if (!daily.has(todayKey)) last.setDate(last.getDate() - 1)
  while (daily.has(localDayKey(last))) {
    streak += 1
    last.setDate(last.getDate() - 1)
  }

  return (
    <div className="workers-overview">
      <div className="dashboard-metrics stagger">
        <MetricTile tone="blue" icon={Wallet} title={t('fin_total_income')} value={fmtUsd(totalUsd)}
          detail={fmtUah(usdToUah(totalUsd, toUah))} series={week.map(day => day.rub)} />
        <MetricTile tone="mint" icon={TrendingUp} title={t('stats_today')} value={fmtUsd(todayUsd)}
          detail={fmtUah(usdToUah(todayUsd, toUah))} series={week.map(day => day.count)} />
        <MetricTile tone="peach" icon={Flame} title={t('stats_activity')} value={streak ? t('days_count')(streak) : '—'}
          detail={streak ? t('streak_hint') : undefined} series={week.map(day => Number(day.count > 0))} />
        <MetricTile tone="sand" icon={Zap} title={t('stats_time_money')} value={pace > 0 ? t('per_hour')(fmtUsd(pace)) : '—'}
          detail={sessionMs > 0 ? `${t('stats_sessions_label')} ${sessionLabel}` : undefined}
          series={workerSessions.filter(({ time }) => time > 0).slice(0, 7).map(({ time, earned }) => earned / time)} />
      </div>
      <div className="dashboard-widgets stagger">
        <GoalGauge goal={goal} totalUsd={goalTotal} />
        <section className="dashboard-earnings glass-light">
          <div className="dashboard-earnings-header">
            <h2>{t('dashboard_revenue')}</h2>
            <SegmentedControl label={t('dashboard_period')} options={periods.map(value => ({ value, label: t('range_days')(value) }))}
              value={period} onChange={setPeriod} />
          </div>
          <EarningsChart key={period} bars={incomeBars(daily, today, period, fromRub)} />
          <Link to="/stats" className="dashboard-analytics">
            {t('fin_analytics')} <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </section>
      </div>
    </div>
  )
}
