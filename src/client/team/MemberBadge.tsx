import type { ReactNode } from 'react'
import { BrandMark } from '../brand/artwork.tsx'
import type { TeamMember } from './model.ts'

// Abstract shapes identify people, not their role or activity.
const motifs = [
  ['sapphire', 'm3 8 9-5 9 5-9 5z M3 12l9 5 9-5M3 16l9 5 9-5'],
  ['jade', 'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10'],
  ['iris', 'M12 2.5 21.5 12 12 21.5 2.5 12zM7 12l5-5 5 5-5 5z'],
  ['apricot', 'M4 16l8-13 8 13-8 5zM4 16l8-5 8 5M12 3v8'],
  ['lagoon', 'M6 4h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V7q0-3 3-3ZM3 9h18M9 9v11'],
  ['rose', 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
  ['aqua', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3q-8 9 0 18 8-9 0-18Z'],
  ['orchid', 'M5 5h6v6H5zM13 13h6v6h-6zM14 9l3-6 4 6zM10 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z'],
] as const

type Badge = { tone: 'lead'; path?: never } | { tone: typeof motifs[number][0]; path: string }
export type MemberBadges = ReadonlyMap<string, Badge>

/** Reserve existing identities before allocating new ones, even when DSH reorders the directory. */
export function memberBadges(members: readonly TeamMember[], previous?: MemberBadges): MemberBadges {
  const lead = members[0]
  if (lead && previous?.size === members.length && previous.get(lead.id)?.tone === 'lead'
    && members.every(member => previous.has(member.id))) return previous
  const badges = new Map<string, Badge>()
  if (!lead) return badges
  badges.set(lead.id, { tone: 'lead' })
  const counts = new Map<string, number>()
  const children = members.slice(1)
  for (const { id } of children) {
    const known = previous?.get(id)
    if (!known?.path) continue
    badges.set(id, known)
    counts.set(known.tone, (counts.get(known.tone) ?? 0) + 1)
  }
  for (const { id } of children) {
    if (badges.has(id)) continue
    let seed = 0
    for (let i = 0; i < id.length; i++) seed = (Math.imul(seed, 31) + id.charCodeAt(i)) >>> 0
    // Spread collisions across the palette. Vary the glyph when a large team reuses a hue.
    const least = Math.min(...motifs.map(([tone]) => counts.get(tone) ?? 0))
    let slot = seed % motifs.length
    while ((counts.get(motifs[slot]![0]) ?? 0) > least) slot = (slot + 1) % motifs.length
    const [tone] = motifs[slot]!
    badges.set(id, { tone, path: motifs[(slot + least) % motifs.length]![1] })
    counts.set(tone, least + 1)
  }
  return badges
}

export function MemberMark({ badge, children }: { badge: Badge; children?: ReactNode }) {
  return <span data-lm-mark="" aria-hidden="true">
    {children}
    {badge.path
      ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d={badge.path} fill="currentColor" fillOpacity=".12" />
        </svg>
      : <BrandMark periodic={false} size={42} />}
  </span>
}

export function MemberBadge({ badge, status }: { badge?: Badge; status: TeamMember['status'] }) {
  if (!badge) return null
  return <span data-lm-badge="" data-lm-status={status} data-lm-tone={badge.tone} aria-hidden="true">
    <MemberMark badge={badge} />
  </span>
}
