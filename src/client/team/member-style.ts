const team = '[data-lumina-team]'
const graph = `${team} [data-lm-members]`

export const memberStyle = `
${team} {
  --lm-accent: var(--dsw-alias-state-business-primary, var(--lumina-brand));
  --lm-white: var(--lumina-hi, var(--dsw-static-neutral-bluish-00));
  --lm-logo: var(--lumina-brand, var(--lm-accent));
  --lm-soft: var(--lumina-brand-soft, var(--dsw-static-deepseek-300));
  --lm-deep: var(--lumina-brand-deep, var(--dsw-static-blue-900));
  --lm-ink: var(--dsw-alias-label-primary, CanvasText);
  --lm-paper: var(--dsw-alias-bg-base, Canvas);
  --lm-line: color-mix(in srgb, var(--lm-ink) 11%, var(--lm-paper));
  --lm-ice: var(--dsw-static-blue-300, var(--lm-soft));
  --lm-iris: var(--dsw-static-violet-400, var(--lm-accent));
  --lm-ocean: var(--dsw-static-blue-600, var(--lm-accent));
  --lm-leaf: var(--dsw-static-green-500, var(--lm-accent));
  --lm-purple: var(--dsw-static-violet-600, var(--lm-iris));
  --lm-coral: var(--dsw-static-red-400, var(--lm-logo));
  --lm-warm: color-mix(in srgb, var(--lm-logo) 52%, var(--dsw-static-amber-100, var(--lm-white)));
}
${graph} {
  --lm-unit: clamp(.84px, .19cqw, 1.08px);
  --lm-hub: clamp(47px, 13cqw, 70px);
  min-width: 0;
  padding-block: 8px;
}
${graph} [data-lm-family] { position: relative; isolation: isolate; }
${graph} [data-lm-family] + [data-lm-family] { border-top: 1px solid var(--lm-line); }
${graph} [data-lm-wires] {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}
${graph} [data-lm-wires] path { vector-effect: non-scaling-stroke; stroke-linecap: round; }
${graph} [data-lm-wires] mask { mask-type: alpha; }
${graph} [data-lm-node] {
  --lm-icon: calc(var(--lm-hub) * .54);
  display: flex;
  position: absolute;
  align-items: center;
  top: 0;
  left: 63%;
  max-width: calc(37% + var(--lm-icon) * .5);
  gap: clamp(7px, 2.5cqw, 13px);
  padding: 0;
  margin: 0;
  text-align: left;
  background: transparent;
  border: 0;
  border-radius: 12px;
  cursor: pointer;
  color: var(--lm-ink);
  font: inherit;
}
${graph} [data-lm-node]:focus-visible { outline: 2px solid var(--lm-accent); outline-offset: 2px; }
${team} [data-lm-tone=sapphire] { --lm-tone: color-mix(in oklab, var(--lm-ocean) 80%, var(--lm-iris)); }
${team} [data-lm-tone=jade] { --lm-tone: color-mix(in oklch, var(--lm-leaf) 89%, var(--lm-ocean)); }
${team} [data-lm-tone=iris] { --lm-tone: color-mix(in oklab, var(--lm-purple) 74%, var(--lm-iris)); }
${team} [data-lm-tone=apricot] { --lm-tone: color-mix(in oklab, var(--dsw-static-amber-500, var(--lm-warm)) 60%, var(--lm-coral)); }
${team} [data-lm-tone=lagoon] { --lm-tone: color-mix(in oklch, var(--lm-ocean) 66%, var(--lm-leaf)); }
${team} [data-lm-tone=rose] { --lm-tone: color-mix(in oklch, var(--lm-coral) 72%, var(--lm-purple)); }
${team} [data-lm-tone=aqua] { --lm-tone: color-mix(in oklch, var(--lm-leaf) 55%, var(--lm-ocean)); }
${team} [data-lm-tone=orchid] { --lm-tone: color-mix(in oklch, var(--lm-purple) 62%, var(--lm-coral)); }
${team} [data-lm-mark] {
  display: grid; place-items: center; position: relative; isolation: isolate;
  box-sizing: border-box; flex: none; width: var(--lm-icon); height: var(--lm-icon); pointer-events: none;
  color: color-mix(in oklab, var(--lm-tone) 48%, var(--dsw-alias-label-secondary, var(--lm-ink)));
  border: 1px solid color-mix(in srgb, var(--lm-tone) 22%, var(--lm-paper));
  border-radius: 32%;
  background: linear-gradient(155deg, var(--lm-paper) 6%, color-mix(in srgb, var(--lm-tone) 8%, var(--lm-paper)));
  box-shadow: inset 0 -2px 2px var(--lm-paper), 0 2px 6px color-mix(in srgb, var(--lm-tone) 6%, transparent);
}
${graph} [data-lm-wave], ${team} [data-lm-mark]::before, ${graph} [data-lm-mark]::after {
  content: ""; position: absolute; inset: 0; pointer-events: none; border-radius: inherit;
  opacity: 0; z-index: -1;
}
${graph} [data-lm-wave] {
  border: 1px solid var(--lm-tone);
  box-shadow: 0 0 9px color-mix(in srgb, var(--lm-tone) 38%, transparent);
}
${team} [data-lm-mark]::before {
  background: linear-gradient(155deg, color-mix(in srgb, var(--lm-tone) 8%, var(--lm-paper)),
    color-mix(in srgb, var(--lm-tone) 30%, var(--lm-paper)) 82%,
    color-mix(in srgb, var(--lm-tone) 17%, var(--lm-paper)));
  box-shadow: inset 0 1px 2px color-mix(in srgb, var(--lm-white) 24%, transparent), 0 2px 7px color-mix(in srgb, var(--lm-tone) 11%, transparent);
}
${team} [data-lm-mark] > svg { width: 62%; height: 62%; }
${team} [data-lm-status=running] [data-lm-mark] { color: color-mix(in oklab, var(--lm-tone) 68%, var(--lm-ink)); }
${team} [data-lm-status=running] [data-lm-mark]::before { opacity: 1; }
${team} [data-lm-badge] {
  --lm-icon: 32px;
  display: inline-flex; flex: none; pointer-events: none;
}
${team} [data-lm-badge] [data-lm-mark] { box-shadow: none; }
${team} [data-lm-badge] [data-lm-mark]::before { box-shadow: inset 0 1px 2px color-mix(in srgb, var(--lm-white) 24%, transparent); }
${team} [data-lm-badge][data-lm-tone=lead] [data-lm-mark] { border-radius: 50%; corner-shape: round; }
${team} [data-lm-badge][data-lm-tone=lead] [data-lm-mark]::before { content: none; }
${graph} [data-lm-parent] { left: 17.5%; }
${graph} [data-lm-alone] [data-lm-parent] { translate: 32.5cqw 0; }
${graph} [data-lm-root] { --lm-icon: var(--diameter, var(--lm-hub)); }
${team} [data-lm-tone=lead] {
  --lm-tone: var(--lm-logo);
  --lumina-hi: var(--lm-white); --lumina-brand: var(--lm-logo);
  --lumina-brand-soft: var(--lm-soft); --lumina-brand-deep: var(--lm-deep);
}
/* The host applies a superellipse even to 50% radii. Keep the hub and its
   halo concentric, including the expanding echo. */
${graph} [data-lm-root] [data-lm-mark],
${graph} [data-lm-root] [data-lm-mark]::before,
${graph} [data-lm-root] [data-lm-mark]::after,
${graph} [data-lm-root] [data-lm-wave] { corner-shape: round; }
${graph} [data-lm-root] [data-lm-mark] {
  border-radius: 50%;
  border-color: transparent;
  background: linear-gradient(145deg, var(--lm-paper) 30%, color-mix(in srgb, var(--lm-soft) 15%, var(--lm-paper))) padding-box,
    conic-gradient(from 35deg, var(--lm-paper), var(--lm-warm), var(--lm-ice), var(--lm-paper), var(--lm-warm), var(--lm-paper)) border-box;
  box-shadow: inset 0 0 5px var(--lm-paper), 0 0 0 4px color-mix(in srgb, var(--lm-paper) 76%, transparent),
    0 6px 20px color-mix(in srgb, var(--lm-logo) 16%, transparent);
}
${graph} [data-lm-root] [data-lm-mark]::before {
  background: none; box-shadow: 0 0 24px color-mix(in srgb, var(--lm-logo) 30%, transparent);
}
${graph} [data-lm-root] [data-lm-mark]::after {
  inset: -8px; opacity: .62;
  background: conic-gradient(from 30deg, transparent, var(--lm-warm), transparent 34%, var(--lm-ice), transparent 60%, var(--lm-warm) 84%, transparent);
  mask: radial-gradient(closest-side, transparent calc(100% - 3.5px), var(--lm-ink) calc(100% - 1.5px), transparent);
}
/* The light travels around the fixed badge. Two small painted surfaces share
   the graph's visibility gate and leave the render tree when all work stops. */
${graph} [data-lm-halo] {
  position: absolute; inset: clamp(-15px, -2.9cqw, -11px);
  border-radius: 50%; corner-shape: round; pointer-events: none;
  opacity: .92;
}
${graph} [data-lm-halo=linked] { opacity: .65; }
${graph} [data-lm-halo=rest] { display: none; opacity: 0; }
${graph} [data-lm-veil], ${graph} [data-lm-port] {
  position: absolute; inset: 0; width: 100%; height: 100%;
  pointer-events: none; transform-origin: 50% 50%;
}
${graph} [data-lm-port] {
  opacity: 0;
  background: radial-gradient(ellipse 12% 9% at 91% 50%, var(--lm-white) 10%, var(--lm-warm) 43%, transparent);
}
@keyframes lumina-halo-silk {
  0% { transform: rotate(0deg); }
  50% { transform: rotate(166deg); }
  100% { transform: rotate(360deg); }
}
@keyframes lumina-halo-sheen {
  0% { transform: rotate(0deg); opacity: .95; }
  48% { transform: rotate(-145deg); opacity: .66; }
  100% { transform: rotate(-360deg); opacity: .95; }
}
${graph}[data-lm-playing] [data-lm-halo] {
  transition: opacity 340ms, display 340ms allow-discrete;
}
${graph}[data-lm-playing] [data-lm-veil=silk] { animation: lumina-halo-silk 4.8s linear infinite; }
${graph}[data-lm-playing] [data-lm-veil=sheen] { animation: lumina-halo-sheen 3.6s linear infinite; }
${graph}[data-lm-playing] [data-lm-root]:is(:hover,:focus-visible) [data-lm-halo=rest] {
  display: block; opacity: .72;
}
${graph}[data-lm-playing] [data-lm-root]:is(:hover,:focus-visible) [data-lm-halo=rest] [data-lm-veil] { animation-iteration-count: 1; }
@starting-style {
  ${graph}[data-lm-playing] [data-lm-root] [data-lm-halo],
  ${graph}[data-lm-playing] [data-lm-root]:is(:hover,:focus-visible) [data-lm-halo=rest] { opacity: 0; }
}
${team} [data-lm-tone=lead] .lumina-mark { display: flex; width: 64%; height: 64%; }
${team} [data-lm-tone=lead] .lumina-whale-body { width: 100%; height: 100%; }
${graph} [data-lm-node]:is(:hover,[aria-pressed=true]) [data-lm-mark] {
  scale: 1.06; outline: 1.5px solid var(--lm-tone); outline-offset: 3px;
}
${graph} [data-lm-node][aria-pressed=true] [data-lm-label] > span { color: color-mix(in srgb, var(--lm-tone) 80%, var(--lm-ink)); }
${graph} [data-lm-label] {
  font-size: clamp(13px, 3cqw, 15px);
  font-weight: 560;
  line-height: 1.4;
  display: grid;
  min-width: 0;
  gap: 3px;
  white-space: nowrap;
}
${graph} [data-lm-parent] [data-lm-label] {
  text-align: center;
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  width: 34cqw;
  top: calc(100% + 10px);
}
${graph} [data-lm-root] [data-lm-label] { top: calc(100% + 19px); }
${graph} [data-lm-label] > * { text-overflow: ellipsis; overflow: hidden; }
${graph} [data-lm-label] small { font-size: 12px; font-weight: 440; color: var(--dsw-alias-label-secondary, currentColor); }
${graph} [data-lm-label] small::before {
  content: ""; display: inline-block; width: 6px; height: 6px; border-radius: 50%; corner-shape: round;
  margin-right: 5px; vertical-align: .13em; background: currentColor; opacity: .78;
}
${graph} [data-lm-status=running] small { color: var(--lm-accent); }
${graph} [data-lm-status=failed] small { color: var(--dsw-alias-state-error-primary); }
${graph} [data-lm-status=done] small { color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 68%, var(--lm-ink)); }
${graph} :is([data-lm-status=approval],[data-lm-status=question],[data-lm-status=review]) small {
  color: color-mix(in srgb, var(--dsw-alias-state-warn-label) 82%, var(--lm-ink));
}
@container lumina-graph (max-width: 340px) {
  ${graph} [data-lm-label] small { font-size: 11px; }
  ${graph} [data-lm-label] small::before { display: none; }
}

/* A stationary fold and a masked layer of light share the same silhouette. */
${graph} [data-lm-rest] { opacity: .39; }
${graph} [data-lm-selected=true] [data-lm-rest] { opacity: .66; }
${graph} :is([data-lm-lit], [data-lm-pulse]) { visibility: hidden; }
${graph} [data-lm-active=true] :is([data-lm-lit], [data-lm-pulse]) { visibility: visible; }
${graph} [data-lm-fill] { transform: translateX(-592px); }
${graph} [data-lm-flash] { transform: translateX(8px); }
${graph} [data-lm-active=true] [data-lm-fill] { transform: translateX(0); }
${graph} [data-lm-active=true] [data-lm-flash] { transform: translateX(646px); }
${graph} [data-lm-pulse] { display: none; }
${graph}[data-lm-playing] [data-lm-pulse] { display: initial; }
@keyframes lumina-team-sweep { from { transform: translateX(12px); } to { transform: translateX(655px); } }
${graph}[data-lm-playing] [data-lm-sweep] {
  animation: lumina-team-sweep 2.8s cubic-bezier(.26,.22,.67,.84) var(--lm-phase) infinite;
  transition: opacity 140ms linear calc(500ms + var(--lm-stagger));
}
@starting-style { ${graph}[data-lm-playing] [data-lm-sweep] { opacity: 0; } }
${graph}[data-lm-playing] [data-lm-node] {
  transition: transform 240ms cubic-bezier(.22,.72,.23,1), translate 190ms cubic-bezier(.22,.72,.23,1);
}
${graph}[data-lm-playing] [data-lm-wires] path { transition: d 240ms cubic-bezier(.22,.72,.23,1); }
${graph}[data-lm-playing] [data-lm-rest] { transition: opacity 180ms ease-out; }
${graph}[data-lm-playing] [data-lm-mark] { transition: color 180ms, scale 220ms cubic-bezier(.16,.73,.32,1.4); }
${graph}[data-lm-playing] [data-lm-mark]::before, ${graph}[data-lm-playing] [data-lm-mark]::after { transition: opacity 210ms; }
${graph}[data-lm-playing] [data-lm-node]:not([data-lm-parent])[data-lm-status=running] [data-lm-mark] { transition-delay: calc(304ms + var(--lm-stagger)), 0ms; }
${graph}[data-lm-playing] [data-lm-node]:not([data-lm-parent])[data-lm-status=running] [data-lm-mark]::before { transition-delay: calc(304ms + var(--lm-stagger)); }
${graph}[data-lm-playing] :is([data-lm-lit], [data-lm-pulse]) { transition: visibility 0s 440ms; }
${graph}[data-lm-playing] [data-lm-active=true] :is([data-lm-lit], [data-lm-pulse]) { transition-delay: 0s; }
${graph}[data-lm-playing] :is([data-lm-fill], [data-lm-flash]) {
  transition: transform 440ms cubic-bezier(.43,.08,.34,1);
}
${graph}[data-lm-playing] [data-lm-active=true] :is([data-lm-fill], [data-lm-flash]) {
  transition-duration: 570ms;
  transition-delay: var(--lm-stagger);
}
@media (prefers-reduced-motion: reduce) {
  ${graph} *, ${graph} *::before, ${graph} *::after { animation: none !important; transition: none !important; }
  ${graph} [data-lm-pulse] { display: none; }
}
`
