import { useEffect, useRef, useState } from 'react'

/**
 * Observes when an element enters the viewport once and triggers a reveal flag.
 * Falls back immediately to visible when IntersectionObserver is unavailable
 * or when the user prefers reduced motion.
 */
export function useRevealOnScroll<T extends HTMLElement = HTMLDivElement>(
  rootMargin = '0px 0px -36px 0px'
): { ref: React.RefObject<T | null>; isVisible: boolean } {
  const ref = useRef<T | null>(null)
  const [isVisible, setIsVisible] = useState(() => {
    if (typeof window === 'undefined') return true
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true
    return typeof IntersectionObserver === 'undefined'
  })

  useEffect(() => {
    if (isVisible) return
    const node = ref.current
    if (!node) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsVisible(true)
            observer.disconnect()
            break
          }
        }
      },
      { threshold: 0.06, rootMargin }
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [isVisible, rootMargin])

  return { ref, isVisible }
}

/**
 * Smoothly animates a numeric stat from 0 to `target` using an ease-out curve.
 */
export function useCountUp(target: number, durationMs = 900): number {
  const [value, setValue] = useState(0)
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    if (target <= 0 || prefersReducedMotion) return

    let frameId = 0
    const start = performance.now()

    const tick = (now: number) => {
      const elapsed = now - start
      const progress = Math.min(1, elapsed / durationMs)
      const eased = 1 - Math.pow(1 - progress, 3)
      setValue(Math.round(eased * target))
      if (progress < 1) {
        frameId = requestAnimationFrame(tick)
      }
    }

    frameId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameId)
  }, [target, durationMs, prefersReducedMotion])

  if (target <= 0) return 0
  if (prefersReducedMotion) return target
  return value
}
