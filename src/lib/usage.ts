import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { activeSpan, type Device, type Span } from './workTime'

function detectDevice(): Device {
  const ua = navigator.userAgent
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)
    || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'tablet'
  return /Mobi|Android|iPhone|iPod/i.test(ua) ? 'mobile' : 'desktop'
}

const prefix = 'traffik_work_v3:'
const pending = new Map<string, Span>()
let current: Span | null = null
let recent: Span[] = []
let syncing = false
let failed = false
let storageFailed = false
let cleanup: (() => void) | undefined

function seal() {
  if (!current) return
  const key = prefix + crypto.randomUUID()
  pending.set(key,current)
  try { localStorage.setItem(key,JSON.stringify(current)) }
  catch { storageFailed = true }
  current = null
}

function restore() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix)) continue
      try {
        const row = JSON.parse(localStorage.getItem(key) ?? 'null')
        if (Array.isArray(row) && row.length === 3 && Number.isSafeInteger(row[0]) &&
          Number.isSafeInteger(row[1]) && row[0] < row[1] && row[1]-row[0] <= 300000 &&
          ['desktop','mobile','tablet'].includes(row[2])) {
          if (row[0] < Date.now()-89*86400000) localStorage.removeItem(key)
          else pending.set(key,row as Span)
        }
      } catch { storageFailed = true }
    }
  } catch { storageFailed = true }
}

async function flush() {
  seal()
  if (syncing || !pending.size) return
  syncing = true
  try {
    while (pending.size) {
      const device = pending.values().next().value![2]
      const entries = [...pending].filter(([,s]) => s[2] === device).slice(0,128)
      const { error } = await supabase.rpc('work_record', {
        device, batch: entries.map(([,s]) => s.slice(0,2))
      })
      if (error) throw error
      for (const [key,s] of entries) {
        recent.push(s)
        pending.delete(key)
        try { localStorage.removeItem(key) } catch { storageFailed = true }
      }
      recent = recent.filter(s => s[1] > Date.now()-120000)
      failed = false
    }
  } catch { failed = true }
  finally { syncing = false }
}

export function startUsageTracking() {
  if (cleanup) return
  restore()
  void flush()
  const device = detectDevice()
  let input = Date.now()
  let last = input
  let visible = document.visibilityState === 'visible' && document.hasFocus()
  function tick() {
    const now = Date.now()
    const span = visible && activeSpan(last, now, input, device)
    if (span) {
      if (current && current[1] === last && now-current[0] <= 300000) current[1] = span[1]
      else { seal(); current = span }
    }
    last = now
  }
  function pause() {
    tick()
    visible = false
    void flush()
  }
  function resume() {
    if (document.visibilityState !== 'visible' || !document.hasFocus()) return pause()
    if (!visible) last = input = Date.now()
    visible = true
  }
  function interact() {
    if (!visible) resume()
    if (visible) {
      if (Date.now()-input >= 300000) tick()
      input = Date.now()
    }
  }
  const controller = new AbortController()
  const options = { signal: controller.signal, passive: true, capture: true }
  for (const name of ['pointerdown','pointermove','keydown','touchstart','scroll','wheel'])
    window.addEventListener(name,interact,options)
  document.addEventListener('visibilitychange',resume,options)
  for (const name of ['focus','pageshow']) window.addEventListener(name,resume,{ ...options, capture:false })
  for (const name of ['blur','pagehide']) window.addEventListener(name,pause,{ ...options, capture:false })
  window.addEventListener('online',flush,options)
  const tickId = window.setInterval(tick,1000)
  const syncId = window.setInterval(flush,15000)
  cleanup = () => {
    controller.abort()
    clearInterval(tickId)
    clearInterval(syncId)
    pause()
  }
}

export function stopUsageTracking() {
  cleanup?.()
  cleanup = undefined
}

type Snapshot = { rows: Span[], started: number | null, server: number }

export function useUsage(lo: number, hi: number) {
  const [snapshot,setSnapshot] = useState<Snapshot>()
  const [now,setNow] = useState(Date.now)
  const [offline,setOffline] = useState(false)
  const [busy,setBusy] = useState(false)
  const [revision,refresh] = useState(0)
  useEffect(() => {
    let live = true
    let reading = false
    async function load() {
      if (reading || document.hidden) return
      reading = true
      try {
        const {data,error} = await supabase.rpc('work_history',{lo,hi})
        if (error || !data) throw error
        if (live) {
          setSnapshot(data)
          setOffline(false)
        }
      } catch { if (live) setOffline(true) }
      finally { reading = false }
    }
    void load()
    const clock = window.setInterval(() => setNow(Date.now()),1000)
    const poll = window.setInterval(load,15000)
    document.addEventListener('visibilitychange',load)
    window.addEventListener('online',load)
    return () => {
      live = false
      clearInterval(clock)
      clearInterval(poll)
      document.removeEventListener('visibilitychange',load)
      window.removeEventListener('online',load)
    }
  },[lo,hi,revision])

  async function toggle() {
    if (!snapshot || busy) return
    setBusy(true)
    try {
      const {data,error} = await supabase.rpc('work_timer',{expected:snapshot.started})
      if (error) throw error
      setSnapshot(prev => prev && ({ ...prev, started:data }))
      refresh(n => n+1)
    } catch { setOffline(true) }
    finally { setBusy(false) }
  }

  const rows = [...(snapshot?.rows ?? []), ...recent, ...pending.values()]
  if (current) rows.push(current)
  const started = snapshot?.started ?? null
  if (started !== null && started < now) rows.push([started,now,'timer'])
  return { rows, started, now, toggle, busy: busy || !snapshot, error: offline || failed || storageFailed }
}
