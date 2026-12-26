import { memo, useId, useMemo, type CSSProperties } from 'react'

// One smooth spine per parent/child pair. Each surface follows the same
// stations, so interpolating 'd' while a new sibling arrives keeps the folds joined.
function silkPaths(y: number, height: number, count: number) {
  const mid = height / 2
  const t = (y - mid) / (height / 2)
  const fan = mid + 26 * t
  const width = Math.min(1, 4 / count + .2)
  const bend = -t * 7 + 3
  // x, y, half thickness. Leave breathing room near the shared shoulder.
  const stations = [
    [175, fan, 1.9],
    [284, fan + .20 * (y - fan) + bend * .5, 4.7],
    [394, (fan + y) / 2 + bend, 8.9],
    [503, y + .14 * (fan - y) - 2, 8.3],
    [630, y, 3.2],
  ] as const
  function edge(offsets: [number, number, number, number, number]) {
    const points = stations.map(([x, center, half], i) => ({ x, y: center + width * half * offsets[i]! }))
    function curve(reverse: boolean) {
      const p = reverse ? points.slice().reverse() : points
      let d = (reverse ? 'L' : 'M') + p[0]!.x + ' ' + p[0]!.y
      for (let i = 1; i < p.length; i++) {
        const a = p[i-1]!, b = p[i]!
        const dx = (b.x - a.x) / 3
        // Horizontal tangents at the ports, continuous slopes through each fold.
        const da = i === 1 ? 0 : (b.y - p[i-2]!.y) / (b.x - p[i-2]!.x)
        const db = i === p.length - 1 ? 0 : (p[i+1]!.y - a.y) / (p[i+1]!.x - a.x)
        d += `C${a.x + dx} ${a.y + da*dx} ${b.x - dx} ${b.y - db*dx} ${b.x} ${b.y}`
      }
      return d
    }
    return { out: curve(false), back: curve(true) + 'Z' }
  }
  const top = edge([-1,-1,-1,-1,-1])
  const base = edge([1,1,1,1,1])
  const roll = edge([0,.75,.17 - .48*t,-.85,-.4])
  const lip = edge([.3,.94,.52 - .42*t,-.38,.12])
  const twist = edge([-.6,-.72,-.18 + .46*t,.76,.36])
  return { face: top.out + base.back, underside: roll.out + base.back, seam: roll.out + lip.back,
    veil: top.out + twist.back, rim: top.out, fold: roll.out, bottom: base.out, inner: twist.out }
}

const white = 'var(--lm-white)'
const warm = 'var(--lm-warm)'
const blue = 'var(--lm-accent)'
const ice = 'var(--lm-ice)'
const plum = 'var(--lm-iris)'
const deep = 'var(--lm-ocean)'

export const SilkPaint = memo(function SilkPaint({ uid }: { uid: string }) {
  const span = { gradientUnits: 'userSpaceOnUse', x1: 175, x2: 630 } as const
  return <defs>
    <linearGradient id={uid+'front'}>
      <stop offset=".84" stopColor={white}/><stop offset="1" stopColor={white} stopOpacity="0"/>
    </linearGradient>
    <linearGradient id={uid+'face'} {...span}>
      <stop stopColor={warm}/><stop offset=".29" stopColor={warm} stopOpacity=".58"/>
      <stop offset=".45" stopColor={plum}/><stop offset=".64" stopColor={ice}/>
      <stop offset=".82" stopColor={blue} stopOpacity=".65"/><stop offset="1" stopColor={ice}/>
    </linearGradient>
    <linearGradient id={uid+'underside'} {...span}>
      <stop stopColor={warm}/><stop offset=".24" stopColor={warm} stopOpacity=".85"/>
      <stop offset=".37" stopColor={white}/><stop offset=".54" stopColor={blue}/>
      <stop offset=".72" stopColor={ice}/><stop offset=".88" stopColor={white}/>
      <stop offset="1" stopColor={blue}/>
    </linearGradient>
    <linearGradient id={uid+'edge'} {...span}>
      <stop stopColor={warm}/><stop offset=".29" stopColor={warm}/>
      <stop offset=".43" stopColor={plum}/><stop offset=".57" stopColor={white}/>
      <stop offset=".72" stopColor={deep}/><stop offset=".9" stopColor={ice}/>
      <stop offset="1" stopColor={blue}/>
    </linearGradient>
    <linearGradient id={uid+'spark'}>
      <stop stopColor={white} stopOpacity="0"/><stop offset=".48" stopColor={white} stopOpacity=".24"/>
      <stop offset=".72" stopColor={white}/><stop offset=".8" stopColor={white} stopOpacity=".98"/>
      <stop offset="1" stopColor={white} stopOpacity="0"/>
    </linearGradient>
    <filter id={uid+'halo'} x="-.2" y="-1" width="1.4" height="3"><feGaussianBlur stdDeviation="7 4"/></filter>
  </defs>
})

interface BranchProps {
  id: string
  running: boolean
  uid: string
  y: number
  height: number
  selected: boolean
  index: number
  count: number
  delay: number
}

export const Branch = memo(function Branch({ id, running, uid, y, height, selected, index, count, delay }: BranchProps) {
  const key = uid + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const d = useMemo(() => silkPaths(y, height, count), [y, height, count])
  const paint = (name: string) => `url(#${uid}${name})`
  const region = { maskUnits: 'userSpaceOnUse', x: 150, width: 510,
    y: Math.min(height/2, y) - 52, height: Math.abs(height/2-y) + 104 } as const
  const stripe = { y: region.y, height: region.height }
  // Keep both sides of the transition in the DOM. Only the moving reflection
  // runs continuously, and only on live branches in a visible focused pane.
  return <g data-lm-branch={id} data-lm-active={running} data-lm-selected={selected}
    style={{ '--lm-phase': `-${(index * 1060 + 380) % 2800}ms`, '--lm-stagger': `${delay}ms` } as CSSProperties}>
    <defs>
      <mask id={key+'intro'} {...region}>
        <rect data-lm-front={id} x="132" width="600" {...stripe} fill={paint('front')}/>
      </mask>
      <mask id={key+'light'} {...region}>
        <rect data-lm-fill="" x="150" width="600" {...stripe} fill={paint('front')}/>
      </mask>
      <mask id={key+'flash'} {...region}>
        <rect data-lm-flash="" width="122" {...stripe} fill={paint('spark')}/>
        {running && <rect data-lm-sweep="" width="164" {...stripe} fill={paint('spark')}/>}
      </mask>
      <g id={key+'cloth'}>
        <path d={d.face} fill={paint('face')} opacity=".7"/>
        <path d={d.underside} fill={paint('underside')} opacity=".92"/>
        <path d={d.veil} fill={paint('edge')} opacity=".42"/>
        <path d={d.seam} fill={paint('edge')} opacity=".86"/>
        <path d={d.rim} stroke={paint('edge')} strokeWidth=".85"/>
        <path d={d.bottom} stroke={paint('face')} strokeWidth=".9"/>
        <path d={d.inner} stroke={white} strokeWidth=".9" opacity=".82"/>
        <path d={d.fold} stroke={white} strokeWidth="1.2"/>
      </g>
    </defs>
    <g mask={`url(#${key}intro)`}>
      <use data-lm-rest="" href={`#${key}cloth`}/>
      <g data-lm-silk={running ? '' : undefined} data-lm-lit="" mask={`url(#${key}light)`}>
        <path d={d.face} fill={paint('face')} opacity=".45" filter={paint('halo')}/>
        <use href={`#${key}cloth`}/>
      </g>
      <g data-lm-pulse="" mask={`url(#${key}flash)`}>
        <path d={d.fold} stroke={paint('face')} strokeWidth="12" filter={paint('halo')} opacity=".62"/>
        <path d={d.face} fill={white} opacity=".52"/>
        <path d={d.fold} stroke={white} strokeWidth="4.6"/>
        <path d={d.inner} stroke={white} strokeWidth="2.7"/>
        <path d={d.bottom} stroke={white} strokeWidth="1.5"/>
      </g>
    </g>
  </g>
})
