import { useEffect, useRef, type ReactNode } from 'react'

export default function DesignPage({ children }: { children: ReactNode }) {
  const mainRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!mainRef.current || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const targets = Array.from(mainRef.current.querySelectorAll<HTMLElement>('.design-reveal'))
    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue
        target.classList.remove('design-reveal-pending')
        observer.unobserve(target)
      }
    }, { rootMargin: '0px 0px -6% 0px' })

    targets.forEach((target, index) => {
      target.style.setProperty('--reveal-delay', (index % 3) * 70 + 'ms')
      if (target.getBoundingClientRect().top >= window.innerHeight) target.classList.add('design-reveal-pending')
      observer.observe(target)
    })

    return () => {
      observer.disconnect()
      for (const target of targets) {
        target.classList.remove('design-reveal-pending')
        target.style.removeProperty('--reveal-delay')
      }
    }
  }, [])

  return <main ref={mainRef} className="animate-page-in">{children}</main>
}
