import { Delta, MiniSpark, seriesColors, usdFormat } from '@/components/DashboardCharts'
import { WorkspacePageHeading } from '@/components/WorkspaceNavigation'
﻿import { SegmentedControl } from '@/components/SegmentedControl'
import { useMemo, useState } from 'react'
import { Trophy, Star, Flame, Timer } from 'lucide-react'
import { useStore } from '@/store'
import { rubToUsd, usdToUah, fmtUsd, fmtUah, ProfitType, getLevelInfo } from '@/types'
import { useNavigate } from 'react-router-dom'
import { INTL_LOCALE, useLang, useProfitLabels, useT } from '@/i18n'
import {
  AreaChart, Area, Grid, XAxis, ChartTooltip,
  HeatmapChart, HeatmapCells, HeatmapXAxis, HeatmapYAxis, HeatmapTooltip, HeatmapLegend,
  HeatmapInteractionProvider, HeatmapInteractionBoundary,
  BarChart, Bar, BarXAxis,
  Legend, LegendItem, LegendMarker, LegendLabel, LegendProgress, useLegendItem,
  RingChart, Ring, RingCenter,
} from '@/components/charts'
import { useYScale } from '@/components/charts/chart-context'
import type { HeatmapColumn } from '@/components/charts/heatmap'
import { ScreenTimeCard } from '@/components/ScreenTimeCard'
import { WorkerRankBadge } from '@/components/WorkerRankBadge'
import { startOf, localDayKey } from '@/lib/dates'

const compactUsd = new Intl.NumberFormat('en-US', { ...usdFormat, notation: 'compact', maximumFractionDigits: 1 })

function IncomeAxis() {
  const y = useYScale()
  return (
    <g aria-hidden="true" fill="var(--chart-label)" textAnchor="end" fontSize={11}>
      {y.ticks(4).map(value => <text x={-9} y={y(value)} dy=".35em" key={value}>{compactUsd.format(value)}</text>)}
    </g>
  )
}

// Gradient for the monthly bars (hoisted into the chart <defs>)
function MonthBarGradient() {
  return (
    <linearGradient id="monthBarGradient" x1="0%" x2="0%" y1="0%" y2="100%">
      <stop offset="0%" stopColor="var(--chart-line-secondary)" />
      <stop offset="100%" stopColor="var(--chart-line-primary)" />
    </linearGradient>
  )
}
MonthBarGradient.displayName = 'MonthBarGradient'

// One color per profit type for the breakdown legend
const TYPE_COLORS: Record<ProfitType, string> = {
  oplata: seriesColors[0],
  perevod: seriesColors[1],
  iks: seriesColors[2],
  vozvrat: seriesColors[3],
  vozvrat_yurist: seriesColors[4],
}

// Legend row for "Breakdown by type"
function BreakdownLegendRow() {
  const { item, percentage } = useLegendItem()
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2">
          <LegendMarker />
          <LegendLabel className="text-xs text-text" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-[10px] font-semibold text-text-muted">{percentage.toFixed(0)}%</span>
          <span className="text-xs font-bold text-accent-light">{fmtUsd(item.value)}</span>
        </div>
      </div>
      <LegendProgress height="h-1.5" />
    </div>
  )
}

// Legend row for "Worker ranking"
function WorkerRankLegendRow({ usdToUahRate }: { usdToUahRate: number }) {
  const { item, index } = useLegendItem()
  const navigate = useNavigate()
  return (
    <button
      onClick={() => item.id && navigate(`/workers/${item.id}`)}
      className="flex items-center gap-3 text-left w-full"
    >
      <span className={`w-7 shrink-0 text-center text-sm font-bold tabular-nums ${index === 0 ? 'text-warning' : 'text-text-muted'}`}>
        {index + 1}
      </span>
      <WorkerRankBadge totalUah={usdToUah(item.value, usdToUahRate)} />
      <div className="flex-1">
        <div className="flex justify-between items-baseline">
          <span className="text-sm text-text font-medium">{item.label}</span>
          <div className="text-right">
            <span className="text-sm font-bold text-accent-light">{fmtUsd(item.value)}</span>
            {item.subtext && <span className="text-text-muted text-[10px] ml-1.5">({item.subtext})</span>}
          </div>
        </div>
        <LegendProgress height="h-1" trackClassName="mt-1" />
      </div>
    </button>
  )
}

// Legend row for the daily-goal ring (Today / До цели)
function RingLegendRow() {
  const { item, percentage } = useLegendItem()
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <LegendMarker />
        <LegendLabel className="text-xs text-text" />
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-xs font-bold text-text">{fmtUsd(item.value)}</span>
        <span className="text-[10px] font-semibold text-text-muted">{percentage.toFixed(0)}%</span>
      </div>
    </div>
  )
}

// ── Main Stats Page ──────────────────────────────────────────────────────────
export default function Stats() {
  const t = useT()
  const lang = useLang()
  const locale = INTL_LOCALE[lang]
  const profitLabels = useProfitLabels()
  const { profits, workers, anketas, profile, sessions, clearSessions, workerTime, workerBaseline } = useStore()
  const navigate = useNavigate()
  const { rubToUsd: r2u, usdToUah: u2ua } = profile.settings
  const [isMobile] = useState(() => window.matchMedia("(max-width: 767px)").matches)
  const heatmapBinSize = isMobile ? 16 : 0

  const totalRub = profits.reduce((s, p) => s + p.myShare, 0)
  const totalUsd = rubToUsd(totalRub, r2u)
  const totalUah = usdToUah(totalUsd, u2ua)
  const avgUsd = profits.length > 0 ? totalUsd / profits.length : 0
  const levelInfo = getLevelInfo(totalUah)
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)

  // ── Per-worker time → money insights ─────────────────────────────────
  const workerEarn = (w: { id: string; totalProfit: number }) => {
    const ms = workerTime[w.id] ?? 0
    const base = workerBaseline[w.id]
    const earned = base !== undefined ? Math.max(0, w.totalProfit - base) : 0
    const rate = ms > 0 ? rubToUsd(earned, r2u) / (ms / 3600000) : 0
    return { ms, earnedRub: earned, earnedUsd: rubToUsd(earned, r2u), rate }
  }
  const trackedWorkers = workers
    .map(w => ({ w, ...workerEarn(w) }))
    .filter(x => x.ms > 0 || x.earnedRub > 0)
    .sort((a, b) => b.earnedUsd - a.earnedUsd)

  const sessionTotalMs = Object.values(workerTime).reduce((s, x) => s + x, 0)
  const sessionProfitUsd = trackedWorkers.reduce((s, x) => s + x.earnedUsd, 0)
  const sessionRate = sessionTotalMs > 0 ? sessionProfitUsd / (sessionTotalMs / 3600000) : 0
  const fmtClock = (ms: number) => {
    const h = Math.floor(ms / 3600000); const m = Math.floor((ms % 3600000) / 60000)
    return h > 0 ? t('dur_hm')(h, m) : t('dur_m')(m)
  }

  // Daily goal ring — today earned vs a manageable daily target
  const todayStart = startOf('day').getTime()
  const todayRub = profits.filter(p => new Date(p.createdAt).getTime() >= todayStart).reduce((s, p) => s + p.myShare, 0)
  const todayUsd = rubToUsd(todayRub, r2u)
  const dailyTarget = Math.max(5, totalRub > 0 ? totalRub / 30 : 10)
  const dailyTargetUsd = rubToUsd(dailyTarget, r2u)
  const dayPct = Math.min(100, (todayUsd / dailyTargetUsd) * 100)
  const reachUsd = Math.max(0, dailyTargetUsd - todayUsd)
  const ringData = useMemo(() => [
    { label: t('stats_today'), value: todayUsd, color: 'var(--chart-line-primary)' },
    { label: t('stats_to_goal'), value: reachUsd, color: 'var(--ui-well)' },
  ], [todayUsd, reachUsd, lang])

  const profitByDay = useMemo(() => {
    const days = new Map<string, number>()
    for (const profit of profits) {
      const day = localDayKey(new Date(profit.createdAt))
      days.set(day, (days.get(day) ?? 0) + profit.myShare)
    }
    return days
  }, [profits])

  // Always the last 6 months, named in the active locale
  const monthlyData = useMemo(() => {
    const rows = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date()
      d.setDate(1)
      d.setMonth(d.getMonth() - i)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const rub = profits.filter(p => p.createdAt.startsWith(key)).reduce((s, p) => s + p.myShare, 0)
      rows.push({ name: d.toLocaleDateString(locale, { month: 'short' }), usd: rubToUsd(rub, r2u) })
    }
    return rows
  }, [profits, r2u, locale])

  // This month vs last
  const now = new Date()
  const thisKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const lastKey = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`
  const thisRub = profits.filter(p => p.createdAt.startsWith(thisKey)).reduce((s, p) => s + p.myShare, 0)
  const lastRub = profits.filter(p => p.createdAt.startsWith(lastKey)).reduce((s, p) => s + p.myShare, 0)
  const monthChange = lastRub > 0 ? ((thisRub - lastRub) / lastRub) * 100 : null

  // Daily line chart with range switcher (7 / 30 / 90 days, uk-UA)
  const [dailyRange, setDailyRange] = useState<7 | 30 | 90 | 365>(30)
  const [compare, setCompare] = useState(true)
  const dailyDays = dailyRange
  const dailyData = useMemo(() => {
    const days: { date: Date; label: string; usd: number; previous: number }[] = []
    for (let i = dailyDays - 1; i >= 0; i--) {
      const d = new Date()
      d.setHours(0, 0, 0, 0)
      d.setDate(d.getDate() - i)
      const rub = profitByDay.get(localDayKey(d)) ?? 0
      const previousDay = new Date(d)
      previousDay.setDate(previousDay.getDate() - dailyDays)
      const previous = profitByDay.get(localDayKey(previousDay)) ?? 0
      days.push({
        date: d,
        label: d.toLocaleDateString(locale, { day: 'numeric', month: 'short' }),
        usd: rubToUsd(rub, r2u),
        previous: rubToUsd(previous, r2u),
      })
    }
    // trailing moving average (7-day) — secondary "wave" layer
    const win = Math.min(7, days.length)
    return days.map((d, i) => {
      const from = Math.max(0, i - win + 1)
      const slice = days.slice(from, i + 1)
      const avg = slice.reduce((s, x) => s + x.usd, 0) / slice.length
      return { ...d, avg: Math.round(avg * 100) / 100 }
    })
  }, [profitByDay, r2u, dailyDays, locale])

  // Profit by type
  const byType = useMemo(() => {
    const map = new Map<ProfitType, number>()
    profits.forEach(p => map.set(p.type, (map.get(p.type) ?? 0) + p.myShare))
    const entries = Array.from(map.entries()).sort((a, b) => b[1] - a[1])
    const maxRub = Math.max(...entries.map(e => e[1]), 1)
    return entries.map(([type, rub]) => ({
      type, label: profitLabels[type],
      usd: rubToUsd(rub, r2u),
      pct: totalRub > 0 ? (rub / totalRub) * 100 : 0,
      barPct: (rub / maxRub) * 100,
    }))
  }, [profits, r2u, totalRub, lang])

  // Streak
  const streak = useMemo(() => {
    // Local day keys, matching Workers.tsx — see src/lib/dates.ts.
    const daySet = new Set(profits.map(p => localDayKey(new Date(p.createdAt))))
    const d = new Date(); d.setHours(0, 0, 0, 0)
    if (!daySet.has(localDayKey(d))) d.setDate(d.getDate() - 1)
    let count = 0
    while (daySet.has(localDayKey(d))) { count++; d.setDate(d.getDate() - 1) }
    return count
  }, [profits])

  // Best day
  const bestDay = useMemo(() => {
    const map = new Map<string, number>()
    profits.forEach(p => {
      const k = p.createdAt.slice(0, 10)
      map.set(k, (map.get(k) ?? 0) + p.myShare)
    })
    const entries = Array.from(map.entries()).sort((a, b) => b[1] - a[1])
    return entries[0]
      ? { date: new Date(entries[0][0]).toLocaleDateString(locale, { day: 'numeric', month: 'short' }), usd: rubToUsd(entries[0][1], r2u) }
      : null
  }, [profits, r2u, locale])

  // Heatmap — daily earnings, 26 weeks, Monday-first (GitHub style)
  const heatmapWeeks = 26
  const heatmapDayRub = useMemo(() => {
    const map = new Map<string, number>()
    profits.forEach(p => {
      const k = p.createdAt.slice(0, 10)
      map.set(k, (map.get(k) ?? 0) + p.myShare)
    })
    return map
  }, [profits])

  const heatmapData = useMemo<HeatmapColumn[]>(() => {
    const vals = Array.from(heatmapDayRub.values()).filter(v => v > 0).sort((a, b) => a - b)
    const q = (f: number) => vals.length ? vals[Math.min(vals.length - 1, Math.floor(f * vals.length))] : 0
    const t1 = q(0.25), t2 = q(0.5), t3 = q(0.75)
    const level = (rub: number) => rub <= 0 ? 0 : rub <= t1 ? 1 : rub <= t2 ? 2 : rub <= t3 ? 3 : 4

    const today = new Date(); today.setHours(0, 0, 0, 0)
    const daysSinceMonday = (today.getDay() + 6) % 7
    const start = new Date(today)
    start.setDate(start.getDate() - daysSinceMonday - (heatmapWeeks - 1) * 7)
    const cols: HeatmapColumn[] = []
    const cur = new Date(start)
    cur.setHours(0, 0, 0, 0)
    for (let w = 0; w < heatmapWeeks; w++) {
      const bins = []
      for (let d = 0; d < 7; d++) {
        const day = new Date(cur)
        const key = day.toISOString().slice(0, 10)
        bins.push({ bin: day.getDay(), count: level(heatmapDayRub.get(key) ?? 0), date: day })
        cur.setDate(cur.getDate() + 1)
      }
      cols.push({ bin: w, bins })
    }
    return cols
  }, [heatmapDayRub])

  const topWorkers = useMemo(() =>
    [...workers].sort((a, b) => b.totalProfit - a.totalProfit).filter(w => w.totalProfit > 0),
    [workers])

  const rangeStart = +dailyData[0].date
  const previousStart = new Date(dailyData[0].date)
  previousStart.setDate(previousStart.getDate() - dailyDays)
  const current = profits.filter(profit => Date.parse(profit.createdAt) >= rangeStart)
  const previous = profits.filter(profit => {
    const date = Date.parse(profit.createdAt)
    return date >= +previousStart && date < rangeStart
  })
  const periodUsd = dailyData.reduce((sum, day) => sum + day.usd, 0)
  const previousUsd = dailyData.reduce((sum, day) => sum + day.previous, 0)
  const currentAverage = current.length ? periodUsd / current.length : 0
  const previousAverage = previous.length ? previousUsd / previous.length : 0
  const change = (value: number, before: number) => before > 0 ? (value - before) / before * 100 : null
  const delta = change(periodUsd, previousUsd)
  const countByDay = new Map<string, number>()
  const membersByDay = new Map<string, Set<string>>()
  const profilesByDay = new Map<string, number>()
  for (const profit of current) {
    const day = localDayKey(new Date(profit.createdAt))
    countByDay.set(day, (countByDay.get(day) ?? 0) + 1)
    const members = membersByDay.get(day) ?? new Set()
    members.add(profit.workerId)
    membersByDay.set(day, members)
  }
  const newProfiles = anketas.filter(profile => Date.parse(profile.createdAt) >= rangeStart)
  const oldProfiles = anketas.filter(profile => Date.parse(profile.createdAt) >= +previousStart && Date.parse(profile.createdAt) < rangeStart)
  for (const profile of newProfiles) {
    const day = localDayKey(new Date(profile.createdAt))
    profilesByDay.set(day, (profilesByDay.get(day) ?? 0) + 1)
  }
  const series = dailyData.map(day => {
    const key = localDayKey(day.date)
    const count = countByDay.get(key) ?? 0
    return { usd: day.usd, count, average: count ? day.usd / count : 0, members: membersByDay.get(key)?.size ?? 0, profiles: profilesByDay.get(key) ?? 0 }
  })
  const activeMembers = new Set(current.map(profit => profit.workerId)).size
  const olderMembers = new Set(previous.map(profit => profit.workerId)).size
  const cards = [
    { key: 'usd', label: t('stats_earned'), value: fmtUsd(periodUsd), variation: delta, detail: fmtUah(usdToUah(periodUsd, u2ua)) },
    { key: 'count', label: t('stats_deals'), value: current.length, variation: change(current.length, previous.length), detail: t('stats_deals_each')(fmtUsd(currentAverage)) },
    { key: 'average', label: t('stats_average'), value: fmtUsd(currentAverage), variation: change(currentAverage, previousAverage), detail: fmtUah(usdToUah(currentAverage, u2ua)) },
    { key: 'members', label: t('stats_active_members'), value: activeMembers, variation: change(activeMembers, olderMembers), detail: t('workers_count')(workers.length) },
    { key: 'profiles', label: t('nav_profiles'), value: newProfiles.length, variation: change(newProfiles.length, oldProfiles.length), detail: t('stats_profiles_sub')(anketas.length) },
  ] as const
  const monthUsd = rubToUsd(thisRub, r2u)
  const lastMonthUsd = rubToUsd(lastRub, r2u)
  const monthSum = Math.max(0, monthUsd) + Math.max(0, lastMonthUsd)
  const monthShare = monthSum ? Math.max(0, monthUsd) / monthSum * 100 : 0

  return (
    <div className="design-wide pb-28 md:pb-9">
      <WorkspacePageHeading title={t('stats_title')} status={`${t('stat_all_time')} · ${fmtUsd(totalUsd)}`} />
      <div className="analytics-toolbar">
        <SegmentedControl label={t('stats_period')}
          options={([7, 30, 90, 365] as const).map(value => ({ value, label: value === 365 ? `12 ${t('stat_months_short')}` : t('range_days')(value) }))}
          value={dailyRange} onChange={setDailyRange} />
        <button type="button" role="switch" aria-checked={compare} className="analytics-compare" onClick={() => setCompare(value => !value)}>
          <span className="analytics-switch" aria-hidden="true" />
          {t('stats_compare_period')}
        </button>
      </div>

      <section className="stats-metrics stagger" aria-label={t('stats_overview')}>
        {cards.map(({ key, label, value, variation, detail }, index) => (
          <article key={key} className={index === 0 ? 'metric-tile metric-tile-featured' : 'metric-tile'}>
            <h2 className="metric-title">{label}</h2>
            <p className="metric-value">{value}</p>
            <p className="metric-detail stats-metric-copy">
              {compare && variation !== null ? <><Delta value={variation} /> {t('stats_compare_period')}</> : detail}
            </p>
            {series.some(point => point[key] !== 0) && <MiniSpark values={series.map(point => point[key])} stretch />}
          </article>
        ))}
      </section>

      <div className="analytics-grid">
        <section className="dashboard-panel analytics-chart-panel stats-span-8">
          <header className="analytics-chart-head">
            <div>
              <h2>{t('stats_revenue_time')}</h2>
              <div className="analytics-chart-value">
                <strong>{fmtUsd(periodUsd)}</strong>
                {compare && delta !== null && <Delta value={delta} />}
              </div>
              <p>{dailyData[0].label} — {dailyData[dailyData.length - 1].label}</p>
            </div>
            <div className="analytics-chart-key">
              <span>{t('stats_current_period')}</span>
              <span>{t(compare ? 'stats_previous_period' : 'stats_average_line')}</span>
            </div>
          </header>
          <AreaChart
            data={dailyData as unknown as Record<string, unknown>[]}
            key={dailyRange}
            margin={{ top: 12, right: 9, bottom: 19, left: 42 }}
            aspectRatio="7 / 2.65"
            animationDuration={1000}
          >
            <Grid horizontal numTicksRows={4} fadeHorizontal={false} strokeDasharray="0" />
            <IncomeAxis />
            <Area dataKey={compare ? 'previous' : 'avg'} stroke="var(--chart-line-secondary)" fill="var(--chart-scale-02)" strokeWidth={1.5} fillOpacity={0.25} fadeEdges={false} showLine />
            <Area dataKey="usd" fill="var(--chart-line-primary)" fillOpacity={0.24} strokeWidth={2} fadeEdges={false} showLine />
            <XAxis numTicks={dailyDays <= 7 ? 7 : 6} tickerHalfWidth={40} />
            <ChartTooltip showDatePill={false}
              rows={point => [
                { color: 'var(--chart-line-primary)', label: t('stats_earnings'), value: fmtUsd(typeof point.usd === 'number' ? point.usd : 0) },
                { color: 'var(--chart-line-secondary)', label: t(compare ? 'stats_previous_period' : 'stats_average_line'),
                  value: fmtUsd(Number(point[compare ? 'previous' : 'avg']) || 0) },
              ]}
            />
          </AreaChart>
        </section>
        <section className="dashboard-panel stats-span-4 stats-month-panel">
          <header className="dashboard-panel-head"><h2>{t('stats_monthly')}</h2></header>
          <div className="stats-month-amounts"><strong>{fmtUsd(monthUsd)}</strong><strong>{fmtUsd(lastMonthUsd)}</strong></div>
          <div className="stats-month-split" aria-hidden="true"><i style={{ width: `${monthShare}%` }} /></div>
          <div className="stats-month-row">
            <span>{t('stats_this_month')}</span><strong>{fmtUah(usdToUah(monthUsd, u2ua))}</strong>
          </div>
          <div className="stats-month-row">
            <span>{t('stats_last_month')}</span><strong>{fmtUah(usdToUah(lastMonthUsd, u2ua))}</strong>
          </div>
          {monthChange !== null && <div className="stats-month-note"><Delta value={monthChange} /> {t('dashboard_month_compare')}</div>}
        </section>
        <div className="stats-span-7 stats-grid-widget">
          {byType.length > 0 && (
            <div className="glass-light rounded-2xl p-5">
              <Legend
                title={t('stats_breakdown')}
                titleClassName="text-sm font-semibold text-text mb-3"
                className="gap-1"
                items={byType.map(t => ({
                  label: t.label,
                  value: t.usd,
                  maxValue: rubToUsd(totalRub, r2u),
                  color: TYPE_COLORS[t.type],
                }))}
              >
                <LegendItem>
                  <BreakdownLegendRow />
                </LegendItem>
              </Legend>
            </div>
          )}
        </div>
        <div className="stats-span-5 stats-grid-widget">
          <div className="glass-light rounded-2xl p-5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="shrink-0">
                <RingChart
                  data={ringData}
                  hoveredIndex={hoverIndex}
                  onHoverChange={setHoverIndex}
                  size={isMobile ? 126 : 164}
                  thickness={18}
                >
                  <Ring index={0} />
                  <Ring index={1} />
                  <RingCenter value={fmtUsd(todayUsd)} sub={Math.round(dayPct) + '%'} />
                </RingChart>
              </div>
              <Legend
                hoveredIndex={hoverIndex}
                onHoverChange={setHoverIndex}
                items={ringData.map(d => ({ label: d.label, value: d.value, maxValue: dailyTargetUsd, color: d.color }))}
                className="min-w-[120px] flex-1 gap-1"
              >
                <LegendItem>
                  <RingLegendRow />
                </LegendItem>
              </Legend>
            </div>
            <div className="mt-3 pt-3 border-t border-border/70 flex items-center justify-between gap-2 text-xs text-text-muted flex-wrap">
              <span>{t('stats_sessions_label')} <b className="text-text">{fmtClock(sessionTotalMs)}</b> · {t('stats_all_time')(sessions.length)}</span>
              <span>{t('stats_daily_target')(fmtUsd(dailyTargetUsd))}</span>
              {sessionRate > 0 && <span className="font-bold" style={{ color: 'var(--ui-accent)' }}>{t('per_hour')(fmtUsd(sessionRate))}</span>}
        </div>
      </div>
        </div>
        <div className="stats-span-7 stats-grid-widget">
          {topWorkers.length > 0 && (
            <div className="glass-light rounded-2xl p-4">
              <Legend
                title={t('stats_ranking')}
                titleClassName="text-sm font-semibold text-text mb-3"
                className="gap-1"
                items={topWorkers.map((w, i) => ({
                  label: w.name,
                  value: rubToUsd(w.totalProfit, r2u),
                  maxValue: rubToUsd(topWorkers[0].totalProfit, r2u),
                  color: i === 0 ? 'var(--chart-line-primary)' : 'var(--chart-line-secondary)',
                  id: w.id,
                  subtext: fmtUah(usdToUah(rubToUsd(w.totalProfit, r2u), u2ua)),
                }))}
              >
                <LegendItem className="hover:translate-x-1">
                  <WorkerRankLegendRow usdToUahRate={u2ua} />
                </LegendItem>
              </Legend>
            </div>
          )}
        </div>
        <div className="stats-span-5 stats-grid-widget">
          <ScreenTimeCard />

        </div>
        <div className="stats-span-7 stats-grid-widget">
          <div className="glass-light rounded-2xl p-5">
            <h3 className="text-sm font-semibold text-text mb-4">{t('stats_monthly')}</h3>
            <BarChart
              data={monthlyData}
              xDataKey="name"
              barGap={0.3}
              margin={{ top: 10, right: 10, bottom: 24, left: 10 }}
            >
              <MonthBarGradient />
              <Grid horizontal />
              <Bar dataKey="usd" fill="url(#monthBarGradient)" lineCap="round" />
              <BarXAxis />
              <ChartTooltip />
            </BarChart>
          </div>
        </div>
        <div className="stats-span-5 stats-grid-widget">
          <div className="glass-light rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Flame size={15} style={{ color: '#E5A860' }} />
                <h3 className="text-sm font-semibold text-text">{t('stats_activity')}</h3>
              </div>
              {streak > 0 && (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold" style={{ background: 'rgba(229,168,96,0.12)', color: '#E5A860' }}>
                  <Flame size={12} />
                  {t('days_count')(streak)}
                </div>
              )}
            </div>
            <HeatmapInteractionProvider>
              <HeatmapInteractionBoundary>
                {isMobile ? (
                  <div className="overflow-x-auto pb-1">
                    <HeatmapChart
                      data={heatmapData}
                      layout="fluid"
                      weekStartDay={1}
                      binSize={heatmapBinSize}
                      margin={{ top: 20, right: 4, bottom: 0, left: 26 }}
                    >
                      <HeatmapCells />
                      <HeatmapXAxis />
                      <HeatmapYAxis tickFilter="odd" />
                      <HeatmapTooltip
                        formatLabel={(_count, date) => {
                          const key = date.toISOString().slice(0, 10)
                          const rub = heatmapDayRub.get(key) ?? 0
                          return rub > 0
                            ? `${fmtUsd(rubToUsd(rub, r2u))} · ${fmtUah(usdToUah(rubToUsd(rub, r2u), u2ua))}`
                            : t('no_data')
                        }}
                      />
                    </HeatmapChart>
                  </div>
                ) : (
                  <HeatmapChart
                    data={heatmapData}
                    layout="fluid"
                    weekStartDay={1}
                    margin={{ top: 20, right: 4, bottom: 0, left: 26 }}
                  >
                    <HeatmapCells />
                    <HeatmapXAxis />
                    <HeatmapYAxis tickFilter="odd" />
                    <HeatmapTooltip
                      formatLabel={(_count, date) => {
                        const key = date.toISOString().slice(0, 10)
                        const rub = heatmapDayRub.get(key) ?? 0
                        return rub > 0
                          ? `${fmtUsd(rubToUsd(rub, r2u))} · ${fmtUah(usdToUah(rubToUsd(rub, r2u), u2ua))}`
                          : t('no_data')
                      }}
                    />
                  </HeatmapChart>
                )}
                <HeatmapLegend lessLabel={t('heat_less')} moreLabel={t('heat_more')} />
              </HeatmapInteractionBoundary>
            </HeatmapInteractionProvider>
          </div>
        </div>
        <div className="stats-span-5 stats-grid-widget">
          <div className="glass-light rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Star size={15} className="text-warning" />
                <span className="text-sm font-semibold text-text">{t('level_label')} {levelInfo.level}</span>
              </div>
              <span className="text-xs text-text-muted">{levelInfo.currentXp.toLocaleString()} / {levelInfo.neededXp.toLocaleString()} ₴</span>
            </div>
            <div className="h-2 bg-text/10 rounded-full overflow-hidden mb-2">
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${levelInfo.progress * 100}%`, background: 'var(--ui-accent)' }} />
            </div>
            <p className="text-text-muted text-xs">{Math.round(levelInfo.neededXp - levelInfo.currentXp).toLocaleString()} ₴ {t('level_to_next')(levelInfo.level + 1)}</p>
          </div>
        </div>
        <div className="stats-span-7 stats-grid-widget">
          {(bestDay || profits.length > 0) && (
            <div className="glass-light rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <Trophy size={14} className="text-warning" />
                <h3 className="text-sm font-semibold text-text">{t('stats_records')}</h3>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {bestDay && (
                  <div className="bg-text/5 rounded-xl p-3 hover:bg-text/10 transition-colors">
                    <p className="text-text-muted text-[10px] uppercase tracking-wide mb-1">{t('stats_best_day')}</p>
                    <p className="text-base font-bold text-text">{fmtUsd(bestDay.usd)}</p>
                    <p className="text-text-muted text-[10px]">{fmtUah(usdToUah(bestDay.usd, u2ua))}</p>
                    <p className="text-text-muted text-xs mt-0.5">{bestDay.date}</p>
                  </div>
                )}
                <div className="bg-text/5 rounded-xl p-3 hover:bg-text/10 transition-colors">
                  <p className="text-text-muted text-[10px] uppercase tracking-wide mb-1">{t('stats_avg_deal')}</p>
                  <p className="text-base font-bold text-text">{fmtUsd(avgUsd)}</p>
                  <p className="text-text-muted text-[10px]">{fmtUah(usdToUah(avgUsd, u2ua))}</p>
                  <p className="text-text-muted text-xs mt-0.5">{t('stats_deals_total')(profits.length)}</p>
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="stats-span-7 stats-grid-widget">
          {trackedWorkers.length > 0 && (
            <div className="glass-light rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <Timer size={14} className="text-accent-light" />
                <h3 className="text-sm font-semibold text-text">{t('stats_time_money')}</h3>
              </div>
              <div className="flex flex-col gap-3 stagger">
                {trackedWorkers.map(({ w, ms, earnedUsd, rate }) => {
                  const pct = sessionProfitUsd > 0 ? (earnedUsd / sessionProfitUsd) * 100 : 0
                  return (
                    <button key={w.id} onClick={() => navigate(`/workers/${w.id}`)} className="flex items-center gap-3 text-left w-full rounded-xl p-2 hover:bg-text/5 transition-all duration-200">
                      <WorkerRankBadge totalUah={usdToUah(rubToUsd(w.totalProfit, r2u), u2ua)} />
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-baseline mb-1">
                          <span className="text-sm text-text font-medium truncate">{w.name}</span>
                          <span className="text-xs text-text-muted whitespace-nowrap ml-2">{fmtClock(ms)}</span>
                        </div>
                        <div className="h-1.5 bg-text/10 rounded-full overflow-hidden">
                          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: 'var(--ui-accent)' }} />
                        </div>
                        <div className="flex justify-between items-baseline mt-1">
                          <span className="text-xs font-bold" style={{ color: 'var(--ui-accent)' }}>+{fmtUsd(earnedUsd)}</span>
                          {rate > 0 && <span className="text-[10px] text-text-muted">{t('per_hour')(fmtUsd(rate))}</span>}
                        </div>
                      </div>
                    </button>
                  )
                })}
                <button
                  onClick={clearSessions}
                  className="text-center text-[10px] text-text-muted hover:text-danger transition-colors"
                >
                  {t('clear_all')}
                </button>
              </div>
            </div>
          )}
        </div>
        <div className="stats-span-5 stats-grid-widget">
          {sessions.length > 0 && (
            <div className="glass-light rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Timer size={14} className="text-accent-light" />
                  <h3 className="text-sm font-semibold text-text">{t('stats_session_history')}</h3>
                </div>
                <button
                  onClick={clearSessions}
                  className="text-[10px] text-text-muted hover:text-danger transition-colors"
                >
                  {t('clear')}
                </button>
              </div>
              <div className="flex flex-col gap-2">
                {sessions.slice(0, 6).map(s => {
                  const usd = rubToUsd(s.profitDeltaRub, r2u)
                  const w = workers.find(x => x.id === s.workerId)
                  return (
                    <div key={s.id} className="flex items-center gap-3 bg-text/5 rounded-xl px-3 py-2">
                      {w ? (
                        <WorkerRankBadge totalUah={usdToUah(rubToUsd(w.totalProfit, r2u), u2ua)} />
                      ) : (
                        <Timer size={17} className="shrink-0 text-text-muted" aria-hidden="true" />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline gap-2">
                          <p className="text-xs font-medium text-text">{w ? w.name : ''}{w ? ' · ' : ''}{fmtClock(s.durationMs)}</p>
                        </div>
                        <p className="text-[10px] text-text-muted truncate">
                          {new Date(s.endedAt).toLocaleDateString(locale, { day: 'numeric', month: 'short' })}
                          {' · '}{new Date(s.endedAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                      {usd > 0 ? (
                        <span className="text-xs font-bold" style={{ color: 'var(--ui-accent)' }}>+{fmtUsd(usd)}</span>
                      ) : (
                        <span className="text-[10px] text-text-muted">—</span>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
