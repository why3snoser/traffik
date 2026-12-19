import navigate from '../sounds/navigate.wav'
import toggle from '../sounds/switch.wav'
import open from '../sounds/open.wav'

const preference = 'traffik.uiSounds'
const effects = {
  navigate: new Audio(navigate),
  toggle: new Audio(toggle),
  open: new Audio(open),
}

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
  const audio = effects[name]
  audio.volume = 0.35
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
