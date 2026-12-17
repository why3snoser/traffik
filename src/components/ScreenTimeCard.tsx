import { useState } from 'react'
import { ChevronLeft, ChevronRight, Play, Square } from 'lucide-react'
import { INTL_LOCALE, useLang, useT } from '@/i18n'
import { useUsage } from '@/lib/usage'
import { dayKey, HOUR, summarize } from '@/lib/workTime'

const labels = {
  en: ['Work time','Background timer','Start','Stop','Last 7 days','Month','Sync unavailable. Totals may be incomplete.','Overlapping time counts once','Hours'],
  ru: ['Время работы','Фоновый таймер','Старт','Стоп','За 7 дней','За месяц','Нет синхронизации. Данные могут быть неполными.','Совпадающее время учтено один раз','Часы'],
  uk: ['Час роботи','Фоновий таймер','Старт','Стоп','За 7 днів','За місяць','Немає синхронізації. Дані можуть бути неповними.','Збіги часу враховано один раз','Години'],
}
const colors = ['#fa695c','#ffa653','#f5d065','#34c18f','#85f8bb']
const sum = (items: number[]) => items.reduce((a,b) => a+b,0)
const iso = (time: number) => new Date(time).toISOString().slice(0,10)
const day = HOUR*24

export function ScreenTimeCard() {
  const lang = useLang()
  const locale = INTL_LOCALE[lang]
  const t = useT()
  const l = labels[lang]
  const today = dayKey(Date.now())
  const [view,setView] = useState('')
  const [selected,setSelected] = useState('')
  const month = view || today.slice(0,7)
  const first = Date.parse(month+'-01')
  const shift = (n: number) => Date.UTC(new Date(first).getUTCFullYear(),new Date(first).getUTCMonth()+n,1)
  const next = shift(1)
  const lo = first-8*day
  const hi = next+day
  const {rows,started,now,toggle,busy,error} = useUsage(lo,hi)
  const {days} = summarize(rows,lo,hi)
  const dates = Array.from({length:(next-first)/day},(_,i) => iso(first+i*day))
  const total = (key:string) => sum(days.get(key) ?? [])
  const currentMonth = today.startsWith(month)
  const key = selected || (currentMonth ? today : dates[dates.length-1])
  const hours = days.get(key) ?? Array<number>(24).fill(0)
  const week = sum(Array.from({length:7},(_,i) => total(iso(Date.parse(key)-i*day))))
  const duration = (ms:number) => {
    const h = Math.floor(ms/HOUR)
    const m = Math.floor(ms/60000)%60
    return h ? t('dur_hm')(h,m) : m ? t('dur_m')(m) : t('dur_s')(Math.floor(ms/1000))
  }
  const label = (date:number, options:Intl.DateTimeFormatOptions) =>
    new Date(date).toLocaleDateString(locale,{ ...options,timeZone:'UTC' })
  function move(n:number) {
    const target = iso(shift(n)).slice(0,7)
    setView(today.startsWith(target) ? '' : target)
    setSelected('')
  }
  const running = started !== null
  const deviceLabels = {desktop:t('device_desktop'),mobile:t('device_mobile'),tablet:t('device_tablet'),timer:l[1]}
  const breakdown = Object.entries(deviceLabels).map(([source,name]) => ({
    name, ms:sum(summarize(rows.filter(r => r[2]===source),lo,hi).days.get(key) ?? [])
  })).filter(item => item.ms)
  return (
    <section className="glass-light rounded-2xl p-4 mb-5">
      <h3 className="text-sm font-semibold mb-3">{l[0]}</h3>
      <div className="grid gap-5 md:grid-cols-2 items-center">
        <div className="rounded-2xl p-3 text-white w-full max-w-sm mx-auto" style={{background:'linear-gradient(145deg,#252429,#121215)'}}>
          <div className="flex items-center justify-between mb-2 text-sm font-bold capitalize">
            <button className="p-2" aria-label={iso(shift(-1)).slice(0,7)} onClick={() => move(-1)}><ChevronLeft size={16}/></button>
            {label(first,{month:'long',year:'numeric'})}
            <button className="p-2 disabled:opacity-25" aria-label={iso(next).slice(0,7)} disabled={currentMonth} onClick={() => move(1)}><ChevronRight size={16}/></button>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {dates.map((date,i) => {
              const ms = total(date)
              const color = ms ? colors[Math.min(4,Math.floor(ms/(2*HOUR)))] : '#ffffff0c'
              const title = date+' · '+(ms ? duration(ms) : t('no_data'))
              return <button key={date} title={title} aria-label={title} aria-pressed={key===date}
                disabled={date>today} onClick={() => setSelected(date)}
                className="aspect-square rounded-lg font-semibold text-xs transition-colors disabled:opacity-40"
                style={{background:color,color:ms?'#17171b':'#aaa',outline:key===date?'2px solid white':undefined,outlineOffset:-2}}>
                {i+1}
              </button>
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-3 text-[10px] text-white/70">
            {l[8]}
            {colors.map((color,i) => <span key={color} className="flex items-center gap-1">
              <i className="w-2 h-2 rounded-full" style={{background:color}}/>{i*2}{i===4?'+':''}
            </span>)}
            <span>· {t('no_data')}</span>
          </div>
        </div>
        <div className="min-w-0">
          <div className="flex justify-between items-center gap-2 mb-4 rounded-xl bg-text/5 p-3">
            <div className="text-xs font-semibold">{l[1]}
              {running && <div className="tabular-nums text-emerald-400 mt-1">{duration(Math.max(0,now-started))}</div>}
            </div>
            <button disabled={busy} onClick={toggle} aria-pressed={running}
              className="flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50"
              style={{background:running?colors[0]:colors[4],color:'#151519'}}>
              {running?<Square size={12}/>:<Play size={12}/>}{running?l[3]:l[2]}
            </button>
          </div>
          {error && <p role="status" className="text-xs text-amber-500 mb-3">{l[6]}</p>}
          <div className="flex justify-between gap-2 mb-4">
            {[key===today?t('range_today'):label(Date.parse(key),{day:'numeric',month:'short'}),l[4],l[5]].map((name,i) =>
              <div key={i} className="text-[11px] text-text-muted">{name}
                <div className="text-text font-bold text-sm tabular-nums">{duration([sum(hours),week,sum(dates.map(total))][i])}</div>
              </div>)}
          </div>
          <div className="flex items-end gap-1 h-16">
            {hours.map((ms,h) => <div className="flex-1 rounded-sm bg-accent" key={h}
              title={h+':00 · '+duration(ms)} style={{height:Math.max(3,100*ms/Math.max(HOUR,...hours))+'%',opacity:ms?1:0.15}}/>)}
          </div>
          <div className="flex justify-between text-[10px] text-text-muted mb-3">{['00','06','12','18','23'].map(h=><span key={h}>{h}</span>)}</div>
          {breakdown.map(({name,ms})=><div key={name} className="flex justify-between text-xs py-1"><span>{name}</span><b>{duration(ms)}</b></div>)}
          {breakdown.length>1 && <p className="text-[10px] text-text-muted mt-1">{l[7]}</p>}
        </div>
      </div>
    </section>
  )
}
