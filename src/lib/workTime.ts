export type Device = 'desktop' | 'mobile' | 'tablet'
export type Source = Device | 'timer'
export type Span = [number, number, Source]
const kyiv = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Kiev', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23'
})
export const dayKey = (time: number) => kyiv.format(time).slice(0, 10)
export const hourOf = (time: number) => Number(kyiv.format(time).slice(-2))
export const HOUR = 3600000

export function summarize(input: Span[], lo: number, hi: number) {
  const days = new Map<string, number[]>()
  const sources = new Map<Source, number>()
  const ends = new Map<Source, number>()
  let end = lo
  for (const [a,b,source] of [...input].sort((x,y) => x[0]-y[0])) {
    const stop = Math.min(b,hi)
    const start = Math.max(a,ends.get(source) ?? lo)
    if (start >= stop) continue
    sources.set(source,(sources.get(source) ?? 0)+stop-start)
    ends.set(source,stop)
    // Device subtotals can overlap. Only the union contributes to daily totals.
    for (let t = Math.max(start,end); t < stop;) {
      const next = Math.min(stop,(Math.floor(t/HOUR)+1)*HOUR)
      const key = dayKey(t)
      const hours = days.get(key) ?? Array<number>(24).fill(0)
      hours[hourOf(t)] += next-t
      days.set(key,hours)
      t = next
    }
    end = Math.max(end,stop)
  }
  return { days, sources }
}

export function activeSpan(last: number, now: number, input: number, device: Device): Span | null {
  const until = Math.min(now,input+300000)
  return now-last <= 5000 && until > last ? [last,until,device] : null
}
