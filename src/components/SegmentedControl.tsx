import { playSound } from '@/lib/uiSounds'
import { useId } from 'react'
import { motion } from 'framer-motion'

export function SegmentedControl<T extends string | number>({
  label, options, value, onChange,
}: {
  label: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  const id = useId()

  return (
    <div className="segmented-control" role="group" aria-label={label}>
      {options.map(option => {
        const active = option.value === value
        return (
          <button key={option.value} type="button" aria-pressed={active} onClick={() => {
            if (!active) playSound('toggle')
            onChange(option.value)
          }}>
            {active && (
              <motion.span
                layoutId={`segment-${id}`}
                className="segmented-selection"
                transition={{ type: 'spring', stiffness: 410, damping: 36 }}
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
