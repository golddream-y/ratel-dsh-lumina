import type { ReactNode } from 'react'

interface SegmentedProps<T extends string> {
  label: string
  describedBy?: string
  choices: readonly T[]
  value: T
  disabled: boolean
  onChange: (choice: T) => void
  title?: (choice: T) => string
  children: (choice: T) => ReactNode
}

/** A single tab stop, including when the host narrows enough to wrap the row. */
export function Segmented<T extends string>({
  label, describedBy, choices, value, disabled, onChange, title, children,
}: SegmentedProps<T>) {
  return (
    <div className="lumina-segmented" role="radiogroup" aria-label={label} aria-describedby={describedBy}>
      {choices.map((choice, index) => (
        <button key={choice} type="button" role="radio" className="lumina-segment"
          aria-checked={value === choice} data-active={value === choice || undefined}
          title={title?.(choice)} tabIndex={value === choice ? 0 : -1} disabled={disabled}
          onClick={() => onChange(choice)}
          onKeyDown={event => {
            const count = choices.length
            let next: number
            switch (event.key) {
              case 'ArrowUp': case 'ArrowLeft': next = (index + count - 1) % count; break
              case 'ArrowDown': case 'ArrowRight': next = (index + 1) % count; break
              case 'Home': next = 0; break
              case 'End': next = count - 1; break
              default: return
            }
            event.preventDefault()
            onChange(choices[next]!)
            event.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus()
          }}>
          {children(choice)}
        </button>
      ))}
    </div>
  )
}
