import { useState } from 'react'
import { ChevronLeft, ChevronRight, Play, Square } from 'lucide-react'
import { INTL_LOCALE, useLang, useT } from '@/i18n'
import { useUsage } from '@/lib/usage'
import { dayKey, HOUR, summarize } from '@/lib/workTime'

const labels = {
  en: ['Work time','Manual timer','Start','Stop','Last 7 days','Month','Sync unavailable. Totals may be incomplete.','Overlapping time counts once','Runs even after you close the site, until you press Stop.'],
  ru: ['Время работы','Ручной таймер','Старт','Стоп','За 7 дней','За месяц','Нет синхронизации. Данные могут быть неполными.','Совпадающее время учтено один раз','Считает время даже после закрытия сайта, пока не нажмёшь «Стоп».'],
  uk: ['Час роботи','Ручний таймер','Старт','Стоп','За 7 днів','За місяць','Немає синхронізації. Дані можуть бути неповними.','Збіги часу враховано один раз','Рахує час навіть після закриття сайту, доки не натиснеш «Стоп».'],
}
const levels = [
  { from: 0, label: '<4', color: '#c98279', tint: 38 },
  { from: 4, label: '4', color: '#b3a799', tint: 32 },
  { from: 5, label: '5–6', color: '#93ad97', tint: 42 },
  { from: 7, label: '7', color: '#65a28b', tint: 54 },
  { from: 8, label: '8+', color: '#329477', tint: 66 },
] as const
const feedback = {
  en: ['Short day', 'Steady', 'Good', 'Great', 'Excellent'],
  uk: ['Короткий день', 'Нормально', 'Добре', 'Супер', 'Чудово'],
  ru: ['Короткий день', 'Нормально', 'Хорошо', 'Супер', 'Отлично'],
}
const levelFor = (ms: number) => levels.reduce((index, level, i) => ms >= level.from * HOUR ? i : index, 0)

const sum = (items: number[]) => items.reduce((a,b) => a+b,0)
const iso = (time: number) => new Date(time).toISOString().slice(0,10)
const day = HOUR*24

export function ScreenTimeCard() {
  const lang = useLang()
  const locale = INTL_LOCALE[lang]
  const t = useT()
  const l = labels[lang]
  const [showTimer,setShowTimer] = useState(false)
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
  const unit = {en:'h',ru:'ч',uk:'год'}[lang]
  const selectedMs = sum(hours)
  const selectedLevel = levelFor(selectedMs)
  const metrics = [
    [key===today ? t('range_today') : label(Date.parse(key),{day:'numeric',month:'short'}),duration(selectedMs)],
    [l[4],duration(week)],
    [l[5],duration(sum(dates.map(total)))],
  ]
  return (
    <section className="dashboard-panel mb-4">
      <div className="grid gap-5 md:grid-cols-[minmax(240px,272px)_1fr] md:gap-6 items-center">
        <div className="w-full max-w-[272px] mx-auto">
          <div className="flex items-center justify-between mb-1 text-sm font-semibold capitalize">
            <button className="p-2 rounded-lg hover:bg-[var(--ui-well)]" aria-label={iso(shift(-1)).slice(0,7)} onClick={() => move(-1)}><ChevronLeft size={16}/></button>
            {label(first,{month:'long',year:'numeric'})}
            <button className="p-2 rounded-lg hover:bg-[var(--ui-well)] disabled:opacity-25" aria-label={iso(next).slice(0,7)} disabled={currentMonth} onClick={() => move(1)}><ChevronRight size={16}/></button>
          </div>
          <div key={month} className="grid grid-cols-7 gap-1">
            {dates.map((date,i) => {
              const ms = total(date)
              const level = levelFor(ms)
              const title = date+' · '+(ms ? duration(ms)+' · '+feedback[lang][level] : t('no_data'))
              return <button key={date} title={title} aria-label={title} aria-pressed={key===date}
                disabled={date>today} onClick={() => setSelected(date)}
                className="relative aspect-square rounded-lg font-semibold text-xs transition-colors disabled:opacity-40 enabled:hover:brightness-110"
                style={{background:'var(--ui-well)',color:ms?'var(--ui-text)':'var(--ui-muted)',
                  outline:key===date ? '1px solid var(--ui-text)' : undefined,outlineOffset:1}}>
                {ms>0 && <span aria-hidden className="absolute inset-0 rounded-[inherit] motion-safe:animate-[dashboard-enter_.32s_ease-out_backwards]"
                  style={{background: `color-mix(in srgb, ${levels[level].color} ${levels[level].tint}%, transparent)`, animationDelay: Math.min(i, 8)*24+'ms'}}/>}
                <span className="relative">{i+1}</span>
              </button>
            })}
          </div>
          <div className="grid grid-cols-3 gap-x-1 gap-y-1.5 mt-3 text-[11px] text-text-muted">
            {levels.map(({ color, label }, i) => (
              <span key={label} title={feedback[lang][i]} className="flex items-center gap-1.5">
                <i className="size-2 rounded-full" style={{background:color}}/>
                {label} {unit}
              </span>
            ))}
            <span className="flex items-center gap-1.5">
              <i className="size-2 rounded-full bg-[var(--ui-line-strong)]"/>{t('no_data')}
            </span>
          </div>
        </div>
        <div className="min-w-0">
          <header className="dashboard-panel-head flex-wrap">
            <h2>{l[0]}</h2>
            {selectedMs > 0 && <span className="inline-flex items-center gap-1.5 text-xs text-text-muted max-[374px]:order-last max-[374px]:basis-full">
              <i className="size-2 rounded-full" style={{ background: levels[selectedLevel].color }} />
              {feedback[lang][selectedLevel]}
            </span>}
            <button className="ml-auto flex gap-1.5 items-center text-xs text-text-muted hover:text-text py-1.5"
              aria-expanded={showTimer} onClick={() => setShowTimer(!showTimer)}>
              <span className={'rounded-full w-2 h-2 '+(running?'bg-emerald-400':'bg-[var(--ui-line-strong)]')}/>
              {l[1]} {running && duration(Math.max(0,now-started))}
              <ChevronRight size={13} className={showTimer?'rotate-90':''}/>
            </button>
          </header>
          {showTimer && <div className="flex items-center gap-3 mb-4 text-xs text-text-muted">
            <p className="flex-1">{l[8]}</p>
            <button disabled={busy} onClick={toggle} aria-pressed={running}
              className="flex items-center gap-1 rounded-lg px-3 py-2 font-semibold disabled:opacity-50 bg-[var(--ui-button)] text-[var(--ui-button-text)]">
              {running?<Square size={12}/>:<Play size={12}/>}{running?l[3]:l[2]}
            </button>
          </div>}
          <div className="grid grid-cols-3 gap-2 max-[374px]:gap-1 mb-4">
            {metrics.map(([name,value],i) =>
              <div key={i} className="text-xs text-text-muted">{name}
                <div className="text-text font-semibold mt-1 text-base max-[374px]:text-[13px] lg:text-xl tabular-nums">{value}</div>
              </div>)}
          </div>
          <div className="flex items-end gap-1 h-14">
            {hours.map((ms,h) => <div className="flex-1 rounded-sm" key={h}
              title={h+':00 · '+duration(ms)} style={{background:ms?'var(--chart-line-primary)':'var(--ui-line)',height:Math.max(3,100*ms/Math.max(HOUR,...hours))+'%'}}/>)}
          </div>
          <div className="flex justify-between text-[10px] text-text-muted mb-3">{['00','06','12','18','23'].map(h=><span key={h}>{h}</span>)}</div>
          {breakdown.map(({name,ms})=><div key={name} className="flex justify-between text-xs py-1"><span>{name}</span><b>{duration(ms)}</b></div>)}
          {breakdown.length>1 && <p className="text-[10px] text-text-muted mt-1">{l[7]}</p>}
          {error && <p role="status" className="text-xs text-amber-500 mt-2">{l[6]}</p>}
        </div>
      </div>
    </section>
  )
}

