import { useId } from 'react'
import type { BrandArtworkProps } from './artwork.tsx'

// The outer contour and the tilted opening follow assets/brand/lumina-icon.webp.
// Keep both transparent: no white backing, bitmap request or theme-dependent mask.
const contour = 'M255 46C370 46 466 131 466 254C466 365 386 454 267 454C148 454 49 366 49 245C49 133 149 46 255 46Z M160 196C198 145 288 149 345 201C374 227 389 269 386 296C362 324 321 337 288 338C249 327 213 308 189 289C167 261 155 225 160 196Z'

// The reflection can only catch the raised edge of its own fold. Both ends
// taper away, including on the small strip of reflected light on the reverse.
const coolEdge = 'M183 114C254 4 440 73 431 214C389 138 251 79 183 114Z M384 300C430 219 315 77 176 178C289 61 465 175 384 300Z M157 203C123 107 210 53 263 49C203 77 169 108 157 203Z'
const warmEdge = 'M59 217C86 318 198 278 290 346C350 388 406 394 451 307C410 420 319 391 246 356C147 308 58 333 59 217Z M104 318C155 386 230 429 338 414C253 460 132 403 104 318Z'
const reflections = { sky: '#aff6ff', peach: '#ffcf95' }

/** A folded glass ribbon. The facets keep their own colours under either UI accent. */
export function LuminaRing({ size = 24, className, periodic = true }: BrandArtworkProps) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '') + '-ring'
  const paint = (layer: string) => `url(#${id}-${layer})`
  return (
    <span className={['lumina-mark', periodic && 'lumina-ring-periodic', className].filter(Boolean).join(' ')}
      data-lumina-mark="lumina" aria-hidden="true">
      <svg width={size} height={size} viewBox="26 18 464 464" focusable="false" role="presentation">
        <defs>
          <clipPath id={id + '-clip'}><path d={contour} clipRule="evenodd" /></clipPath>
          <clipPath id={id + '-cool'}><path d={coolEdge} /></clipPath>
          <clipPath id={id + '-warm'}><path d={warmEdge} /></clipPath>
          <linearGradient id={id + '-glass'} x1=".1" y1=".9" x2=".87" y2=".11">
            <stop stopColor="#ffb269" />
            <stop offset=".2" stopColor="var(--lumina-brand-deepseek)" />
            <stop offset=".42" stopColor="#ff89a0" />
            <stop offset=".55" stopColor="#a59aff" />
            <stop offset=".73" stopColor="var(--lumina-brand-ratel)" />
            <stop offset="1" stopColor="#37daff" />
          </linearGradient>
          <linearGradient id={id + '-ice'} x1=".08" y1=".5" x2=".94" y2=".22">
            <stop stopColor="#61cdff" />
            <stop offset=".26" stopColor="#0047db" />
            <stop offset=".58" stopColor="#138aff" />
            <stop offset=".84" stopColor="#42caff" />
            <stop offset="1" stopColor="#81e6ff" />
          </linearGradient>
          <linearGradient id={id + '-flame'} x1=".05" y1=".6" x2=".83" y2=".25">
            <stop stopColor="#bb1336" />
            <stop offset=".24" stopColor="#ff9962" />
            <stop offset=".54" stopColor="#ff392c" />
            <stop offset=".82" stopColor="#ec375b" />
            <stop offset="1" stopColor="#c53a76" />
          </linearGradient>
          <linearGradient id={id + '-fold'} x1=".06" y1=".65" x2=".94" y2=".35">
            <stop stopColor="#ff9d67" />
            <stop offset=".17" stopColor="#ff3726" />
            <stop offset=".32" stopColor="#ff8267" />
            <stop offset=".47" stopColor="#f491ac" />
            <stop offset=".62" stopColor="#a78dec" />
            <stop offset=".79" stopColor="#3974ee" />
            <stop offset="1" stopColor="#9cfbff" />
          </linearGradient>
          {Object.entries(reflections).map(([key, tint]) => (
            <linearGradient key={key} id={id + '-' + key} x1=".05" y1=".36" x2=".95" y2=".64">
              <stop stopColor={tint} stopOpacity="0" />
              <stop offset=".31" stopColor={tint} stopOpacity=".21" />
              <stop offset=".54" stopColor={tint} stopOpacity=".67" />
              <stop offset=".73" stopColor={tint} stopOpacity=".24" />
              <stop offset="1" stopColor={tint} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        <g className="lumina-ring-body">
          <g clipPath={paint('clip')}>
            <path d={contour} fill={paint('glass')} fillRule="evenodd" />
            <path d="M158 201C157 84 237 42 303 48C405 60 510 211 386 299C403 191 246 115 158 201" fill={paint('ice')} />
            <path d="M184 114C240 90 408 144 437 199C442 249 395 333 287 338C454 264 350 109 184 114" fill={paint('ice')} />
            <path d="M49 206C56 337 180 470 332 446C244 487 49 425 49 206" fill="#ffad78" />
            <path d="M103 312C207 314 294 395 413 359C320 551 114 403 103 312" fill={paint('flame')} />
            <path d="M92 145C75 273 192 295 291 339C357 371 419 412 466 254C421 448 249 420 161 327C91 321 36 300 49 208Z" fill={paint('fold')} />
            <path d="M189 288C72 209 150 67 276 46C179 58 111 188 189 288M387 296C491 154 373 57 311 49C409 73 514 245 387 296" fill="#b4e4ff" opacity=".4" />
            <g opacity=".62">
              <path d="M49 228C54 345 159 318 248 333C146 309 61 342 49 228Z M92 145C85 192 105 236 189 289C120 238 90 197 92 145Z" fill="#ffca9d" />
              <path d="M160 197C166 80 257 33 319 56C249 24 152 90 160 197Z M288 338C391 331 467 229 427 131C458 236 382 326 288 338Z M290 339C357 371 419 412 466 254C418 400 355 364 290 339Z" fill="#a6f6ff" />
            </g>
            <g clipPath={paint('cool')}>
              <rect className="lumina-ring-light" x="165" y="45" width="296" height="255" fill={paint('sky')} />
            </g>
            <g clipPath={paint('warm')}>
              <rect className="lumina-ring-light lumina-ring-warm" x="76" y="165" width="300" height="290" fill={paint('peach')} />
            </g>
          </g>
        </g>
      </svg>
    </span>
  )
}
