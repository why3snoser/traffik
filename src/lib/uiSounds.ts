import navigate from '../sounds/navigate.wav'
import toggle from '../sounds/switch.wav'
import open from '../sounds/open.wav'

const preference = 'traffik.uiSounds'
const effects = {
  hover: new Audio(toggle),
  navigate: new Audio(navigate),
  toggle: new Audio(toggle),
  open: new Audio(open),
}

effects.hover.volume = 0.16
effects.hover.playbackRate = 0.9
effects.hover.preservesPitch = false

let enabled = true
try {
  enabled = localStorage.getItem(preference) !== 'off'
} catch {
  // Storage can be unavailable in private browsing.
}

export function soundsEnabled() {
  return enabled
}

export function playSound(name: keyof typeof effects) {
  if (!enabled) return
  if (name !== 'hover') effects.hover.pause()
  const audio = effects[name]
  audio.currentTime = 0
  void audio.play().catch(() => {
    // Playback may be blocked by browser policy.
  })
}

export function setSoundsEnabled(value: boolean) {
  enabled = value
  try {
    localStorage.setItem(preference, value ? 'on' : 'off')
  } catch {
    // Keep the preference for this session.
  }
  if (value) playSound('toggle')
  else Object.values(effects).forEach(audio => audio.pause())
}

const widgets = '.dashboard-metric, .dashboard-panel, .metric-tile, .profile-goal-open, .neon-hover, .card-gradient'

export function listenForWidgetSounds() {
  const pointer = matchMedia('(any-hover: hover) and (any-pointer: fine)')
  let timer: number | undefined
  let last = -Infinity
  function cancel() {
    window.clearTimeout(timer)
  }
  function enter(event: PointerEvent) {
    if (!enabled || !pointer.matches || event.pointerType !== 'mouse' || event.buttons) return
    const widget = event.target instanceof Element && event.target.closest(widgets)
    if (!widget || (event.relatedTarget instanceof Node && widget.contains(event.relatedTarget))) return
    cancel()
    timer = window.setTimeout(() => {
      const now = performance.now()
      if (!document.hasFocus() || !widget.matches(':hover') || now - last < 260) return
      last = now
      playSound('hover')
    }, 95)
  }
  document.addEventListener('pointerover', enter)
  document.addEventListener('pointerdown', cancel)
  document.addEventListener('scroll', cancel, true)
  return () => {
    cancel()
    document.removeEventListener('pointerover', enter)
    document.removeEventListener('pointerdown', cancel)
    document.removeEventListener('scroll', cancel, true)
  }
}
