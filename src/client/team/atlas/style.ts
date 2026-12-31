export const atlasStyle = `
@keyframes lm-atlas-turn-silk {
  0%,
  100% {
    d: var(--pose0);
  }
  12.5% {
    d: var(--pose1);
  }
  25% {
    d: var(--pose2);
  }
  37.5% {
    d: var(--pose3);
  }
  50% {
    d: var(--pose4);
  }
  62.5% {
    d: var(--pose5);
  }
  75% {
    d: var(--pose6);
  }
  87.5% {
    d: var(--pose7);
  }
}
@keyframes lm-atlas-thread-light {
  from {
    stroke-dashoffset: 24;
  }
  to {
    stroke-dashoffset: -106;
  }
}
@keyframes lm-atlas-travel {
  from {
    transform: translateX(calc(-0.5 * var(--run)));
  }
  to {
    transform: translateX(var(--run));
  }
}
@keyframes lm-atlas-light-up {
  from {
    opacity: 0.28;
  }
  to {
    opacity: 1;
  }
}
@keyframes lm-atlas-emerge {
  from {
    opacity: 0.3;
    scale: 0.74;
  }
  to {
    opacity: 1;
    scale: 1;
  }
}
[data-lumina-atlas] {
  flex: 1;
  min-height: 0;
  position: relative;
  container: lumina-atlas / inline-size;
  isolation: isolate;
  .stage {
    position: absolute;
    inset: 0 0 75px;
    overflow: hidden;
    user-select: none;
    touch-action: pan-y;
    outline: none;
    padding: 0;
  }
  .stage[data-browse='true'] {
    cursor: grab;
    touch-action: none;
  }
  .stage[data-dragging='true'] {
    cursor: grabbing;
  }
  .stage[data-dragging='true'] * {
    transition: none !important;
    pointer-events: none;
  }
  .projection,
  .handoff,
  .orbits,
  .links {
    position: absolute;
    inset: 0;
    pointer-events: none;
    overflow: visible;
  }
  .handoff {
    width: 100%;
    height: 100%;
    fill: none;
    stroke-linecap: round;
  }
  .handoff path {
    stroke: color-mix(in srgb, var(--lm-tone) 70%, var(--lm-iris));
  }
  .handoff circle {
    fill: var(--lm-tone);
  }
  .orbits ellipse,
  .ray path {
    vector-effect: non-scaling-stroke;
  }
  .orbits {
    stroke: var(--orbit);
    fill: none;
    stroke-width: 0.85;
  }
  .fold {
    animation: lm-atlas-turn-silk var(--turn) linear var(--phase) infinite;
  }
  .ray .flux {
    animation: lm-atlas-travel 2.6s cubic-bezier(0.3, 0.18, 0.45, 0.9) infinite;
  }
  .shuttle {
    animation: lm-atlas-thread-light linear infinite;
  }
  .silk {
    pointer-events: none;
  }
  .point {
    position: absolute;
    left: -6px;
    top: -6px;
    width: 12px;
    height: 12px;
    --lm-icon: var(--diameter);
    outline: none !important;
    z-index: 1;
  }
  .point[data-lm-status='running'],
  .point[data-lm-status='failed'] {
    z-index: 2;
  }
  .point.lead {
    z-index: 3;
  }
  .point[data-dim='true'] {
    opacity: 0.19;
  }
  .point[data-current='true'],
  .point:hover {
    z-index: 4;
    opacity: 1;
  }
  .point .target {
    position: absolute;
    left: calc((12px - max(12px, var(--diameter))) / 2);
    top: calc((12px - max(12px, var(--diameter))) / 2);
    display: grid;
    place-items: center;
    flex: none;
    width: max(12px, var(--diameter));
    height: max(12px, var(--diameter));
    border-radius: 50%;
  }
  .point .target > :is(.bead, [data-lm-mark]) {
    grid-area: 1 / 1;
  }
  .point.glyph .bead,
  .point:is(.star, .orb) [data-lm-mark] {
    visibility: hidden;
    opacity: 0;
    transform: scale(0.48);
    border-radius: 50%;
  }
  .point .target::after {
    position: absolute;
    content: '';
    inset: -3px;
    border: 1.5px solid transparent;
    border-radius: 50%;
    pointer-events: none;
  }
  .point:focus-visible .target::after,
  .point[aria-pressed='true'] .target::after {
    border-color: var(--blue);
  }
  .point.glyph .target::after {
    border-radius: 32%;
  }
  .point.lead .target::after {
    inset: -12px;
  }
  .point.glyph[data-lm-status='running'] [data-lm-mark] {
    box-shadow:
      0 0 0 3px var(--paper),
      0 0 0 4px color-mix(in srgb, var(--lm-tone) 58%, transparent),
      0 4px 20px color-mix(in srgb, var(--lm-tone) 32%, transparent);
  }
  .point.glyph[data-lm-status='running'] [data-lm-mark]::before {
    background: linear-gradient(155deg, color-mix(in srgb, var(--lm-tone) 55%, white), var(--lm-tone));
    box-shadow: inset 0 2px 3px #ffffff91;
  }
  .point.glyph[data-lm-status='running'] [data-lm-mark] {
    color: white;
  }
  .point.glyph[data-lm-status='failed'] [data-lm-mark] {
    outline: 1.5px solid var(--red);
    outline-offset: 2px;
  }
  .errorFlag {
    font: 700 10px/14px system-ui;
    position: absolute;
    top: -6px;
    right: -6px;
    background: var(--red);
    color: var(--paper);
    width: 14px;
    border-radius: 50%;
    box-shadow: 0 0 0 1.5px var(--paper);
  }
  .bead {
    width: var(--diameter);
    height: var(--diameter);
    border-radius: 50%;
    display: block;
    background:
      radial-gradient(ellipse 32% 26% at 31% 23%, #fff 2%, #ffffffb8 28%, transparent 85%),
      radial-gradient(ellipse 66% 36% at 57% 82%, #fff9, transparent 85%),
      linear-gradient(135deg, transparent 34%, #ffffff5c 48%, transparent 56%),
      radial-gradient(circle at 39% 48%, color-mix(in srgb, var(--lm-tone) 66%, white), var(--lm-tone) 76%);
    box-shadow:
      inset 0 0 1px 1px #ffffff5c,
      0 1px 3px color-mix(in srgb, var(--lm-tone) 32%, transparent),
      0 0 11px color-mix(in srgb, var(--lm-tone) 24%, transparent);
  }
  .point.star .bead {
    opacity: 0.89;
  }
  .point:is([data-lm-status='running'], [data-lm-status='failed']) .bead {
    opacity: 1;
    outline: 1.5px solid var(--status);
    outline-offset: 2px;
    box-shadow:
      0 0 0 2px var(--paper),
      0 0 16px var(--status);
  }
  .point .caption {
    position: absolute;
    display: grid;
    place-content: center;
    gap: 1px;
    white-space: nowrap;
    text-align: center;
    font-size: 12px;
    font-weight: 530;
    text-shadow:
      0 1px 5px var(--paper),
      0 0 5px var(--paper),
      0 0 4px var(--paper);
    color: var(--muted);
  }
  .point .caption :is(span, small) {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .point[data-lm-status='running'] .caption,
  .point.lead .caption,
  .point[data-current='true'] .caption {
    font-weight: 620;
    color: var(--ink);
  }
  .point[data-lm-status='failed'] .caption {
    color: var(--red);
  }
  .point.lead .caption,
  .stage[data-fan='true'] .point .caption {
    font-size: 14px;
  }
  .stage[data-fan='false'] .point.lead .caption {
    background: var(--glass);
    border-radius: 12px;
    box-shadow: 0 0 10px 2px var(--glass);
  }
  .stage[data-fan='true'] .point:not(.lead) .caption {
    text-align: left;
    justify-content: start;
  }
  .caption small {
    color: var(--status);
    font-weight: 450;
    font-size: 12px;
  }
  .lead .caption small {
    justify-content: center;
  }
  .stage[data-lm-playing][data-camera] :is(.point, .projection) {
    transition:
      transform 0.38s cubic-bezier(0.23, 0.75, 0.23, 1),
      opacity 0.2s;
  }
  .stage[data-lm-playing] :is(.ray, .point) {
    transition: opacity 0.2s;
  }
  .stage[data-lm-playing] .point:not(.lead) .target > :is(.bead, [data-lm-mark]) {
    transition:
      opacity 0.18s ease,
      visibility 0.2s,
      transform 0.26s cubic-bezier(0.2, 0.78, 0.27, 1),
      border-radius 0.2s;
  }
  .stage[data-lm-playing] .caption {
    animation: lm-atlas-emerge 0.22s ease-out;
  }
  .stage[data-lm-playing] .ray[data-broad='true'] > g {
    animation: lm-atlas-light-up 0.26s ease-out;
  }
  .zoom,
  .peek,
  .candidates,
  .exitBrowse,
  .toRoot {
    position: absolute;
    z-index: 6;
    background: var(--glass);
    border: 1px solid var(--line);
    box-shadow: var(--shadow);
    backdrop-filter: blur(15px);
  }
  .peek {
    width: min(222px, 95%);
    min-height: 80px;
    pointer-events: none;
    border-radius: 13px;
    padding: 10px 12px;
    font-size: 12px;
    color: var(--muted);
  }
  .peek > div {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--ink);
    font-size: 14px;
  }
  .peek p {
    margin-top: 3px;
    color: var(--ink);
  }
  .peek [data-lm-badge],
  .candidates [data-lm-badge] {
    --lm-icon: 22px;
  }
  .candidates {
    display: grid;
    gap: 4px;
    border-radius: 12px;
    max-height: 165px;
    overflow: auto;
    width: 202px;
  }
  .candidates button {
    height: 40px;
    justify-content: flex-start;
    padding: 6px;
  }
  .zoom {
    bottom: 24px;
    left: 50%;
    transform: translateX(-50%);
    gap: 3px;
    padding: 5px 7px;
    border-radius: 14px;
  }
  .zoom i {
    margin: 0 3px;
    height: 17px;
  }
  .percent,
  .fit {
    height: 32px;
    font-variant-numeric: tabular-nums;
    font-size: 13px;
    border-radius: 7px;
    white-space: nowrap;
  }
  .percent {
    width: 49px;
  }
  .fit {
    padding: 0 7px;
  }
  .exitBrowse {
    left: 18px;
    bottom: 77px;
  }
  .toRoot {
    right: 18px;
    top: 12px;
  }
  @container lumina-atlas (max-width:820px) {
    .stage {
      bottom: 54px;
    }
    .zoom {
      bottom: 9px;
      padding: 3px 5px;
      border-radius: 11px;
    }
    .exitBrowse,
    .toRoot {
      bottom: auto;
      top: 4px;
      font-size: 11px;
      padding: 4px 8px;
    }
    .zoom button {
      height: 28px;
      font-size: 12px;
    }
    .point.lead .caption,
    .stage[data-fan='true'] .point .caption {
      font-size: 12px;
    }
    .caption small {
      font-size: 11px;
    }
  }
  @container lumina-atlas (max-width:380px) {
    .zoom .tool {
      width: 26px;
    }
    .zoom {
      gap: 1px;
    }
    .percent {
      width: 40px;
    }
    .fit {
      padding: 0 4px;
    }
  }

  .tool, .fit, .percent, .exitBrowse, .toRoot, .candidates button {
    display: inline-flex; align-items: center; justify-content: center; gap: 5px;
    text-align: center; color: var(--muted); flex: none;
  }
  .tool { width: 32px; height: 32px; border-radius: 7px; }
  .tool:disabled { opacity: .35; cursor: default; }
  .tool[aria-pressed=true] { color: var(--blue); background: var(--tint); }
  :is(.tool,.fit,.percent,.exitBrowse,.toRoot):hover:enabled { background: var(--tint); color: var(--blue); }
  .zoom { display: flex; align-items: center; max-width: 100%; }
  .zoom i { width: 1px; background: var(--line); }
  :is(.exitBrowse,.toRoot) { padding: 5px 9px; border-radius: 9px; font-size: 12px; }
  @container lumina-atlas (max-width: 262px) {
    .zoom i { display: none; }
    .zoom .tool { width: 24px; }
    .zoom .fit { padding-inline: 3px; }
  }
  @media (prefers-reduced-motion: reduce) {
    & *, & *::before, & *::after { animation: none !important; transition: none !important; }
  }
}
`
