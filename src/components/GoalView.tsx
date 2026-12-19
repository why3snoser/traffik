import { MemoryAlbum } from './MemoryAlbum'
import { allocateGoals, goalAmount } from '@/lib/goalProgress'
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { playSound } from '@/lib/uiSounds'
import { motion, useReducedMotion } from 'framer-motion'
import { Headphones, Heart, Laptop, Play, Smartphone, Target, X } from 'lucide-react'
import { useStore } from '@/store'
import { fmtUsd, rubToUsd } from '@/types'
import { useT } from '@/i18n'
import { GoalPortrait } from '@/components/GoalPortrait'
import { GoalWhiteHeart } from '@/components/GoalWhiteHeart'
import { BUSINKA_GOAL_ID, getGoalMedia, goalImageError, goalPortraitStyle, type GoalImageSource } from '@/lib/goalImage'
import { lockBodyScroll, unlockBodyScroll } from '@/lib/bodyScrollLock'
import './GoalView.css'

type Artwork = GoalImageSource & {
  image?: string
  video?: string
  emoji: string
  name: string
}

type Choice = { id: string; label: string; name?: string; image?: string; video?: string; swatch?: string }

function GoalIcon({ id }: { id: string }) {
  if (id === 'goal-earbuds') return (
    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 5a4 4 0 0 0-5 4c0 2 1.2 3.5 3 4v6a1.5 1.5 0 0 0 3 0V6a1 1 0 0 0-1-1Z M9 7h1v4H9"/>
      <path transform="translate(24 0) scale(-1 1)" d="M8 5a4 4 0 0 0-5 4c0 2 1.2 3.5 3 4v6a1.5 1.5 0 0 0 3 0V6a1 1 0 0 0-1-1Z M9 7h1v4H9"/>
    </svg>
  )
  const Icon = id === 'goal-iphone' ? Smartphone : id === 'goal-macbook' ? Laptop
    : id === 'goal-airpods-max' ? Headphones : id === BUSINKA_GOAL_ID ? Heart : Target
  return <Icon size={21} strokeWidth={1.7} aria-hidden="true" />
}

function GoalSwitcher({ choices, selected, label, onSelect, thumbnails = false, icons = false }: {
  choices: readonly Choice[]
  selected: string
  label: string
  onSelect: (id: string) => void
  thumbnails?: boolean
  icons?: boolean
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
      <div className="goal-choice-row" data-finishes={!!choices[0]?.swatch || undefined} data-thumbnails={thumbnails || undefined} data-icons={icons || undefined} data-compact={choices.length > 3 && !!choices[0]?.swatch || undefined}>
        {choices.map(choice => {
          const portrait = goalPortraitStyle(choice.image)
          return (
            <button key={choice.id} type="button" aria-label={choice.name ?? choice.label}
              aria-pressed={selected === choice.id} title={choice.name ?? choice.label}
              onClick={() => onSelect(choice.id)} className="goal-choice">
              {selected === choice.id && (
                <motion.span className="goal-choice-active" layoutId={id}
                  transition={{ type: 'spring', stiffness: 350, damping: 30 }} aria-hidden="true" />
              )}
              {choice.swatch && <span className="goal-swatch" style={{ background: choice.swatch }} aria-hidden="true" />}
              {thumbnails && choice.image && (
                <span className="goal-choice-thumb" aria-hidden="true">
                  {portrait ? <GoalPortrait src={choice.image} alt="" imageStyle={portrait} className="size-full" />
                    : <img src={choice.image} alt="" draggable={false} />}
                  {choice.video && <span className="goal-choice-play"><Play size={13} fill="currentColor" /></span>}
                </span>
              )}
              <span className="goal-choice-label">{icons ? <GoalIcon id={choice.id} /> : choice.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function ProductGallery({ product, views, selected }: { product: string; views: Choice[]; selected: string }) {
  const buds = product === 'goal-earbuds'
  const max = product === 'goal-airpods-max'
  return (
    <div className="product-gallery" data-product={product}>
      {buds && <div className="goal-bud-orbit" aria-hidden="true" />}
      {views.map(view => (
        <div key={view.id} className="product-layer" aria-hidden={view.id !== selected} data-side={view.id}>
          <img src={view.image} alt={view.label} draggable={false} onError={goalImageError} />
          {max && <img className="max-detail" src={view.image} alt="" draggable={false} />}
        </div>
      ))}
    </div>
  )
}

function GoalArtwork({ artwork, artworkId, reduced }: {
  artwork: Artwork
  artworkId: string
  reduced: boolean
}) {
  const portrait = goalPortraitStyle(artwork.image)
  const isPhoto = artwork.imageFit === 'cover' || !!portrait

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
          <div className={isPhoto ? 'goal-artwork-photo' : 'goal-cutout'} data-view={artworkId}>
            <img src={artwork.image} onError={goalImageError} alt={artwork.name} draggable={false}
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
  const totalUsd = rubToUsd(profits.reduce((sum, profit) => sum + profit.myShare, 0), rate)
  const queue = allocateGoals(goals, totalUsd)
  const item = queue.find(entry => entry.goal.id === goalId) ?? queue[0]
  const current = item?.goal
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
  const title = current.id === 'goal-earbuds' ? current.title : variant?.title ?? current.title
  const hasFinishes = ['goal-iphone', 'goal-airpods-max', 'goal-macbook'].includes(current.id) && !current.variants?.length
  const angles = ['front', 'keyboard', 'side', 'left', 'right']
  const choices = variants.map(view => {
    const index = angles.indexOf(view.id)
    return {
      ...view,
      label: ['goal-earbuds', 'goal-airpods-max', 'goal-macbook'].includes(current.id) && index >= 0 ? t('goal_angles')[index] : view.label,
      swatch: hasFinishes ? view.color : undefined,
    }
  })
  const description = hasFinishes && variant ? [variant.label, current.description?.replace(/^Silver( · |$)/, '')].filter(Boolean).join(' · ')
    : current.id === 'goal-earbuds' ? current.description : variant?.description ?? current.description
  const color = variant?.color ?? current.color ?? '#777777'
  const earbuds = current.id === 'goal-earbuds'
  const swap = earbuds && !reduced ? 'position' : false
  const thumbnails = variants.some(option => !!goalPortraitStyle(option.image) || !!option.video)
  const whiteHeart = current.id === BUSINKA_GOAL_ID
  const album = whiteHeart && variants.length > 0

  const { saved, target, remaining, percent, reached } = item

  function selectView(id: string) {
    if (id === variant?.id) return
    playSound('toggle')
    setVariantId(id)
  }

  function selectGoal(id: string) {
    if (id === current.id) return
    scroller.current?.scrollTo({ top: 0 })
    setVariantId(null)
    setOpenedGoalId(id)
  }

  return createPortal(
    <dialog ref={dialog} className="goal-view" data-album={album || undefined} aria-label={album ? current.title : title}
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
          {album ? <MemoryAlbum item={item} frames={variants} /> : (
            <div className="goal-view-layout" data-right={earbuds && variant?.id === 'right' || undefined}>
              <motion.div className="goal-view-media" layout={swap} transition={{ layout: { duration: .42, ease: [.25, .8, .25, 1] } }}>
                {variant && (hasFinishes || (earbuds && image === '/goals/airpods-pro-pair.png')) ? (
                  <ProductGallery key={current.id} product={current.id} views={choices} selected={variant.id} />
                ) : <GoalArtwork
                  artwork={{
                    image, name: variant?.video ? variant.label : title, video: variant?.video, emoji: current.emoji,
                    imageFit: variant?.imageFit ?? current.imageFit,
                    imagePosition: variant?.imagePosition ?? current.imagePosition,
                    imageScale: variant ? undefined : current.imageScale,
                  }}
                  artworkId={variant ? `${current.id}:${variant.id}` : current.id}
                  reduced={reduced}
                />}
                {variant && !earbuds && (
                  <GoalSwitcher choices={choices} selected={variant.id} label={current.title}
                    thumbnails={thumbnails} onSelect={selectView} />
                )}
              </motion.div>

              <motion.section layout={swap} key={current.id} className="goal-view-details"
                initial={reduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: .29, ease: [0.2, .8, .2, 1], layout: { duration: .42, ease: [.25, .8, .25, 1] } }}>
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
                    aria-valuetext={current.alreadyOwned ? t('goal_status_reached') : t('goal_saved_of')(goalAmount(saved), goalAmount(target))}>
                    <motion.span initial={reduced ? false : { scaleX: 0 }} animate={{ scaleX: percent / 100 }}
                      transition={{ duration: reduced ? 0 : .68, ease: [0.16, 1, 0.3, 1] }} />
                  </div>
                  {current.alreadyOwned && current.purchasePriceUsd != null && (
                    <dl className="goal-view-amounts goal-purchase">
                      <div><dt>{t('goal_paid')}</dt><dd>{fmtUsd(current.purchasePriceUsd)}</dd></div>
                    </dl>
                  )}
                  {!current.alreadyOwned && <dl className="goal-view-amounts">
                    <div><dt>{t('goal_collected')}</dt><dd>{goalAmount(saved)}</dd></div>
                    <div><dt>{t('goal_kicker')}</dt><dd>{goalAmount(target)}</dd></div>
                    <div><dt>{t('goal_feat_remaining')}</dt><dd>{goalAmount(remaining)}</dd></div>
                  </dl>}
                </div>
              </motion.section>
            </div>
          )}
        </div>

        <footer className="goal-view-footer">
          <div className="goal-view-footer-inner">
            {earbuds && variant && (
              <GoalSwitcher choices={choices} selected={variant.id} label={current.title} onSelect={selectView} />
            )}
            <GoalSwitcher choices={goals.map(goal => ({
              id: goal.id, label: goal.title, name: goal.title,
            }))} selected={current.id} label={t('goals_header')} onSelect={selectGoal} icons />
          </div>
        </footer>
      </motion.div>
    </dialog>,
    document.body,
  )
}
