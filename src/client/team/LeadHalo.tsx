import { memo, useId } from 'react'
import type { TeamMember } from './model.ts'

// The two sheets have different crests. Moving them independently shifts the
// intersections while the centre of the badge remains completely stationary.
const Veils = memo(function Veils() {
  const uid = 'lm-halo-' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const paint = (name: string) => `url(#${uid}-${name})`
  return <>
    <svg data-lm-veil="silk" viewBox="0 0 120 120" fill="none">
      <defs>
        <linearGradient id={uid+'-glass'} x1="7" y1="77" x2="111" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="var(--lm-ocean)"/>
          <stop offset=".18" stopColor="var(--lm-ice)"/>
          <stop offset=".39" stopColor="var(--lm-accent)"/>
          <stop offset=".58" stopColor="var(--lm-iris)"/>
          <stop offset=".77" stopColor="var(--lm-warm)"/>
          <stop offset="1" stopColor="var(--lm-logo)"/>
        </linearGradient>
        <linearGradient id={uid+'-rim'} x1="0" y1=".2" x2=".96" y2=".76">
          <stop stopColor="var(--lm-accent)"/>
          <stop offset=".34" stopColor="var(--lm-white)"/>
          <stop offset=".58" stopColor="var(--lm-soft)"/>
          <stop offset=".86" stopColor="var(--lm-white)"/>
          <stop offset="1" stopColor="var(--lm-logo)"/>
        </linearGradient>
      </defs>
      <path fill={paint('glass')} fillOpacity=".48" fillRule="evenodd" d="
        M60 11 C90 11 116 28 116 59 C116 83 91 111 60 111 C28 111 5 91 5 62 C5 30 35 11 60 11 Z
        M60 16 C86 16 105 39 105 60 C105 84 88 105 60 105 C32 105 16 81 16 60 C16 37 36 16 60 16 Z"/>
      <path fill={paint('glass')} d="M49 12C6 25 3 75 31 94C-5 77 2 28 49 12ZM71 12C101 18 120 51 103 78C130 44 106 15 71 12Z"/>
      <path stroke={paint('rim')} strokeWidth="1.5" d="M36 105C-6 79 17 8 62 11C112 14 132 73 87 103"/>
      <path stroke="var(--lm-white)" strokeWidth="1.4" d="M10 50C8 85 33 111 62 108M83 17C107 31 116 52 104 79"/>
    </svg>
    <svg data-lm-veil="sheen" viewBox="0 0 120 120" fill="none">
      <defs>
        <linearGradient id={uid+'-fold'} x1="0" y1=".1" x2="1" y2=".8">
          <stop stopColor="var(--lm-warm)"/>
          <stop offset=".26" stopColor="var(--lm-logo)"/>
          <stop offset=".51" stopColor="var(--lm-white)"/>
          <stop offset=".76" stopColor="var(--lm-ice)"/>
          <stop offset="1" stopColor="var(--lm-accent)"/>
        </linearGradient>
        <radialGradient id={uid+'-shine'}>
          <stop stopColor="var(--lm-white)"/>
          <stop offset=".23" stopColor="var(--lm-white)" stopOpacity=".95"/>
          <stop offset="1" stopColor="var(--lm-white)" stopOpacity="0"/>
        </radialGradient>
      </defs>
      <path fill={paint('fold')} fillOpacity=".85" d="
        M10 68C4 39 26 3 59 4C83 4 103 22 106 42C87 4 18 7 10 68Z
        M109 43C122 91 74 135 30 104C72 119 112 87 109 43Z"/>
      <path fill={paint('fold')} d="M10 70C4 32 49-7 86 18C49-3 10 32 10 70ZM22 93C51 123 111 99 109 51C111 96 51 120 22 93Z"/>
      <path stroke="var(--lm-white)" strokeWidth="1.1" d="M13 43Q32-1 78 13M62 113Q91 111 106 79"/>
      <ellipse cx="60" cy="10" rx="14" ry="7" fill={paint('shine')}/>
      <ellipse cx="76" cy="109" rx="10" ry="6" fill={paint('shine')}/>
    </svg>
  </>
})

interface HaloProps {
  members: readonly TeamMember[]
  branches: readonly { member: TeamMember; delay: number }[]
}

export function LeadHalo({ members, branches }: HaloProps) {
  const mode = members[0]?.status === 'running' ? 'active'
    : members.some(m => m.status === 'running') ? 'linked' : 'rest'
  return <span data-lm-halo={mode}>
    <Veils />
    {branches.map(({ member, delay }, i) => member.status === 'running' &&
      <span key={member.id} data-lm-port={member.id} data-lm-delay={delay}
        style={{ rotate: `${((i + .5) * 2 / branches.length - 1) * 58}deg` }} />)}
  </span>
}
