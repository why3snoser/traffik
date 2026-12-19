import { playSound } from '@/lib/uiSounds'
import { useId } from 'react'
import { motion } from 'framer-motion'

export function SegmentedControl<T extends string | number>({
  label, options, value, onChange,
}: {
  label: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T, button: HTMLButtonElement) => void
}) {
  const id = useId()

  return (
    <div className="segmented-control" role="group" aria-label={label}>
      {options.map(option => {
        const active = option.value === value
        return (
          <button key={option.value} type="button" aria-pressed={active} onClick={event => {
            if (!active) playSound('toggle')
            onChange(option.value, event.currentTarget)
          }}>
            {active && (
              <motion.span
                layoutId={`segment-${id}`}
                className="segmented-selection"
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                aria-hidden="true"
              />
            )}
            <span>{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
