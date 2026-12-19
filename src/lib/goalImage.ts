import type { CSSProperties } from 'react'
import type { Goal, GoalVariant } from '@/types'

/**
 * Shared image rules for goal cards and circular product artwork.
 *
 * Goals come in two kinds. Cutout artwork (products on transparent
 * backgrounds) sits inside a round frame; photos of people or places get no
 * frame at all and are handled by `goalPhotoStyle` below.
 *
 * For the round frame, `overflow-hidden` means the largest area that can never
 * be clipped is the circle's inscribed square:
 *
 *   side = D / √2 ≈ 0.7071·D   →   inset = (1 − 0.7071) / 2 ≈ 14.65%
 *
 * Padding the frame down to that square and letting the image `object-contain`
 * inside it guarantees the whole image fits, for *any* aspect ratio — the tall
 * iPhone cutout, the wide MacBook render and the portrait photo alike.
 */

/** Inset that keeps a contained image inside the round mask (14.65% + margin). */
export const GOAL_SAFE_INSET = 'p-[15%]'

/**
 * Same idea, plus headroom for the showcase's vertical bob. Worst case for any
 * aspect ratio, with s = 1 − 2·0.17 and the float amplitude a:
 *   √((s/2 + a)² + (s/2)²) ≈ 0.485 ≤ 0.5 ✓
 */
export const GOAL_SAFE_INSET_FLOATING = 'p-[17%]'

/** Goal preview sizes used by the cards in the profile. */
export const GOAL_FRAME_CARD = 'w-[clamp(7rem,28vw,12rem)] aspect-square'
export const GOAL_FRAME_PHOTO_CARD = 'w-[clamp(7.5rem,28vw,12.5rem)] aspect-[4/5]'

export const BUSINKA_GOAL_ID = 'goal-angelina'
export const BUSINKA_GOAL_TITLE = 'Бусінка'

export const ANGELINA_PHOTOS = {
  portrait: '/goals/angelina.png?v=1',
  closeUp: 'https://i.ibb.co/1G0Kr3Gq/photo-2026-04-23-03-03-04.jpg',
  sunset: '/goals/angelina-photo-1.jpg',
  withCat: '/goals/angelina-photo-3.jpg',
  videoPoster: '/goals/angelina-video-poster.jpg',
}

const portraitStyles = new Map<string, CSSProperties>([
  [ANGELINA_PHOTOS.portrait, {
    objectPosition: '50% 35%',
    filter: 'brightness(1.09)',
    maskImage: 'linear-gradient(#000 82%, rgba(0,0,0,0.4))',
  }],
  [ANGELINA_PHOTOS.sunset, {
    objectPosition: 'right top',
    transform: 'scale(1.24)',
    transformOrigin: 'right 52%',
  }],
  [ANGELINA_PHOTOS.closeUp, {
    objectPosition: 'right top',
    transform: 'scale(1.16)',
    transformOrigin: 'right 12%',
    filter: 'brightness(1.18)',
  }],
  [ANGELINA_PHOTOS.withCat, { objectPosition: 'center top' }],
  [ANGELINA_PHOTOS.videoPoster, { objectPosition: '34% center' }],
])

/** Match the saved source so old goals use the same crop as newly seeded ones. */
export function goalPortraitStyle(image?: string): CSSProperties | undefined {
  return image ? portraitStyles.get(image) : undefined
}

const angelinaMedia: Pick<GoalVariant, 'id' | 'label' | 'image' | 'video'>[] = [
  { id: 'angelina-photo-1', label: 'Фото 1', image: ANGELINA_PHOTOS.sunset },
  { id: 'angelina-photo-2', label: 'Фото 2', image: ANGELINA_PHOTOS.closeUp },
  { id: 'angelina-photo-3', label: 'Фото 3', image: ANGELINA_PHOTOS.withCat },
  { id: 'angelina-video', label: 'Відео', image: ANGELINA_PHOTOS.videoPoster, video: '/goals/angelina-video.mp4' },
]

export function getGoalMedia(goal?: Goal): { imageUrl?: string; variants: GoalVariant[] } {
  const saved = goal?.variants ?? []
  if (goal && !saved.length) {
    const views = productViews[goal.id]
    if (views && (goal.imageUrl === views[0].image || (goal.id === 'goal-airpods-max' && goal.imageUrl === '/goals/airpods-max-silver.png'))) {
      return {
        imageUrl: goal.imageUrl,
        variants: views.map(view => ({
          ...view, title: goal.title, description: goal.description ?? '',
        })),
      }
    }
  }
  if (goal?.id === 'goal-earbuds') {
    const local = (url?: string) => !url || /^https:\/\/ik\.imagekit\.io\/kqmrslzuq\/SOUND\/(left|right)-earbud\.png/.test(url) ? '/goals/airpods-pro-pair.png' : url
    return {
      imageUrl: local(goal.imageUrl),
      variants: saved.map(variant => ({ ...variant, image: local(variant.image) })),
    }
  }
  if (goal?.id !== BUSINKA_GOAL_ID || goal.imageUrl !== ANGELINA_PHOTOS.portrait) {
    return { imageUrl: goal?.imageUrl, variants: saved }
  }

  // These files ship with this frontend, so leave the saved profile's URLs alone.
  const variants = saved.map(variant => variant.image === ANGELINA_PHOTOS.portrait
    ? { ...variant, image: ANGELINA_PHOTOS.sunset }
    : variant
  )
  const media = angelinaMedia.map(item => {
    const original = variants.find(variant => variant.image === item.image)
    return original ?? {
      ...item,
      title: goal.title,
      description: goal.description ?? '',
      color: goal.color,
    }
  })
  return {
    imageUrl: ANGELINA_PHOTOS.sunset,
    variants: [...media, ...variants.filter(variant => !media.some(item => item.image === variant.image))],
  }
}

/**
 * Default scale per frame. A goal that sets its own `imageScale` keeps it; the
 * default only decides how much of the circle *untuned* artwork claims. The
 * showcase leans large so a plain cutout owns the frame the way the reference
 * product does, instead of floating in the middle of it.
 */
const DEFAULT_SCALE = { card: 1, showcase: 1.3 }

/**
 * Photo goals get no frame at all. A border or a gradient ring competes with
 * the shot, and a round crop cuts whatever isn't dead-centre — which is why
 * some photos survive it and others lose half a face. So instead of framing
 * the photo we dissolve its outer edge into the backdrop: solid through the
 * middle and along the top/bottom edges, softening at the sides, corners gone.
 * Nothing is cropped, and there is no hard rectangle to look at.
 */
export const GOAL_PHOTO_EDGE_FADE =
  'radial-gradient(ellipse 74% 76% at 50% 46%, #000 66%, rgba(0,0,0,0.45) 88%, transparent 100%)'

/** Style for a photo goal's `<img>`: keeps the framing, drops the frame. */
export function goalPhotoStyle(objectPosition?: string): CSSProperties {
  return {
    objectPosition: objectPosition ?? 'center',
    maskImage: GOAL_PHOTO_EDGE_FADE,
    WebkitMaskImage: GOAL_PHOTO_EDGE_FADE,
  }
}

/** Structural subset of `Goal` and of the showcase artwork. */
export interface GoalImageSource {
  imageFit?: 'contain' | 'cover'
  imageScale?: number
  imagePosition?: string
}

export interface GoalImageLayout {
  /** Padding on the frame that carves out the never-clipped safe box. */
  padClass: string
  /** `object-fit` class for the <img>. */
  fitClass: string
  /**
   * Scale transform for the safe box. Put this on the *wrapper*, never on a
   * `motion.img` that animates `scale` — framer-motion composes `transform`
   * from its own motion values and would drop an inline one.
   */
  style: CSSProperties
}

/**
 * Resolve how a goal's image should be laid out.
 *
 * Defaults to `object-contain` inside the round frame, so nothing is ever
 * cropped. `imageFit: 'cover'` marks a photo goal: it fills its portrait frame
 * edge to edge, and callers pair it with `goalPhotoStyle` instead of a frame.
 */
export function resolveGoalImage(source: GoalImageSource, floating = false): GoalImageLayout {
  if (source.imageFit === 'cover') {
    return {
      padClass: '',
      fitClass: 'object-cover',
      style: { objectPosition: source.imagePosition ?? 'center' },
    }
  }

  // Cutout artwork sits on a transparent background, so dialing it *up* past
  // the safe inscribed box is safe — anything that slips under the round mask
  // is just transparent pixels. Cap it high enough to make tall cutouts (the
  // iPhone) occupy the circle without ever reaching physical clipping.
  const fallback = floating ? DEFAULT_SCALE.showcase : DEFAULT_SCALE.card
  const scale = Math.min(1.8, Math.max(0.2, source.imageScale ?? fallback))

  return {
    padClass: floating ? GOAL_SAFE_INSET_FLOATING : GOAL_SAFE_INSET,
    fitClass: 'object-contain',
    style: scale === 1 ? {} : { transform: `scale(${scale})` },
  }
}

export function goalImageError(event: { currentTarget: HTMLImageElement }) {
  const image = event.currentTarget
  if (image.dataset.fallback) return
  image.dataset.fallback = 'true'
  image.src = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none" stroke="#92928c" stroke-width="4"><circle cx="50" cy="50" r="34"/><circle cx="50" cy="50" r="22"/><circle cx="50" cy="50" r="9"/></svg>'
  )
}

type ProductView = Pick<GoalVariant, 'id' | 'label' | 'image' | 'color'>

const productViews: Record<string, ProductView[]> = {
  'goal-iphone': [
    { id: 'silver', label: 'Silver', image: '/goals/iphone-17-max-silver.png', color: '#b9c1ca' },
    { id: 'blue', label: 'Deep Blue', image: '/goals/iphone-17-max-blue.png', color: '#465878' },
    { id: 'orange', label: 'Cosmic Orange', image: '/goals/iphone-17-max-orange.png', color: '#e48142' },
  ],
  'goal-macbook': [
    { id: 'silver', label: 'Silver', image: '/goals/macbook-m2-silver.png', color: '#bbc2cc' },
    { id: 'gray', label: 'Space Gray', image: '/goals/macbook-m2-gray.png', color: '#73747a' },
  ],
  'goal-airpods-max': [
    { id: 'silver', label: 'Silver', image: '/goals/airpods-max-views.png', color: '#d9dadd' },
    { id: 'gray', label: 'Space Gray', image: '/goals/max-space-gray.png', color: '#515157' },
    { id: 'blue', label: 'Sky Blue', image: '/goals/max-sky-blue.png', color: '#8cb4d4' },
    { id: 'green', label: 'Green', image: '/goals/max-green.png', color: '#a7c3ac' },
    { id: 'pink', label: 'Pink', image: '/goals/max-pink.png', color: '#e48a8a' },
  ],
}
