import type { CSSProperties } from 'react'

interface GoalPortraitProps {
  src: string
  alt: string
  imageStyle: CSSProperties
  className: string
}

export function GoalPortrait({ src, alt, imageStyle, className }: GoalPortraitProps) {
  return (
    <span
      className={`relative isolate block overflow-hidden ring-1 ring-inset ring-white/10 ${className}`}
      style={{ background: 'radial-gradient(ellipse at 48% 34%, #4c283d, #21151f 56%, #100d13 100%)' }}
    >
      <img src={src} alt={alt} className="absolute inset-0 size-full object-cover" style={imageStyle} draggable={false} />
    </span>
  )
}
