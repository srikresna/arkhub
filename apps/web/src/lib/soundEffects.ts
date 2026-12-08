export type SoundEffectKind = "badge_unlock" | "rank_up" | "success" | "error" | "tick"

const SOUND_STORAGE_KEY = "phark_sound_enabled"
const listeners = new Set<(enabled: boolean) => void>()

let audioCtx: AudioContext | null = null
const lastPlayedAt: Partial<Record<SoundEffectKind, number>> = {}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    try {
      audioCtx = new Ctor()
    } catch {
      return null
    }
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => undefined)
  }
  return audioCtx
}

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true
  try {
    return window.localStorage.getItem(SOUND_STORAGE_KEY) !== "false"
  } catch {
    return true
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, enabled ? "true" : "false")
  } catch {
    return
  }
  listeners.forEach((cb) => cb(enabled))
}

export function subscribeSoundEnabled(cb: (enabled: boolean) => void): () => void {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

function scheduleTone(
  ctx: AudioContext,
  opts: {
    freq: number
    endFreq?: number
    startOffset: number
    duration: number
    volume: number
    type?: OscillatorType
  }
) {
  const now = ctx.currentTime + opts.startOffset
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = opts.type ?? "sine"
  osc.frequency.setValueAtTime(opts.freq, now)
  if (opts.endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endFreq), now + opts.duration)
  }

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(opts.volume, now + Math.min(0.012, opts.duration * 0.25))
  gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration)

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.start(now)
  osc.stop(now + opts.duration + 0.02)
}

export function playSound(kind: SoundEffectKind, force = false): void {
  if (!force && !isSoundEnabled()) return
  const nowMs = Date.now()
  const prevMs = lastPlayedAt[kind] ?? 0
  if (nowMs - prevMs < 45) return
  lastPlayedAt[kind] = nowMs

  const ctx = getAudioContext()
  if (!ctx) return

  if (kind === "tick") {
    scheduleTone(ctx, {
      freq: 1420,
      endFreq: 740,
      startOffset: 0,
      duration: 0.022,
      volume: 0.032,
      type: "sine"
    })
    return
  }

  if (kind === "success") {
    scheduleTone(ctx, {
      freq: 659.25,
      startOffset: 0,
      duration: 0.14,
      volume: 0.065,
      type: "sine"
    })
    scheduleTone(ctx, {
      freq: 880,
      startOffset: 0.075,
      duration: 0.2,
      volume: 0.075,
      type: "sine"
    })
    return
  }

  if (kind === "error") {
    scheduleTone(ctx, {
      freq: 293.66,
      startOffset: 0,
      duration: 0.11,
      volume: 0.055,
      type: "triangle"
    })
    scheduleTone(ctx, {
      freq: 233.08,
      startOffset: 0.09,
      duration: 0.16,
      volume: 0.055,
      type: "triangle"
    })
    return
  }

  if (kind === "badge_unlock") {
    const notes = [523.25, 659.25, 783.99, 1046.5]
    notes.forEach((freq, idx) => {
      const offset = idx * 0.075
      const dur = idx === notes.length - 1 ? 0.42 : 0.22
      scheduleTone(ctx, {
        freq,
        startOffset: offset,
        duration: dur,
        volume: idx === notes.length - 1 ? 0.1 : 0.075,
        type: "sine"
      })
      scheduleTone(ctx, {
        freq: freq * 2,
        startOffset: offset,
        duration: dur * 0.75,
        volume: 0.022,
        type: "triangle"
      })
    })
    return
  }

  const fanfare = [392.0, 493.88, 587.33, 783.99, 987.77]
  fanfare.forEach((freq, idx) => {
    const offset = idx * 0.085
    const isLast = idx === fanfare.length - 1
    const dur = isLast ? 0.65 : 0.28
    scheduleTone(ctx, {
      freq,
      startOffset: offset,
      duration: dur,
      volume: isLast ? 0.115 : 0.08,
      type: "sine"
    })
    scheduleTone(ctx, {
      freq: freq * 1.5,
      startOffset: offset + 0.015,
      duration: dur * 0.7,
      volume: 0.024,
      type: "triangle"
    })
  })
}
