import { fmtUsd } from '@/types'
import { motion } from 'framer-motion'
import { ArrowUpRight, Check, Target, Trash2 } from 'lucide-react'
import { useT } from '@/i18n'
import { goalAmount, type GoalProgress } from '@/lib/goalProgress'
import { ANGELINA_PHOTOS, BUSINKA_GOAL_ID, getGoalMedia, goalImageError, goalPortraitStyle } from '@/lib/goalImage'
import { GoalWhiteHeart } from './GoalWhiteHeart'

interface GoalShowcaseCardProps {
  item: GoalProgress
  onDelete: (id: string) => void
  onOpen: () => void
}

export function GoalShowcaseCard({ item, onDelete, onOpen }: GoalShowcaseCardProps) {
  const t = useT()
  const { goal, saved, target, percent, reached } = item
  const { imageUrl } = getGoalMedia(goal)
  const album = goal.id === BUSINKA_GOAL_ID
  const photo = goal.imageFit === 'cover' || !!goalPortraitStyle(imageUrl)
  const amount = goal.alreadyOwned
    ? goal.purchasePriceUsd != null ? fmtUsd(goal.purchasePriceUsd) : t('goal_status_reached')
    : t('goal_saved_of')(goalAmount(saved), goalAmount(target))
  return (
    <article className="goal-entry" data-memory={album || undefined}>
      <button type="button" className="goal-entry-open" onClick={onOpen}>
        {album && <span className="memory-cover" aria-hidden="true">
          <img src={ANGELINA_PHOTOS.withCat} alt="" />
          <img src={imageUrl} alt="" onError={goalImageError} />
        </span>}
        {!album && <span className="goal-entry-art">
          {imageUrl ? (
            <img src={imageUrl} alt="" draggable={false} onError={goalImageError}
              style={photo ? { objectFit: 'cover', objectPosition: goal.imagePosition ?? 'center' } : undefined} />
          ) : <Target size={40} strokeWidth={1.5} />}
        </span>}
        <span className="goal-entry-text">
          <strong>{goal.title}{goal.id === BUSINKA_GOAL_ID && <GoalWhiteHeart />}</strong>
          {album && <span className="text-sm text-text-muted">{t('album').album}</span>}
          {!album && goal.description && <span className="line-clamp-2 text-sm text-text-muted">{goal.description}</span>}
        </span>
        <span className="goal-entry-progress">
          <span className="flex flex-wrap items-center justify-between gap-1 text-sm">
            <span>{amount}</span>
            <span className="inline-flex items-center gap-1 text-xs text-text-muted">
              {reached && <Check size={15} aria-label={t('goal_status_reached')} />}{percent}%
            </span>
          </span>
          <span className="profile-progress-track block" aria-hidden="true">
            <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: percent / 100 }}
              transition={{ duration: 0.42, ease: 'easeOut' }} />
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-text-muted">{t('goal_open')} <ArrowUpRight size={14} /></span>
        </span>
      </button>
      <button type="button" className="goal-entry-delete" aria-label={t('photo_delete') + ' · ' + goal.title}
        onClick={() => onDelete(goal.id)}>
        <Trash2 size={16} />
      </button>
    </article>
  )
}
