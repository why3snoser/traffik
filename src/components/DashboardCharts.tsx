import { useEffect, useId, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'
import NumberFlow from '@number-flow/react'
import { ArrowDown, ArrowUp, Info } from 'lucide-react'
import { Link } from 'react-router-dom'
import { tickStep } from 'd3-array'
import { SegmentedControl } from '@/components/SegmentedControl'
import { INTL_LOCALE, useLang, useProfitLabels, useT } from '@/i18n'
import { useStore } from '@/store'
import { fmtUsd, type Goal, type ProfitType } from '@/types'

export type OperationPoint = {
  date: Date
  usd: number
  type: ProfitType
}

export const seriesColors = [
  'var(--series-one)', 'var(--series-two)', 'var(--series-three)', 'var(--series-four)', 'var(--series-five)',
]

export const usdFormat = { style: 'currency', currency: 'USD', maximumFractionDigits: 0 } as const

export function Delta({ value }: { value: number }) {
  const t = useT()
  if (Math.abs(value) < 0.05) return <span className="text-xs text-text-muted">{t('no_change')}</span>
  const Icon = value < 0 ? ArrowDown : ArrowUp

  return (
    <span className="dashboard-delta" data-negative={value < 0 || undefined}>
      {value !== 0 && <Icon size={10} strokeWidth={2.4} aria-hidden="true" />}
      {Math.abs(value).toFixed(1)}%
    </span>
  )
}

export function MiniSpark({ values, stretch = false }: { values: readonly number[]; stretch?: boolean }) {
  const id = useId()
  const min = Math.min(0, ...values)
  const max = Math.max(1, ...values)
  const points = values.map((value, index) => [4 + index / (values.length - 1) * 74, 35 - (value - min) / (max - min) * 28])
  const path = points.map(([x, y], index) => `${index ? 'L' : 'M'}${x},${y}`).join(' ')
  const [endX, endY] = points[points.length - 1]

  return (
    <svg className="metric-spark" viewBox="0 0 84 40" preserveAspectRatio={stretch ? "none" : undefined} aria-hidden="true">
      <defs><linearGradient id={`spark-${id}`} x2="0" y2="1">
        <stop offset="0" stopColor="currentColor" stopOpacity=".2" />
        <stop offset="1" stopColor="currentColor" stopOpacity="0" />
      </linearGradient></defs>
      <path d={`${path} L${endX},39 L4,39 Z`} fill={`url(#spark-${id})`} className="metric-spark-area" />
      <path d={path} pathLength={100} className="metric-spark-line" />
      <circle cx={endX} cy={endY} r={2.9} className="metric-spark-dot" />
    </svg>
  )
}

export function WidgetInfo({ text }: { text: string }) {
  return (
    <span className="widget-info" tabIndex={0} aria-label={text} title={text}>
      <Info size={12} strokeWidth={1.8} aria-hidden="true" />
    </span>
  )
}

const gaugePath = 'M30 125 A90 90 0 0 1 210 125'

export function GoalGauge({ goal, totalUsd }: { goal?: Goal; totalUsd: number }) {
  const t = useT()
  const id = useId()
  const open = useStore(s => s.setOpenedGoalId)
  const saved = goal ? Math.min(goal.targetAmount, Math.max(0, totalUsd)) : 0
  const percentage = goal ? saved / goal.targetAmount * 100 : 0
  const value = useMotionValue(0)
  const reduced = useReducedMotion()
  const stroke = useTransform(value, v => `${v} 100`)
  const cx = useTransform(value, v => 120 - Math.cos(v / 100 * Math.PI) * 90)
  const cy = useTransform(value, v => 125 - Math.sin(v / 100 * Math.PI) * 90)

  useEffect(() => {
    if (reduced) {
      value.set(percentage)
      return
    }
    const playback = animate(value, percentage, { duration: 1.3, ease: [0.16, 1, 0.3, 1] })
    return () => playback.stop()
  }, [percentage, reduced, value])

  return (
    <section className="dashboard-panel dashboard-gauge">
      <header className="dashboard-panel-head">
        <h2>{t('dashboard_goal')} <WidgetInfo text={t('dashboard_goal_hint')} /></h2>
      </header>
      {goal ? (
        <>
          <div className="goal-meter" role="progressbar" aria-label={goal.title} aria-valuenow={Math.round(percentage)}
            aria-valuetext={t('goal_saved_of')(fmtUsd(saved), fmtUsd(goal.targetAmount))}>
            <svg viewBox="0 0 240 136" aria-hidden="true">
              <defs>
                <linearGradient id={`gauge-${id}`}>
                  <stop offset="0%" stopColor="var(--goal-gauge-start)" />
                  <stop offset="100%" stopColor="var(--goal-gauge-end)" />
                </linearGradient>
              </defs>
              {Array.from({ length: 31 }, (_, index) => {
                const angle = Math.PI * index / 30
                return (
                  <motion.line key={index}
                    x1={120 - Math.cos(angle) * 105} x2={120 - Math.cos(angle) * 113}
                    y1={125 - Math.sin(angle) * 105} y2={125 - Math.sin(angle) * 113}
                    initial={reduced ? false : { opacity: .14 }}
                    animate={{ opacity: index / 30 * 100 <= percentage ? .85 : .14 }}
                    transition={{ duration: .25, delay: reduced ? 0 : index * .02 }}
                    className="goal-meter-tick"
                  />
                )
              })}
              <path d={gaugePath} className="goal-meter-track" />
              <motion.path d={gaugePath} className="goal-meter-fill" stroke={`url(#gauge-${id})`} pathLength={100} style={{ strokeDasharray: stroke }} />
              <motion.circle className="goal-meter-knob" cx={cx} cy={cy} r={10} />
              <motion.circle className="goal-meter-knob-dot" cx={cx} cy={cy} r={4} />
            </svg>
            <div className="goal-meter-caption" aria-hidden="true">
              <strong><NumberFlow value={Math.round(percentage)} suffix="%" /></strong>
              <small>{fmtUsd(saved)} / {fmtUsd(goal.targetAmount)}</small>
            </div>
          </div>
          <div className="goal-meter-note">
            <h3>{goal.title}</h3>
            <p>{goal.description || t('dashboard_goal_hint')}</p>
          </div>
          <button type="button" className="dashboard-more" onClick={() => open(goal.id)}>
            {t('goal_open')}
          </button>
        </>
      ) : (
        <Link to="/profile" className="dashboard-more">{t('dashboard_no_goal')}</Link>
      )}
    </section>
  )
}

type Month = { month: Date; usd: number; count: number }

function RevenuePlot({ months, runningMonths }: { months: readonly Month[]; runningMonths: number }) {
  const t = useT()
  const locale = INTL_LOCALE[useLang()]
  const [hovered, setHovered] = useState<number | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const active = hovered ?? selected
  const min = Math.min(0, ...months.map(month => month.usd))
  const max = Math.max(1, ...months.map(month => month.usd))
  const step = tickStep(min, max, 4)
  const top = Math.ceil(max / step) * step
  const bottom = Math.floor(min / step) * step
  const scale = top - bottom
  const zero = -bottom / scale
  const total = months.reduce((sum, month) => sum + month.usd, 0)
  const average = total / runningMonths
  const hasRecords = months.some(month => month.count > 0)
  const axis = new Intl.NumberFormat('en-US', { ...usdFormat, notation: 'compact', maximumFractionDigits: 1 })
  const shortMonth = new Intl.DateTimeFormat(locale, { month: 'short' })
  const fullMonth = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' })
  const focusStart = Math.max(0, runningMonths - 1)
  const activeMonth = active !== null ? months[active] : undefined
  const activeCenter = active !== null ? (active + .5) / months.length * 100 : 0

  function navigatePlot(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' && event.key !== 'Home' && event.key !== 'End') return
    const columns = Array.from(event.currentTarget.querySelectorAll('button'))
    const index = columns.indexOf(event.target as HTMLButtonElement)
    if (index < 0) return
    event.preventDefault()
    let next = event.key === 'ArrowRight' ? (index + 1) % columns.length : (index + columns.length - 1) % columns.length
    if (event.key === 'Home') next = 0
    if (event.key === 'End') next = columns.length - 1
    setHovered(null)
    columns[next]?.focus()
  }

  const barHeight = (usd: number) => Math.abs(usd) / scale * 100
  const barOffset = (usd: number) => Math.min(zero, (usd - bottom) / scale) * 100

  return (
    <div className="monthly-chart">
      <div className="monthly-plot">
        <div className="monthly-grid" aria-hidden="true">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} style={{ top: `${index * 25}%` }}>
              <span>{axis.format(top - (scale * index / 4))}</span>
            </div>
          ))}
        </div>
        {hasRecords && average !== 0 && (
          <div className="monthly-average" style={{ bottom: `${(average - bottom) / scale * 100}%` }} aria-hidden="true">
            <span>{t('dashboard_average')} {axis.format(average)}</span>
          </div>
        )}
        {!hasRecords && <span className="monthly-empty">{t('no_data')}</span>}
        <div className="monthly-columns" role="group" aria-label={t('stats_monthly')} onKeyDown={navigatePlot}
          onPointerLeave={() => setHovered(null)}
          onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setSelected(null) }}>
          {months.map(({ month, usd }, index) => (
            <button key={month.getMonth()} type="button" className="monthly-column" data-active={index === active || undefined}
              tabIndex={index === (selected ?? focusStart) ? 0 : -1}
              aria-label={`${fullMonth.format(month)} · ${fmtUsd(usd)}`}
              onFocus={() => setSelected(index)} onClick={() => setSelected(index)}
              onPointerEnter={event => { if (event.pointerType !== 'touch') setHovered(index) }}>
              <span className="monthly-track" aria-hidden="true" style={{
                height: `${barHeight(usd)}%`, bottom: `${barOffset(usd)}%`,
                transformOrigin: usd < 0 ? 'top' : 'bottom', animationDelay: `${index * 35}ms`,
              }} />
              <span className="monthly-label" aria-hidden="true">{shortMonth.format(month)}</span>
            </button>
          ))}
          {activeMonth && (
            <motion.span className="monthly-highlight" aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{
                opacity: activeMonth.usd === 0 ? 0 : 1,
                left: `${activeCenter}%`, height: `${barHeight(activeMonth.usd)}%`, bottom: `${barOffset(activeMonth.usd)}%`,
              }}
              transition={{ type: 'tween', duration: .36, ease: [0.2, .8, .2, 1] }}>
              <span />
            </motion.span>
          )}
        </div>
        <AnimatePresence>
          {activeMonth && (
            <motion.div className="monthly-tooltip" aria-hidden="true"
              style={{ '--tip-center': `${activeCenter}%` } as CSSProperties}
              initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }}
              transition={{ duration: .19 }}>
              <b>{fullMonth.format(activeMonth.month)}</b>
              <div><span>{t('stats_earnings')}</span><strong>{fmtUsd(activeMonth.usd)}</strong></div>
              <div><span>{t('dashboard_record_count')}</span><strong>{activeMonth.count}</strong></div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

export function MonthlyRevenue({ records, today }: { records: readonly OperationPoint[]; today: Date }) {
  const t = useT()
  const currentYear = today.getFullYear()
  const [previous, setPrevious] = useState(false)
  const year = previous ? currentYear - 1 : currentYear
  const months = Array.from({ length: 12 }, (_, month) => ({ month: new Date(year, month, 1), usd: 0, count: 0 }))
  for (const { date, usd } of records) {
    if (date.getFullYear() !== year) continue
    const row = months[date.getMonth()]
    row.usd += usd
    row.count += 1
  }

  return (
    <section className="dashboard-panel dashboard-revenue">
      <header className="dashboard-panel-head">
        <h2>{t('stats_earnings')} <WidgetInfo text={t('dashboard_income_hint')} /></h2>
        <p className="dashboard-panel-subtitle"><NumberFlow locales="en-US" format={usdFormat} value={months.reduce((sum, month) => sum + month.usd, 0)} /></p>
        <div className="dashboard-panel-actions">
          <SegmentedControl
            label={t('dashboard_year')}
            options={[{ value: 'previous', label: String(currentYear - 1) }, { value: 'current', label: String(currentYear) }]}
            value={previous ? 'previous' : 'current'}
            onChange={value => setPrevious(value === 'previous')}
          />
        </div>
      </header>
      <RevenuePlot key={year} months={months} runningMonths={previous ? 12 : today.getMonth() + 1} />
    </section>
  )
}

const timeBands = ['00:00–08:00', '08:00–12:00', '12:00–16:00', '16:00–24:00']

export function ActivityByTime({ records, today }: { records: readonly OperationPoint[]; today: Date }) {
  const t = useT()
  const locale = INTL_LOCALE[useLang()]
  const [hot, setHot] = useState<number | null>(null)
  const cutoff = new Date(today)
  cutoff.setHours(0, 0, 0, 0)
  cutoff.setDate(cutoff.getDate() - 27)
  const weekdays = Array.from({ length: 7 }, (_, index) => new Date(2024, 0, 1 + index))
  const shortDay = new Intl.DateTimeFormat(locale, { weekday: 'short' })
  const fullDay = new Intl.DateTimeFormat(locale, { weekday: 'long' })
  const counts = new Array<number>(28).fill(0)
  for (const { date } of records) {
    if (date < cutoff || date > today) continue
    const h = date.getHours()
    const band = h < 8 ? 0 : h < 12 ? 1 : h < 16 ? 2 : 3
    const day = (date.getDay() + 6) % 7
    counts[band * 7 + day] += 1
  }
  const max = Math.max(...counts)
  const cellName = (i: number) => `${fullDay.format(weekdays[i % 7])}, ${timeBands[Math.floor(i / 7)]}`

  return (
    <section className="dashboard-panel dashboard-activity">
      <header className="dashboard-panel-head">
        <h2>{t('dashboard_activity_time')} <WidgetInfo text={t('dashboard_activity_hint')} /></h2>
        <div className="dashboard-panel-actions heat-key" aria-hidden="true">
          <span>0</span>
          {Array.from({ length: 5 }, (_, index) => <i key={index} style={{ background: `var(--heat-${index})` }} />)}
          <span>{max}</span>
        </div>
      </header>
      <div className="activity-map">
        <span />
        {weekdays.map(day => <span key={day.getDay()} className="activity-weekday">{shortDay.format(day)}</span>)}
        {timeBands.map((band, row) => (
          <div className="activity-band" key={band}>
            <span className="activity-hour">{band}</span>
            {counts.slice(row * 7, row * 7 + 7).map((count, day) => {
              const index = row * 7 + day
              const intensity = count > 0 ? Math.ceil(count / max * 4) : 0
              return (
                <button type="button" key={day} className="activity-cell" data-hot={hot === index || undefined}
                  aria-label={`${cellName(index)} · ${count} ${t('dashboard_record_count')}`}
                  style={{ '--cell-color': `var(--heat-${intensity})`, '--cell-delay': `${index * 14}ms` } as CSSProperties}
                  onFocus={() => setHot(index)} onBlur={() => setHot(null)}
                  onPointerEnter={() => setHot(index)} onPointerLeave={() => setHot(null)} onClick={() => setHot(index)}>
                  <i aria-hidden="true" />
                  {hot === index && (
                    <span className="activity-tooltip" aria-hidden="true">
                      <b>{cellName(index)}</b>
                      <span>{t('dashboard_record_count')} · {count}</span>
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        ))}
      </div>
    </section>
  )
}

export function OperationDonut({ counts, title, hint, detail }: {
  counts: readonly { type: ProfitType; count: number }[]
  title: string
  hint?: string
  detail?: ReactNode
}) {
  const t = useT()
  const labels = useProfitLabels()
  const [hovered, setHovered] = useState<ProfitType | null>(null)
  const [picked, setPicked] = useState<ProfitType | null>(null)
  const total = counts.reduce((sum, value) => sum + value.count, 0)
  const active = hovered ?? picked
  const current = counts.find(item => item.type === active) ?? counts[0]
  let offset = 0
  const segments = counts.map(({ type, count }, index) => {
    const length = total > 0 ? count / total * 100 : 0
    const segment = { type, count, length, offset, color: seriesColors[index] }
    offset += length
    return segment
  })

  return (
    <section className="dashboard-panel dashboard-distribution">
      <header className="dashboard-panel-head">
        <h2>{title} {hint && <WidgetInfo text={hint} />}</h2>
      </header>
      <div className="distribution-body">
        <div className="distribution-details">
          <strong className="distribution-total"><NumberFlow value={total} /></strong>
          {detail}
          {counts.length === 0 ? (
            <p className="distribution-empty">{t('no_data')}</p>
          ) : (
            <div className="distribution-legend">
              {segments.map(({ type, count, color }) => (
                <button type="button" key={type} aria-pressed={picked === type} data-dim={active !== null && active !== type || undefined}
                  onFocus={() => setHovered(type)} onBlur={() => setHovered(null)}
                  onPointerEnter={() => setHovered(type)} onPointerLeave={() => setHovered(null)}
                  onClick={() => setPicked(value => value === type ? null : type)}>
                  <i aria-hidden="true" style={{ background: color }} />
                  <span>{labels[type]}</span><strong><NumberFlow value={count} /></strong>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="distribution-ring" aria-hidden="true">
          <svg viewBox="0 0 168 168">
            <circle cx={84} cy={84} r={65} className="distribution-track" />
            {segments.map(({ type, length, offset: start, color }) => (
              <motion.circle key={type} cx={84} cy={84} r={65} pathLength={100} stroke={color}
                className="distribution-segment"
                initial={{ strokeDasharray: '0 100' }}
                animate={{ strokeDasharray: `${Math.max(0, length - (segments.length > 1 ? .75 : 0))} 100`, strokeDashoffset: -start,
                  opacity: active === null || active === type ? 1 : .27 }}
                transition={{ duration: .76, ease: [0.2, .8, .2, 1] }}
              />
            ))}
          </svg>
          <div className="distribution-center">
            <strong><NumberFlow value={current && total ? Math.round(current.count / total * 100) : 0} suffix="%" /></strong>
            <span>{current ? labels[current.type] : t('dashboard_all_types')}</span>
          </div>
        </div>
      </div>
    </section>
  )
}
