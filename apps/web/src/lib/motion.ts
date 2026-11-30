import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

gsap.registerPlugin(ScrollTrigger)

export { gsap, ScrollTrigger }

export const PHARK_EASE = [0.16, 1, 0.3, 1] as const
export const PHARK_SPRING = {
  type: "spring" as const,
  stiffness: 420,
  damping: 36,
  mass: 0.8
}
