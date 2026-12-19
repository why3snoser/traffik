import { ANGELINA_PHOTOS, goalImageError } from '@/lib/goalImage'
import './MemoryCover.css'

export function MemoryCover({ imageUrl }: { imageUrl?: string }) {
  return (
    <span className="memory-cover" aria-hidden="true">
      <img src={ANGELINA_PHOTOS.withCat} alt="" draggable={false} onError={goalImageError} />
      <img src={imageUrl ?? ANGELINA_PHOTOS.sunset} alt="" draggable={false} onError={goalImageError} />
    </span>
  )
}

export function MemoryProgress({ percent }: { percent: number }) {
  return (
    <span className="memory-ring" aria-hidden="true">
      <svg viewBox="0 0 100 100" fill="none" strokeWidth={6}>
        <circle cx={50} cy={50} r={46} stroke="var(--ui-line)" />
        {percent > 0 && (
          <circle cx={50} cy={50} r={46} stroke="currentColor" strokeLinecap="round"
            pathLength={100} strokeDasharray={percent + ' 100'} />
        )}
      </svg>
      <span>{percent}%</span>
    </span>
  )
}
