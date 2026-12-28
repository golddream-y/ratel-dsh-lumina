import type { AtlasLayout, AtlasPoint } from './layout.ts'
import type { MemberBadges } from '../MemberBadge.tsx'

interface RayProps {
  uid: string
  link: AtlasLink
  tone: AtlasLink['tone']
  scale: number
  index: number
  live: boolean
  broad: boolean
  highlight: boolean
  dense: boolean
  dim: boolean
  playing: boolean
  points: readonly AtlasPoint[]
}

import { memo, useId, useMemo, useState, type CSSProperties } from 'react'
import { Branch, SilkPaint } from '../MemberSilk.tsx'
import { connection, routeSilk, silkFrame, type AtlasLink } from './ribbon.ts'

const maxStreams = 7

// One set of gradients per identity colour, even with hundreds of paths.
function Paint({ uid, tones }: { uid: string; tones: AtlasLink['tone'][] }) {
  return (
    <defs>
      {tones.map((tone) => (
        <linearGradient key={tone} id={uid + 'thread-' + tone} data-lm-tone={tone}>
          <stop stopColor="var(--lm-coral)" stopOpacity="0" />
          <stop offset=".22" stopColor="var(--lm-iris)" stopOpacity=".12" />
          <stop offset=".56" stopColor="var(--lm-accent)" stopOpacity=".54" />
          <stop offset=".78" stopColor="var(--lm-tone)" stopOpacity=".78" />
          <stop offset=".89" stopColor="var(--lm-tone)" />
          <stop offset="1" stopColor="var(--lm-tone)" stopOpacity=".68" />
        </linearGradient>
      ))}
      <filter id={uid + 'aura'} x="-20%" y="-200%" width="140%" height="500%">
        <feGaussianBlur stdDeviation="4.5" />
      </filter>
      <linearGradient id={uid + 'spark'}>
        <stop stopColor="white" stopOpacity="0" />
        <stop offset=".45" stopColor="var(--lm-ice)" stopOpacity=".2" />
        <stop offset=".73" stopColor="white" stopOpacity=".86" />
        <stop offset=".8" stopColor="white" stopOpacity=".42" />
        <stop offset="1" stopColor="white" stopOpacity="0" />
      </linearGradient>
      <linearGradient id={uid + 'prism'}>
        <stop stopColor="var(--lm-coral)" stopOpacity=".56" />
        <stop offset=".27" stopColor="var(--lm-warm)" />
        <stop offset=".47" stopColor="var(--lm-iris)" stopOpacity=".68" />
        <stop offset=".65" stopColor="var(--lm-iris)" />
        <stop offset=".84" stopColor="var(--lm-accent)" />
        <stop offset="1" stopColor="var(--lm-ice)" />
      </linearGradient>
      <linearGradient id={uid + 'caustic'}>
        <stop stopColor="var(--lm-coral)" />
        <stop offset=".22" stopColor="var(--lm-warm)" />
        <stop offset=".43" stopColor="#fff" />
        <stop offset=".59" stopColor="var(--lm-iris)" />
        <stop offset=".77" stopColor="var(--lm-ocean)" />
        <stop offset=".91" stopColor="var(--lm-ice)" />
        <stop offset="1" stopColor="var(--lm-ice)" />
      </linearGradient>
      <linearGradient id={uid + 'rim'}>
        <stop stopColor="var(--lm-coral)" />
        <stop offset=".3" stopColor="white" />
        <stop offset=".49" stopColor="var(--lm-soft)" />
        <stop offset=".73" stopColor="white" />
        <stop offset="1" stopColor="var(--lm-ice)" />
      </linearGradient>
    </defs>
  )
}

function Ribbon({ uid, link, scale, dense, animate, index, points }: RayProps & { animate: boolean }) {
  const { length, shape } = link
  const limit = dense ? 6.6 : 11
  const width = Math.min(length * 0.049, limit / scale)
  const route = useMemo(
    () => routeSilk(link, points, Math.min(length * 0.049, limit)),
    [link, points, length, limit],
  )
  const frames = useMemo(
    () => Array.from({ length: animate ? 8 : 1 }, (_, i) => silkFrame(route, width, i / 2)),
    [route, width, animate],
  )
  const path = (part: keyof ReturnType<typeof silkFrame>) => ({
    d: frames[0]![part],
    className: animate ? 'fold' : undefined,
    style: animate
      ? Object.fromEntries(frames.map((f, i) => ['--pose' + i, 'path("' + f[part] + '")']))
      : undefined,
  })
  const glintWidth = length * (0.25 + 0.18 * shape.waist)
  const reach = length * 0.25 + width * 2
  const glass = 'url(#' + uid + 'glass-' + index + ')'
  return (
    <g style={{ '--turn': shape.period + 's', '--phase': -shape.phase + 's' } as CSSProperties}>
      <linearGradient
        id={uid + 'glass-' + index}
        href={'#' + uid + 'caustic'}
        gradientTransform={'translate(' + (shape.waist - 0.5) * 0.63 + ' 0)'}
      />
      <path
        d={frames[0]!.axis}
        fill="none"
        stroke={'url(#' + uid + 'prism)'}
        strokeWidth={width * scale * 2.1}
        opacity=".25"
        filter={'url(#' + uid + 'aura)'}
      />
      <path {...path('body')} fill={'url(#' + uid + 'prism)'} stroke={glass} strokeWidth=".76" opacity=".58" />
      <path {...path('veil')} fill={glass} stroke={'url(#' + uid + 'rim)'} strokeWidth=".8" opacity=".57" />
      <path {...path('back')} fill={glass} opacity=".87" />
      <path {...path('reflection')} fill={'url(#' + uid + 'rim)'} opacity=".91" />
      <path {...path('rim')} stroke={glass} strokeWidth=".85" fill="none" />
      <path {...path('crease')} stroke={'url(#' + uid + 'rim)'} strokeWidth="1.1" fill="none" />
      {animate && (
        <>
          <clipPath id={uid + 'glint-' + index} data-atlas-glint={index}>
            <path {...path('body')} />
          </clipPath>
          <g clipPath={'url(#' + uid + 'glint-' + index + ')'}>
            <rect
              className="flux"
              y={-reach}
              width={glintWidth}
              height={reach * 2}
              fill={'url(#' + uid + 'spark)'}
              style={
                {
                  '--run': length + 'px',
                  animationDelay: -shape.phase + 's',
                  animationDuration: shape.travel + 's',
                } as CSSProperties
              }
            />
          </g>
        </>
      )}
    </g>
  )
}

const Ray = memo(function Ray(props: RayProps) {
  const { uid, link, tone, scale, live, broad, highlight, dense, dim, playing } = props
  const paint = 'url(#' + uid + 'thread-' + tone + ')'
  return (
    <g
      className="ray"
      data-link={link.id}
      data-live={live}
      data-broad={broad}
      data-lm-tone={tone}
      transform={link.transform}
      opacity={dim ? 0.08 : highlight || broad ? 1 : live ? (dense ? 0.68 : 0.9) : dense ? 0.32 : 0.45}
    >
      {broad ? (
        <Ribbon {...props} animate={playing && !dim} />
      ) : (
        <g fill="none" stroke={paint}>
          <path d={link.thread} strokeWidth={(live ? 4.6 : 3.2) / scale} opacity={live ? 0.17 : 0.12} />
          <path d={link.thread} strokeWidth={(live ? 1.14 : 0.84) / scale} />
          {highlight && <path d={link.thread} stroke="var(--lm-tone)" strokeWidth={1.65 / scale} />}
        </g>
      )}
    </g>
  )
})

// Only a handful of short highlights move. A channel switches lines while its
// highlight is past the endpoint, leaving all other threads completely static.
function Shuttle({ lane, links, scale }: { lane: number; links: AtlasLink[]; scale: number }) {
  const [turn, next] = useState(0)
  const { transform, thread, tone, id } = links[turn % links.length]!
  const trail = (back: number, width: number, opacity: number, stroke: string) => (
    <path
      d={thread}
      pathLength="100"
      strokeDasharray={'0 ' + (22 - back) + ' ' + back + ' 170'}
      strokeWidth={width / scale}
      stroke={stroke}
      opacity={opacity}
    />
  )
  return (
    <g
      className="flux shuttle"
      fill="none"
      transform={transform}
      data-thread={id}
      data-lm-tone={tone}
      style={{ animationDuration: 1.64 + lane * 0.19 + 's', animationDelay: -(0.4 + lane * 0.56) + 's' }}
      onAnimationIteration={() => {
        if (links.length > 1) next((n) => n + 1)
      }}
    >
      {trail(22, 4.5, 0.19, 'var(--lm-tone)')}
      {trail(16, 2.5, 0.65, 'var(--lm-tone)')}
      {trail(8, 2.2, 1, 'var(--lm-tone)')}
      {trail(4, 1.3, 1, 'white')}
    </g>
  )
}

export function Links({
  base,
  scale,
  badges,
  highlighted,
  faded,
  running,
  playing,
}: {
  base: AtlasLayout
  scale: number
  badges: MemberBadges
  highlighted: ReadonlySet<string>
  faded: ReadonlySet<string>
  running: ReadonlySet<string>
  playing: boolean
}) {
  const uid = 'lm-atlas-' + useId().replace(/[^a-zA-Z0-9_-]/g, '') + '-'
  const { w, h, fan, width, height, x0, y0, points: nodes } = base
  const dense = nodes.length > 85
  const paths = useMemo(() => {
    if (fan) return []
    const byId = new Map(nodes.map((p) => [p.id, p]))
    return nodes
      .slice(1)
      .filter((p) => p.member.parentId && byId.has(p.member.parentId))
      .map((p) => ({
        ...connection(byId.get(p.member.parentId!)!, p),
        id: p.id,
        index: p.index,
        tone: badges.get(p.id)!.tone,
      }))
  }, [nodes, badges, fan])
  if (fan) {
    const branches = nodes.slice(1)
    const H = branches.length * 62
    return (
      <svg
        className="silk"
        data-lm-wires=""
        fill="none"
        aria-hidden="true"
        viewBox={'0 0 1000 ' + H}
        preserveAspectRatio="none"
        style={{ left: x0, top: y0, width, height }}
      >
        <SilkPaint uid={uid} />
        {branches.map(({ id }, i) => (
          <g key={id} opacity={faded.has(id) ? 0.15 : 1}>
            <Branch
              index={i}
              id={id}
              count={branches.length}
              uid={uid}
              y={62 * (i + 0.5)}
              height={H}
              running={running.has(id)}
              delay={i * 24}
              selected={highlighted.has(id)}
            />
          </g>
        ))}
      </svg>
    )
  }
  const live = paths
    .filter((p) => running.has(p.id) && !faded.has(p.id))
    .sort((a, b) => Number(highlighted.has(b.id)) - Number(highlighted.has(a.id)))
  const broad = new Set(live.slice(0, dense ? 3 : 4).map((p) => p.id))
  const thin = live.slice(broad.size)
  const lanes = Array.from({ length: Math.min(thin.length, maxStreams - broad.size) }, (): AtlasLink[] => [])
  thin.forEach((p, i) => lanes[i % lanes.length]!.push(p))
  const priority = (p: AtlasLink) => (broad.has(p.id) ? 3 : highlighted.has(p.id) ? 2 : running.has(p.id) ? 1 : 0)
  return (
    <svg className="links" aria-hidden="true" width={w} height={h}>
      <Paint uid={uid} tones={[...new Set(paths.map((p) => p.tone))]} />
      {paths
        .slice()
        .sort((a, b) => priority(a) - priority(b))
        .map((p) => (
          <Ray
            key={p.id}
            uid={uid}
            link={p}
            points={nodes}
            tone={p.tone}
            scale={scale}
            index={p.index}
            live={running.has(p.id)}
            broad={broad.has(p.id)}
            highlight={highlighted.has(p.id)}
            dense={dense}
            dim={faded.has(p.id)}
            playing={playing}
          />
        ))}
      {playing && lanes.map((links, i) => <Shuttle key={'shuttle-' + i} lane={i} links={links} scale={scale} />)}
    </svg>
  )
}
