import type { ComponentProps } from 'react'

const symbols = {
  hierarchy: 'M9 3h6v5H9zM3 16h6v5H3zm12 0h6v5h-6zM12 8v4M6 16v-4h12v4',
  search: 'M17 17l4 4M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0',
  close: 'M6 6l12 12M6 18L18 6',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  chevron: 'M7 10l5 5 5-5',
  jump: 'M5 19 18.5 5.5M7 5.5h11.5V17',
  fit: 'M8 4H4v4M16 4h4v4M4 16v4h4M20 16v4h-4M12 8v8M8 12h8',
  full: 'M9 4H4v5M15 4h5v5M4 15v5h5M20 15v5h-5',
  restore: 'M4 9h5V4M15 4v5h5M9 20v-5H4M20 15h-5v5',
  focus: 'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v4M1 12h4M12 19v4M19 12h4M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  moon: 'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9 6.3 6.3m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4',
  sidebar: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM14 4v16',
  activity: 'M2 12h4l4-9 4 18 4-9h4',
  users: 'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 20a8 7 0 0 1 16 0M17 4a4 4 0 0 1 0 8M22 20a7 7 0 0 0-3-6',
  play: 'M6 4v16l13-8-13-8Z',
  pause: 'M8 5v14M16 5v14',
  move: 'M12 2v20M2 12h20M9 5l3-3 3 3M19 9l3 3-3 3M9 19l3 3 3-3M5 9l-3 3 3 3',
  back: 'M20 12H4m7-7-7 7 7 7',
  task: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM8 12l3 3 5-6',
}
export function Icon({ name, size = 18 }: { name: keyof typeof symbols; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={symbols[name]} />
    </svg>
  )
}
export function Tool({
  icon,
  label,
  size,
  ...props
}: ComponentProps<'button'> & { icon: keyof typeof symbols; label: string; size?: number }) {
  return (
    <button type="button" className="tool" aria-label={label} title={label} {...props}>
      <Icon name={icon} size={size} />
    </button>
  )
}
