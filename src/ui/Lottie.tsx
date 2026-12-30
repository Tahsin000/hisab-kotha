import player, { type AnimationItem } from 'lottie-web/build/player/lottie_light'
import { useEffect, useRef } from 'react'

interface Props {
  data: object
  loop?: boolean
  className?: string
}

/** Colours come from CSS (see .lottie), so one file works in light and dark. */
export function Lottie({ data, loop = false, className = '' }: Props) {
  const box = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const item: AnimationItem = player.loadAnimation({
      container: box.current!, renderer: 'svg', loop: loop && !still, autoplay: !still, animationData: structuredClone(data),
    })
    if (still) item.goToAndStop(loop ? 0 : item.totalFrames - 1, true)
    return () => item.destroy()
  }, [data, loop])
  return <span ref={box} className={`lottie ${className}`} aria-hidden="true" />
}
