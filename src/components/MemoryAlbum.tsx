import { useEffect, useRef, useState } from 'react'
import { Camera, ChevronLeft, ChevronRight, Expand, Heart, Play, X } from 'lucide-react'
import { useT } from '@/i18n'
import { ANGELINA_PHOTOS } from '@/lib/goalImage'
import { goalAmount, type GoalProgress } from '@/lib/goalProgress'
import { playSound } from '@/lib/uiSounds'
import type { GoalVariant } from '@/types'
import { GoalWhiteHeart } from './GoalWhiteHeart'
import './MemoryAlbum.css'

const number = (index: number) => String(index).padStart(2, '0')

export function MemoryAlbum({ item, frames }: { item: GoalProgress; frames: GoalVariant[] }) {
  const t = useT()
  const words = t('album')
  const [selected, setSelected] = useState(frames[0]?.id)
  const [missing, setMissing] = useState<string[]>([])
  const [videoError, setVideoError] = useState(false)
  const [ready, setReady] = useState<string[]>([])
  const video = useRef<HTMLVideoElement>(null)
  const viewer = useRef<HTMLDialogElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  // Only introduce remote pictures after they have decoded, keeping local frames usable offline.
  const remote = frames.filter(frame => /^https?:/.test(frame.image))
  const photos = frames.filter(frame => (!missing.includes(frame.image) || frame.video)
    && (!remote.includes(frame) || ready.includes(frame.image)))
  const count = photos.length
  const index = Math.max(0, photos.findIndex(frame => frame.id === selected))
  const current = photos[index]
  const { goal, saved, target, remaining, percent } = item

  function caption(frame: GoalVariant) {
    if (frame.image === ANGELINA_PHOTOS.sunset) return words.sunset
    if (frame.image === ANGELINA_PHOTOS.closeUp) return words.portrait
    if (frame.image === ANGELINA_PHOTOS.withCat) return words.cat
    if (frame.image === ANGELINA_PHOTOS.videoPoster) return words.guitar
    return frame.label
  }

  function unavailable(src: string) {
    setMissing(prev => prev.includes(src) ? prev : [...prev, src])
  }

  function choose(i: number) {
    if (count < 2) return
    const next = photos[(i + count) % count]
    if (!next || next.id === current?.id) return
    if (viewer.current?.open) viewer.current.close()
    setSelected(next.id)
    setVideoError(false)
    playSound('toggle')
  }

  useEffect(() => {
    function arrow(event: KeyboardEvent) {
      if (viewer.current?.open || event.target instanceof HTMLVideoElement || event.altKey || event.metaKey || event.ctrlKey) return
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      choose(index + (event.key === 'ArrowLeft' ? -1 : 1))
    }
    document.addEventListener('keydown', arrow)
    return () => document.removeEventListener('keydown', arrow)
  })

  useEffect(() => {
    const row = strip.current
    const thumb = row?.querySelector<HTMLElement>('[aria-pressed=true]')
    if (!row || !thumb || row.scrollWidth <= row.clientWidth) return
    const offset = thumb.getBoundingClientRect().left - row.getBoundingClientRect().left
    row.scrollLeft += offset - (row.clientWidth - thumb.offsetWidth) / 2
  }, [index, count])

  const swipe = {
    onTouchStart(e: React.TouchEvent) {
      const point = e.touches[0]
      touch.current = e.touches.length === 1 && !(e.target instanceof HTMLVideoElement)
        ? { x: point.clientX, y: point.clientY } : null
    },
    onTouchEnd(e: React.TouchEvent) {
      const start = touch.current
      touch.current = null
      if (!start || e.touches.length) return
      const dx = e.changedTouches[0].clientX - start.x
      const dy = e.changedTouches[0].clientY - start.y
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.5) choose(index + (dx < 0 ? 1 : -1))
    },
  }

  const step = (forward: boolean) => (
    <button type="button" className="memory-step" onClick={() => choose(index + (forward ? 1 : -1))}
      aria-label={forward ? words.next : words.prev} disabled={count < 2}>
      {forward ? <ChevronRight size={19} /> : <ChevronLeft size={19} />}
    </button>
  )

  return (
    <section className="memory-album">
      <div className="memory-light" aria-hidden="true">
        {remote.filter(frame => !ready.includes(frame.image) && !missing.includes(frame.image)).map(frame => (
          <img key={frame.image} hidden src={frame.image} alt="" onError={() => unavailable(frame.image)}
            onLoad={() => setReady(prev => [...prev, frame.image])} />
        ))}
        {photos.map(frame => <img key={frame.id} alt="" src={frame.image} data-lit={frame === current} />)}
      </div>
      <div className="memory-intro">
        <div className="memory-caption"><Camera size={16} strokeWidth={1.6} />{words.album}</div>
        <h1>{goal.title}<GoalWhiteHeart /></h1>
        {goal.description && goal.description !== 'Цель мечты' && <p>{goal.description}</p>}
      </div>

      <div className="memory-gallery">
        <div className="memory-deck" {...swipe} onTouchCancel={() => { touch.current = null }}>
          {!current && <Heart size={48} />}
          {photos.map((frame, i) => {
            const offset = (i - index + count) % count
            const side = offset === 0 ? 'center' : offset === 1 ? 'right' : offset === count - 1 ? 'left' : 'back'
            const active = side === 'center'
            return (
              <div className="memory-print" key={frame.id} data-side={side} data-video={!!frame.video} aria-hidden={!active}>
                <button type="button" className="memory-shot" tabIndex={active ? 0 : -1}
                  aria-label={active ? frame.video ? words.guitar : words.expand : caption(frame)}
                  onClick={() => {
                    if (!active) return choose(i)
                    viewer.current?.showModal()
                    if (frame.video) void video.current?.play().catch(() => {})
                  }}>
                  <img src={frame.image} alt="" draggable={false} onError={() => unavailable(frame.image)} />
                  {frame.video ? <Play fill="currentColor" /> : active && <Expand size={16} />}
                </button>
                <div className="memory-note" aria-hidden="true">
                  <span>{caption(frame)}</span><Heart strokeWidth={1.5} size={18} />
                </div>
              </div>
            )
          })}
        </div>
        {current && <div className="memory-controls">
          {step(false)}
          <div ref={strip} className="memory-strip">
            {photos.map((frame, i) => (
              <button type="button" key={frame.id} onClick={() => choose(i)} aria-pressed={i === index}
                aria-label={caption(frame)}>
                <img src={frame.image} alt="" onError={() => unavailable(frame.image)} />
                {frame.video && <Play size={15} fill="currentColor" />}
              </button>
            ))}
          </div>
          {step(true)}
        </div>}
        {current && <span className="memory-count" aria-live="polite">
          <span className="sr-only">{caption(current)} </span>{number(index + 1)} <i /> {number(count)}
        </span>}
      </div>

      <div className="memory-savings">
        <div className="memory-value">
          <span>{t('goal_collected')}</span><strong>{goalAmount(saved)}</strong>
          <span>{t('goal_kicker')}</span><strong>{goalAmount(target)}</strong>
        </div>
        <div role="progressbar" className="memory-track" aria-label={t('goal_feat_progress')}
          aria-valuenow={percent} aria-valuetext={t('goal_saved_of')(goalAmount(saved), goalAmount(target))}>
          <span style={{ width: percent + '%' }}><Heart size={17} fill="currentColor" /></span>
        </div>
        <div className="memory-remaining">
          <span>{item.reached ? t('goal_status_reached') : t('goal_feat_remaining') + ' · ' + goalAmount(remaining)}</span>
          <b>{percent}%</b>
        </div>
      </div>

      <dialog className="memory-viewer" ref={viewer} aria-label={goal.title}
        onClose={() => video.current?.pause()} onCancel={event => event.stopPropagation()} onClick={event => { if (event.target === viewer.current) viewer.current.close() }}>
        <button className="memory-step" aria-label={t('goal_close')} onClick={() => viewer.current?.close()}><X size={22} /></button>
        {current?.video ? (
          videoError ? <p role="status">{words.unavailable}</p> :
          <video ref={video} src={current.video} poster={current.image} controls playsInline preload="metadata"
            aria-label={caption(current)} onError={() => setVideoError(true)} />
        ) : current && <img src={current.image} alt={caption(current)} />}
      </dialog>
    </section>
  )
}
