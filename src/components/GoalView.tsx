import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Play, Target, X } from 'lucide-react'
import { useStore } from '@/store'
import { fmtUsd, rubToUsd } from '@/types'
import { useT } from '@/i18n'
import { GoalPortrait } from '@/components/GoalPortrait'
import { GoalWhiteHeart } from '@/components/GoalWhiteHeart'
import { BUSINKA_GOAL_ID, getGoalMedia, goalPortraitStyle, resolveGoalImage, type GoalImageSource } from '@/lib/goalImage'
import { lockBodyScroll, unlockBodyScroll } from '@/lib/bodyScrollLock'
import './GoalView.css'

type Artwork = GoalImageSource & {
  image?: string
  video?: string
  emoji: string
  name: string
}

type Choice = { id: string; label: string; name?: string; image?: string; video?: string; whiteHeart?: boolean }

function GoalSwitcher({ choices, selected, label, onSelect, thumbnails = false, emoji = false }: {
  choices: readonly Choice[]
  selected: string
  label: string
  onSelect: (id: string) => void
  thumbnails?: boolean
  emoji?: boolean
}) {
  const id = useId()
  const scroll = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const row = scroll.current
    const active = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!row || !active) return
    const viewport = row.getBoundingClientRect()
    const button = active.getBoundingClientRect()
    const padding = 4
    if (button.left < viewport.left + padding) {
      row.scrollLeft += button.left - viewport.left - padding
    } else if (button.right > viewport.right - padding) {
      row.scrollLeft += button.right - viewport.right + padding
    }
  }, [selected])

  return (
    <div className="goal-choice-scroll scroll-row" ref={scroll} role="group" aria-label={label}>
      <div className="goal-choice-row" data-thumbnails={thumbnails || undefined} data-emoji={emoji || undefined}>
        {choices.map(choice => {
          const portrait = goalPortraitStyle(choice.image)
          return (
            <button key={choice.id} type="button" aria-label={choice.name ?? choice.label}
              aria-pressed={selected === choice.id} title={choice.name}
              onClick={() => onSelect(choice.id)} className="goal-choice">
              {selected === choice.id && (
                <motion.span className="goal-choice-active" layoutId={id}
                  transition={{ type: 'spring', stiffness: 350, damping: 30 }} aria-hidden="true" />
              )}
              {thumbnails && choice.image && (
                <span className="goal-choice-thumb" aria-hidden="true">
                  {portrait ? <GoalPortrait src={choice.image} alt="" imageStyle={portrait} className="size-full" />
                    : <img src={choice.image} alt="" draggable={false} />}
                  {choice.video && <span className="goal-choice-play"><Play size={13} fill="currentColor" /></span>}
                </span>
              )}
              <span className="goal-choice-label">{choice.whiteHeart ? <GoalWhiteHeart /> : choice.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function GoalArtwork({ artwork, artworkId, earbuds, fromLeft, reduced }: {
  artwork: Artwork
  artworkId: string
  earbuds: boolean
  fromLeft: boolean
  reduced: boolean
}) {
  const portrait = goalPortraitStyle(artwork.image)
  const isPhoto = artwork.imageFit === 'cover' || !!portrait

  if (earbuds && !artwork.video && !isPhoto) {
    const { padClass, fitClass, style } = resolveGoalImage(artwork, true)
    return (
      <div className="goal-earbuds-stage">
        <div className="goal-earbuds-ring" aria-hidden="true" />
        <div className="goal-earbuds-halo" aria-hidden="true" />
        <div className="goal-earbuds-frame">
          <div className="goal-earbuds-float">
            <div className={`goal-earbuds-fit ${padClass}`} style={style}>
              {artwork.image ? (
                <motion.img key={artworkId} src={artwork.image} alt={artwork.name} className={fitClass} draggable={false}
                  initial={reduced ? false : { opacity: 0, scale: 1.24, rotate: fromLeft ? -20 : 20, x: fromLeft ? -35 : 35 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0, x: 0 }}
                  transition={{ type: 'spring', stiffness: 240, damping: 22 }} />
              ) : <span className="goal-media-emoji" aria-hidden="true">{artwork.emoji}</span>}
            </div>
          </div>
        </div>
      </div>
    )
  }

  const format = artwork.video ? 'video' : isPhoto ? 'photo' : 'product'
  return (
    <div className="goal-artwork-stage" data-format={format}>
      <motion.div key={artworkId} className="goal-artwork-content"
        initial={reduced ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: .28, ease: [0.2, .8, .2, 1] }}>
        {artwork.video ? (
          <video src={artwork.video} poster={artwork.image} aria-label={artwork.name}
            className="goal-artwork-video" controls playsInline preload="metadata" />
        ) : artwork.image && portrait ? (
          <GoalPortrait src={artwork.image} alt={artwork.name} imageStyle={portrait} className="goal-artwork-photo" />
        ) : artwork.image ? (
          <div className={isPhoto ? 'goal-artwork-photo' : 'goal-cutout'}>
            <img src={artwork.image} alt={artwork.name} draggable={false}
              style={isPhoto && artwork.imagePosition ? { objectPosition: artwork.imagePosition } : undefined} />
          </div>
        ) : <span className="goal-media-emoji" aria-hidden="true">{artwork.emoji}</span>}
      </motion.div>
    </div>
  )
}

export default function GoalView({ goalId }: { goalId: string }) {
  const t = useT()
  const goals = useStore(s => s.profile.goals)
  const rate = useStore(s => s.profile.settings.rubToUsd)
  const profits = useStore(s => s.profits)
  const setOpenedGoalId = useStore(s => s.setOpenedGoalId)
  const current = goals.find(goal => goal.id === goalId) ?? goals[0]
  const [variantId, setVariantId] = useState<string | null>(null)
  const [closing, setClosing] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion() === true

  useLayoutEffect(() => {
    const element = dialog.current
    if (!element) return
    const opener = document.activeElement
    lockBodyScroll()
    element.showModal()
    closeButton.current?.focus({ preventScroll: true })
    return () => {
      element.close()
      unlockBodyScroll()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])

  // Close even if the exit animation is interrupted in a backgrounded tab.
  useEffect(() => {
    if (!closing) return
    const timeout = window.setTimeout(() => setOpenedGoalId(null), reduced ? 0 : 360)
    return () => window.clearTimeout(timeout)
  }, [closing, reduced, setOpenedGoalId])

  useEffect(() => {
    if (!current) setOpenedGoalId(null)
  }, [current, setOpenedGoalId])

  if (!current) return null

  const { imageUrl, variants } = getGoalMedia(current)
  const variant = variants.find(option => option.id === variantId) ?? variants[0]
  const image = variant?.image ?? imageUrl
  const title = variant?.title ?? current.title
  const description = variant?.description ?? current.description
  const color = variant?.color ?? current.color ?? '#777777'
  const earbuds = current.id === 'goal-earbuds'
  const mirror = earbuds && variant?.id === 'right'
  const thumbnails = variants.some(option => !!goalPortraitStyle(option.image) || !!option.video)
  const whiteHeart = current.id === BUSINKA_GOAL_ID

  const totalUsd = rubToUsd(profits.reduce((sum, profit) => sum + profit.myShare, 0), rate)
  const target = Number.isFinite(current.targetAmount) ? Math.max(0, current.targetAmount) : 0
  const saved = Number.isFinite(totalUsd) ? Math.min(target, Math.max(0, totalUsd)) : 0
  const remaining = target - saved
  const percent = target > 0 ? saved / target * 100 : 0
  const reached = target > 0 && remaining === 0

  function selectGoal(id: string) {
    if (id === current.id) return
    scroller.current?.scrollTo({ top: 0 })
    setVariantId(null)
    setOpenedGoalId(id)
  }

  return createPortal(
    <dialog ref={dialog} className="goal-view" aria-label={title}
      style={{ '--goal-accent': color } as CSSProperties}
      onCancel={event => { event.preventDefault(); setClosing(true) }}>
      <motion.div className="goal-view-shell"
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity: closing ? 0 : 1 }}
        transition={{ duration: reduced ? 0 : .23 }}
        onAnimationComplete={() => { if (closing) setOpenedGoalId(null) }}>
        <header className="goal-view-header">
          <div className="goal-view-header-inner">
            <span className="goal-view-section"><Target size={16} aria-hidden="true" />{t('goals_header')}</span>
            <button ref={closeButton} type="button" className="goal-view-close"
              onClick={() => setClosing(true)} aria-label={t('goal_close')}>
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div ref={scroller} className="goal-view-scroll">
          <div className="goal-view-layout" data-mirror={mirror || undefined}>
            <motion.div className="goal-view-media" layout={earbuds && !reduced ? 'position' : false}>
              <GoalArtwork
                artwork={{
                  image, name: variant?.video ? variant.label : title, video: variant?.video, emoji: current.emoji,
                  imageFit: variant?.imageFit ?? current.imageFit,
                  imagePosition: variant?.imagePosition ?? current.imagePosition,
                  imageScale: variant ? undefined : current.imageScale,
                }}
                artworkId={variant ? `${current.id}:${variant.id}` : current.id}
                earbuds={earbuds}
                fromLeft={!mirror}
                reduced={reduced}
              />
              {variant && !earbuds && (
                <GoalSwitcher choices={variants} selected={variant.id} label={current.title}
                  thumbnails={thumbnails} onSelect={setVariantId} />
              )}
            </motion.div>

            <motion.section key={current.id} className="goal-view-details"
              layout={earbuds && !reduced ? 'position' : false}
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: .29, ease: [0.2, .8, .2, 1] }}>
              <p className="goal-view-status" data-reached={reached || undefined}>
                <i aria-hidden="true" />{t(reached ? 'goal_status_reached' : 'goal_status_active')}
              </p>
              <h1 className="goal-view-title">
                <span>{title}</span>{whiteHeart && <GoalWhiteHeart />}
              </h1>
              {description && <p className="goal-view-description">{description}</p>}

              <div className="goal-view-progress">
                <div className="goal-view-progress-head">
                  <h2>{t('goal_feat_progress')}</h2>
                  <strong>{Math.round(percent)}%</strong>
                </div>
                <div className="goal-view-progress-track" role="progressbar" aria-label={t('goal_feat_progress')}
                  aria-valuenow={Math.round(percent)}
                  aria-valuetext={t('goal_saved_of')(fmtUsd(saved), fmtUsd(target))}>
                  <motion.span initial={reduced ? false : { scaleX: 0 }} animate={{ scaleX: percent / 100 }}
                    transition={{ duration: reduced ? 0 : .68, ease: [0.16, 1, 0.3, 1] }} />
                </div>
                <dl className="goal-view-amounts">
                  <div><dt>{t('goal_collected')}</dt><dd>{fmtUsd(saved)}</dd></div>
                  <div><dt>{t('goal_kicker')}</dt><dd>{fmtUsd(target)}</dd></div>
                  <div><dt>{t('goal_feat_remaining')}</dt><dd>{fmtUsd(remaining)}</dd></div>
                </dl>
              </div>
            </motion.section>
          </div>
        </div>

        <footer className="goal-view-footer">
          <div className="goal-view-footer-inner">
            {earbuds && variant && (
              <GoalSwitcher choices={variants} selected={variant.id} label={current.title} onSelect={setVariantId} />
            )}
            <GoalSwitcher choices={goals.map(goal => ({
              id: goal.id, label: goal.emoji, name: goal.title, whiteHeart: goal.id === BUSINKA_GOAL_ID,
            }))} selected={current.id} label={t('goals_header')} onSelect={selectGoal} emoji />
          </div>
        </footer>
      </motion.div>
    </dialog>,
    document.body,
  )
}
