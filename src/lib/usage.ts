import { useEffect, useMemo, useState } from 'react'
import { localDayKey } from '@/lib/dates'
import { supabase } from '@/lib/supabase'

export type DeviceKind = 'desktop' | 'mobile' | 'tablet'

export interface UsageDay {
  day: string
  device: DeviceKind
  hours: number[]
  totalMs: number
  visits: number
}

const LS_KEY = 'traffik_usage_v2'
const LEGACY_LS_KEY = 'traffik_usage_v1'
const HISTORY_DAYS = 30
const TICK_MS = 1_000
const MAX_TICK_MS = 5_000
const FLUSH_MS = 30_000
const NEW_VISIT_GAP_MS = 30 * 60_000
const HOUR_MS = 60 * 60_000

let device: DeviceKind | null = null
let started = false
let active = false
let lastTick = 0
let lastActiveAt = 0
let tickTimer = 0
let flushTimer = 0
let syncing = false
const history = new Map<string, UsageDay>()
const pending = new Set<string>()
const listeners = new Set<() => void>()

export function detectDevice(): DeviceKind {
  if (device) return device
  const ua = navigator.userAgent
  const touchPoints = navigator.maxTouchPoints ?? 0

  // iPadOS 13+ reports itself as a Mac; the touch points give it away.
  if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && touchPoints > 1)) return (device = 'tablet')
  if (/Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return (device = 'tablet')

  const uaData = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData
  if (typeof uaData?.mobile === 'boolean') return (device = uaData.mobile ? 'mobile' : 'desktop')

  if (/Mobi|Android|iPhone|iPod/i.test(ua)) return (device = 'mobile')

  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
  if (coarse) return (device = window.innerWidth >= 768 ? 'tablet' : 'mobile')

  return (device = 'desktop')
}

function firstDay(days: number, today: string): string {
  const [year, month, day] = today.split('-').map(Number)
  return localDayKey(new Date(year, month - 1, day - days + 1))
}

function rowKey(row: UsageDay) {
  return `${row.day}/${row.device}`
}

function count(value: unknown) {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
}

function normalizeDay(day: unknown, kind: unknown, rawHours: unknown, total: unknown, visits: unknown): UsageDay | null {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null
  if (kind !== 'desktop' && kind !== 'mobile' && kind !== 'tablet') return null
  const hours = Array.from({ length: 24 }, (_, hour) =>
    Array.isArray(rawHours) ? count(rawHours[hour]) : 0
  )
  return {
    day,
    device: kind,
    hours,
    totalMs: Math.max(count(total), hours.reduce((sum, ms) => sum + ms, 0)),
    visits: count(visits),
  }
}

function mergeDay(current: UsageDay | undefined, incoming: UsageDay): UsageDay {
  if (!current) return incoming
  // Both sides are snapshots of the same day/device, so adding them doubles
  // every minute already synced. Keep the largest cumulative value per hour.
  const hours = current.hours.map((ms, hour) => Math.max(ms, incoming.hours[hour]))
  return {
    ...current,
    hours,
    totalMs: Math.max(current.totalMs, incoming.totalMs, hours.reduce((sum, ms) => sum + ms, 0)),
    visits: Math.max(current.visits, incoming.visits),
  }
}

function mergeRows(remote: UsageDay[], local: UsageDay[]) {
  const rows = new Map(remote.map(row => [rowKey(row), row]))
  for (const row of local) {
    const key = rowKey(row)
    rows.set(key, mergeDay(rows.get(key), row))
  }
  return Array.from(rows.values())
}

function restoreHistory(today: string) {
  const from = firstDay(HISTORY_DAYS, today)
  try {
    const stored = JSON.parse(localStorage.getItem(LS_KEY) ?? 'null')
    const legacy = stored ? null : JSON.parse(localStorage.getItem(LEGACY_LS_KEY) ?? 'null')
    const rows = Array.isArray(stored?.rows) ? stored.rows : legacy ? [legacy] : []
    for (const record of rows) {
      const row = normalizeDay(record?.day, record?.device, record?.hours, record?.totalMs, record?.visits)
      if (!row || row.day < from || row.day > today) continue
      const key = rowKey(row)
      history.set(key, mergeDay(history.get(key), row))
    }
    const savedActivity = count(stored?.lastActiveAt)
    if (savedActivity <= Date.now()) lastActiveAt = Math.max(lastActiveAt, savedActivity)
  } catch {
    // Tracking stays available in memory when storage is disabled or damaged.
  }
}

function saveHistory(today: string) {
  const from = firstDay(HISTORY_DAYS, today)
  for (const [key, row] of history) {
    if (row.day < from) {
      history.delete(key)
      pending.delete(key)
    }
  }
  try {
    localStorage.setItem(LS_KEY, JSON.stringify({ rows: Array.from(history.values()), lastActiveAt }))
  } catch {
    // A blocked localStorage must not stop the in-memory clock.
  }
}

function changeDay(day: string, change: (row: UsageDay) => void) {
  const kind = detectDevice()
  const key = `${day}/${kind}`
  const current = history.get(key)
  const row = current
    ? { ...current, hours: [...current.hours] }
    : { day, device: kind, hours: Array<number>(24).fill(0), totalMs: 0, visits: 0 }
  change(row)
  history.set(key, row)
  pending.add(key)
}

function recordTime(from: number, now: number) {
  // Cap a delayed tick so system sleep cannot credit an unattended afternoon.
  let cursor = Math.max(from, now - MAX_TICK_MS)
  while (cursor < now) {
    const date = new Date(cursor)
    const withinHour = date.getMinutes() * 60_000 + date.getSeconds() * 1_000 + date.getMilliseconds()
    const end = Math.min(now, cursor + HOUR_MS - withinHour)
    changeDay(localDayKey(date), row => {
      row.hours[date.getHours()] += end - cursor
      row.totalMs += end - cursor
    })
    cursor = end
  }
}

function notify() {
  listeners.forEach(listener => listener())
}

async function fetchUsage(from: string): Promise<UsageDay[]> {
  const { data, error } = await supabase.from('usage_days').select('*').gte('day', from)
  if (error) throw error
  return (data ?? []).flatMap(r => {
    const row = normalizeDay(r.day, r.device, r.hours, r.total_ms, r.visits)
    return row ? [row] : []
  })
}

function scheduleFlush() {
  if (flushTimer || syncing || !pending.size) return
  flushTimer = window.setTimeout(() => { void flushNow() }, FLUSH_MS)
}

async function flushNow() {
  clearTimeout(flushTimer)
  flushTimer = 0
  if (syncing || !pending.size) return
  syncing = true

  try {
    const storedRows = await fetchUsage(firstDay(HISTORY_DAYS, localDayKey()))
    for (const row of storedRows) {
      const key = rowKey(row)
      if (pending.has(key)) history.set(key, mergeDay(history.get(key), row))
    }
    const snapshots = Array.from(pending).map(key => history.get(key)!)
    saveHistory(localDayKey())
    notify()
    const { error } = await supabase.from('usage_days').upsert(snapshots.map(row => ({
      day: row.day,
      device: row.device,
      hours: row.hours,
      total_ms: row.totalMs,
      visits: row.visits,
      updated_at: new Date().toISOString(),
    })), { onConflict: 'day,device' })
    if (error) throw error

    for (const row of snapshots) {
      const key = rowKey(row)
      if (history.get(key) === row) pending.delete(key)
    }
  } catch (error) {
    console.warn('Usage sync failed:', error)
  } finally {
    syncing = false
    if (started) scheduleFlush()
  }
}

function refreshTracking(visible = document.visibilityState === 'visible' && document.hasFocus()) {
  const now = Date.now()
  const today = localDayKey(new Date(now))

  if (active) recordTime(lastTick, now)
  if (!active && visible) {
    restoreHistory(today)
    if (!lastActiveAt || now - lastActiveAt >= NEW_VISIT_GAP_MS) {
      changeDay(today, row => { row.visits++ })
    }
  }
  if (active || visible) {
    lastActiveAt = now
    saveHistory(today)
    scheduleFlush()
    notify()
  }
  active = visible
  lastTick = now
}

function onVisibility() {
  if (document.visibilityState === 'visible') refreshTracking()
  else pauseTracking()
}

function resumeTracking() {
  refreshTracking()
}

function pauseTracking() {
  refreshTracking(false)
  void flushNow()
}

function onOnline() {
  void flushNow()
}

export function startUsageTracking() {
  if (started || typeof window === 'undefined') return
  started = true

  restoreHistory(localDayKey())
  for (const key of history.keys()) pending.add(key)
  refreshTracking()
  notify()

  tickTimer = window.setInterval(resumeTracking, TICK_MS)
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('focus', resumeTracking)
  window.addEventListener('blur', pauseTracking)
  window.addEventListener('pageshow', resumeTracking)
  window.addEventListener('pagehide', pauseTracking)
  window.addEventListener('online', onOnline)
  void flushNow()
}

export function stopUsageTracking() {
  if (!started) return
  started = false
  clearInterval(tickTimer)
  document.removeEventListener('visibilitychange', onVisibility)
  window.removeEventListener('focus', resumeTracking)
  window.removeEventListener('blur', pauseTracking)
  window.removeEventListener('pageshow', resumeTracking)
  window.removeEventListener('pagehide', pauseTracking)
  window.removeEventListener('online', onOnline)
  pauseTracking()
}

function subscribeUsage(fn: () => void) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

export interface UsageSummary {
  /** Active ms per hour of day, summed across every device and day in range. */
  byHour: number[]
  /** Devices that saw any time, biggest first. */
  byDevice: { device: DeviceKind; ms: number }[]
  totalMs: number
  visits: number
  /** Hour with the most time, or `null` when there is no data yet. */
  peakHour: number | null
}

export function aggregateUsage(rows: UsageDay[]): UsageSummary {
  const byHour = Array(24).fill(0)
  const perDevice = new Map<DeviceKind, number>()
  let totalMs = 0
  let visits = 0

  for (const row of rows) {
    for (let h = 0; h < 24; h++) byHour[h] += row.hours[h] ?? 0
    perDevice.set(row.device, (perDevice.get(row.device) ?? 0) + row.totalMs)
    totalMs += row.totalMs
    visits += row.visits
  }

  const byDevice = Array.from(perDevice.entries())
    .filter(([, ms]) => ms > 0)
    .map(([d, ms]) => ({ device: d, ms }))
    .sort((a, b) => b.ms - a.ms)

  const peak = byHour.reduce((best, ms, h) => (ms > byHour[best] ? h : best), 0)

  return { byHour, byDevice, totalMs, visits, peakHour: byHour[peak] > 0 ? peak : null }
}

export function useUsage(days: number) {
  const [remote, setRemote] = useState<UsageDay[]>([])
  const [local, setLocal] = useState(() => Array.from(history.values()))
  const [loading, setLoading] = useState(true)
  const today = localDayKey()
  const from = firstDay(days, today)

  useEffect(() => {
    const update = () => setLocal(Array.from(history.values()))
    const unsubscribe = subscribeUsage(update)
    update()
    return unsubscribe
  }, [])

  useEffect(() => {
    let alive = true
    setLoading(true)
    const load = () => {
      fetchUsage(firstDay(HISTORY_DAYS, today))
        .then(rows => { if (alive) setRemote(rows) })
        .catch(error => { if (alive) console.warn('Usage history unavailable:', error) })
        .finally(() => { if (alive) setLoading(false) })
    }
    load()
    window.addEventListener('online', load)
    return () => {
      alive = false
      window.removeEventListener('online', load)
    }
  }, [today])

  const rows = useMemo(() =>
    mergeRows(remote, local).filter(row => row.day >= from && row.day <= today),
    [remote, local, from, today]
  )
  return { rows, loading }
}
