import { useEffect, useRef } from 'react'
import { Vec2 } from 'ogl'
import { createValleyScene } from './valleyScene'

const liftControl = '[data-valley-lift]'

function isLiftControl(target: EventTarget | null) {
  return target instanceof Element && !!target.closest(liftControl)
}

export default function ValleyBackdrop({ muted }: { muted: boolean }) {
  const backdropRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!backdropRef.current || !canvasRef.current) return
    const backdrop = backdropRef.current
    const canvas = canvasRef.current

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const compact = window.matchMedia('(max-width: 819px), (pointer: coarse)').matches
    const pointerTarget = new Vec2(9, 9)
    const pointer = new Vec2(9, 9)
    const look = new Vec2()
    const center = new Vec2()
    const root = document.documentElement

    let scene: ReturnType<typeof createValleyScene> = null
    let request = 0
    let start = 0
    let previousTime = 0
    let previousScroll = window.scrollY
    let travel = 40
    let speed = 0
    let scrollBoost = 0
    let pointerWeight = 0
    let pointerInside = false
    let lift = 0
    let liftOnHover = false
    let liftOnFocus = false

    function stop() {
      cancelAnimationFrame(request)
      request = 0
    }

    function schedule() {
      if (scene && !request && !document.hidden) request = requestAnimationFrame(draw)
    }

    function resize() {
      scene?.resize(Math.max(1, backdrop.clientWidth), Math.max(1, backdrop.clientHeight))
      schedule()
    }

    function enableFallback() {
      stop()
      backdrop.removeAttribute('data-valley-ready')
      scene?.dispose()
      scene = null
    }

    function draw(now: number) {
      request = 0
      if (!scene) return
      const reduce = reducedMotion.matches
      start ||= now
      const elapsed = (now - start) / 1000
      const delta = previousTime ? Math.min((now - previousTime) / 1000, .05) : 0
      previousTime = now

      scrollBoost *= .04 ** delta
      const liftTarget = liftOnHover || liftOnFocus
      lift = reduce ? 0 : lift + (Number(liftTarget) - lift) * (1 - .15 ** delta)
      const targetSpeed = (1.6 + Math.min(scrollBoost, 14)) * (1 - lift)
      speed = reduce ? 0 : speed + (targetSpeed - speed) * (1 - .2 ** delta)
      travel += speed * delta

      if (reduce) {
        pointerWeight = 0
        look.set(0, 0)
      } else {
        pointerWeight += (Number(pointerInside) - pointerWeight) * (1 - .1 ** delta)
        pointer.lerp(pointerTarget, 1 - .002 ** delta)
        look.lerp(pointerInside ? pointerTarget : center, 1 - .05 ** delta)
      }

      try {
        scene.render({
          travel,
          time: reduce ? 0 : elapsed,
          intro: reduce ? 1 : Math.min(elapsed / 3.2, 1),
          lift,
          pointer,
          pointerWeight,
          look,
        })
        if (!backdrop.hasAttribute('data-valley-ready')) backdrop.setAttribute('data-valley-ready', '')
        backdrop.style.setProperty('--vignette-opacity', Math.min(.35 + speed * .05, .92).toFixed(3))
      } catch {
        enableFallback()
        return
      }
      if (!reduce) schedule()
    }

    function init() {
      try {
        scene = createValleyScene(canvas, compact)
        if (!scene) return
        start = previousTime = 0
        resize()
      } catch {
        enableFallback()
      }
    }

    function onScroll() {
      const scroll = Math.max(window.scrollY, 0)
      const depth = Math.min(scroll / Math.max(window.innerHeight, 1), 1)
      scrollBoost = Math.min(scrollBoost + Math.abs(scroll - previousScroll) * .05, 32)
      previousScroll = scroll
      root.toggleAttribute('data-toolbar-solid', scroll > 32)
      backdrop.style.setProperty('--valley-opacity', String(1 - depth * .7))
    }

    function onPointerMove(event: PointerEvent) {
      if (event.pointerType === 'touch' || reducedMotion.matches) return
      pointerInside = true
      pointerTarget.set(event.clientX / window.innerWidth * 2 - 1, 1 - event.clientY / window.innerHeight * 2)
      liftOnHover = isLiftControl(event.target)
    }

    function onPointerLeave() {
      pointerInside = false
      liftOnHover = false
    }

    function onFocus(event: FocusEvent) {
      liftOnFocus = isLiftControl(event.target)
    }

    function onBlur(event: FocusEvent) {
      liftOnFocus = isLiftControl(event.relatedTarget)
    }

    function onVisibility() {
      if (document.hidden) stop()
      else {
        previousTime = 0
        schedule()
      }
    }

    function onContextLost(event: Event) {
      event.preventDefault()
      enableFallback()
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    document.addEventListener('pointerleave', onPointerLeave)
    document.addEventListener('focusin', onFocus)
    document.addEventListener('focusout', onBlur)
    document.addEventListener('visibilitychange', onVisibility)
    reducedMotion.addEventListener('change', schedule)
    canvas.addEventListener('webglcontextlost', onContextLost)
    canvas.addEventListener('webglcontextrestored', init)
    onScroll()
    init()

    return () => {
      enableFallback()
      root.removeAttribute('data-toolbar-solid')
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('pointerleave', onPointerLeave)
      document.removeEventListener('focusin', onFocus)
      document.removeEventListener('focusout', onBlur)
      document.removeEventListener('visibilitychange', onVisibility)
      reducedMotion.removeEventListener('change', schedule)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', init)
    }
  }, [])

  return (
    <div id="app-backdrop" ref={backdropRef} data-valley-muted={muted || undefined} aria-hidden="true">
      <canvas ref={canvasRef} className="valley-canvas" />
      <div className="valley-vignette" />
    </div>
  )
}
