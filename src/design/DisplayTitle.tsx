import { Fragment, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'

export default function DisplayTitle({ children }: { children: string }) {
  const [touchDepth, setTouchDepth] = useState(false)
  const resetTimer = useRef(0)

  useEffect(() => () => window.clearTimeout(resetTimer.current), [])

  function setTilt(event: PointerEvent<HTMLHeadingElement>) {
    if (event.pointerType === 'touch' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const heading = event.currentTarget
    const box = heading.getBoundingClientRect()
    heading.style.setProperty('--tilt-x', ((.5 - (event.clientY - box.top) / box.height) * 20) + 'deg')
    heading.style.setProperty('--tilt-y', (((event.clientX - box.left) / box.width - .5) * 28) + 'deg')
  }

  function tap(event: PointerEvent<HTMLHeadingElement>) {
    if (event.pointerType !== 'touch' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setTouchDepth(true)
    window.clearTimeout(resetTimer.current)
    resetTimer.current = window.setTimeout(() => setTouchDepth(false), 1400)
  }

  let letterIndex = 0
  return (
    <h1 className="display-title" aria-label={children} onPointerMove={setTilt} onPointerDown={tap} data-touch-depth={touchDepth || undefined}>
      <span className="display-title-text" aria-hidden="true">
        {children.split(/(\s+)/).filter(Boolean).map((word, index) => /^\s+$/.test(word) ? (
          <Fragment key={index}>{word}</Fragment>
        ) : (
          <span key={index} className="display-title-word">
            {Array.from(word, (letter, index) => (
              <span key={index} style={{ '--letter-delay': (letterIndex++ * -.23).toFixed(2) + 's' } as CSSProperties}>{letter}</span>
            ))}
          </span>
        ))}
      </span>
    </h1>
  )
}
