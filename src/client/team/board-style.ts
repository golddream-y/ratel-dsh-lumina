import { atlasStyle } from './atlas/style.ts'

/** All layout breakpoints refer to the actual tab, including detached windows. */
export const boardStyle = `
:is([data-lumina-team], [data-lumina-team-empty]) [data-lt-signature] {
  display: inline-flex; align-items: center; gap: 4px; flex: none; white-space: nowrap;
  font-size: 13px; line-height: 20px; font-weight: 600; letter-spacing: -.25px;
  color: color-mix(in srgb, var(--dsw-alias-label-secondary) 80%, var(--dsw-alias-label-primary));
}
[data-lumina-team-empty] [data-lt-signature] { align-self: flex-end; }
[data-lumina-team] {
  --lt-fg: var(--dsw-alias-label-primary);
  --lt-bg: var(--dsw-alias-bg-base);
  --lt-muted: var(--dsw-alias-label-secondary);
  --lt-line: color-mix(in srgb, var(--lt-fg) 9%, transparent);
  --lt-blue: var(--dsw-alias-state-business-primary);
  --lt-tint: color-mix(in srgb, var(--lt-blue) 5%, var(--lt-bg));
  --lt-success: var(--dsw-alias-state-success-primary, var(--lt-blue));
  /* DSH's fixed diagnostics button occupies the bottom 15 + 36px, including mid-scroll. */
  --lt-clearance: 60px;
  container: lumina-team / inline-size;
  flex: 1; min-height: 0; min-width: 0; width: 100%; height: 100%;
  overflow: auto; overscroll-behavior: contain; scroll-padding: 10px 10px var(--lt-clearance);
  color: var(--lt-fg); background: var(--lt-bg); font: inherit; line-height: 1.45;
  -webkit-app-region: no-drag;
}
[data-lumina-team] .lt-body {
  --lt-gutter: clamp(14px, 4.8cqw, 42px);
  --lt-inset: max(0px, var(--lt-clearance) - var(--lt-gutter));
  box-sizing: border-box; padding: 0 var(--lt-gutter) var(--lt-clearance); max-width: 1380px; margin: auto;
  & *, & *::before, & *::after { box-sizing: border-box; }
  & :is(h1,h2,h3,p) { padding: 0; margin: 0; }
  & :where(button) {
    display: inline-flex; align-items: center; gap: 5px; min-width: 0; margin: 0; padding: 0; border: 0;
    background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer;
    border-radius: 7px;
  }
  & :is(button,summary):focus-visible { outline: 2px solid var(--lt-blue); outline-offset: 1px; }
  & svg { flex: none; pointer-events: none; }
  & .lt-intro, & .lt-title, & .lt-heading, & .lt-assignment > div {
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
  }
  & .lt-intro { padding: clamp(16px, 3.5vh, 34px) 0 8px; flex-wrap: wrap; row-gap: 6px; }
  & .lt-title { flex: 0 0 100%; min-width: 0; }
  & h1 { font-size: 21px; font-weight: 630; line-height: 1.4; letter-spacing: -.4px; }
  & h1 span + span { display: none; }
  & :is(h1, h2, .lt-owner > span[title], .lt-row strong, .lt-row small, .lt-job strong, .lt-job span) {
    display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  & .lt-meta { display: flex; font-size: 12px; color: var(--lt-muted); line-height: 20px; }
  & .lt-alert { display: inline-flex; align-items: center; gap: 4px; color: var(--dsw-alias-state-warn-label, var(--lt-muted)); }
  & .lt-alert::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: var(--dsw-alias-state-warn-primary, currentColor); flex: none; }
  & .lt-alert svg, & .lt-link svg { width: 13px; }
  & .lt-toggle { display: flex; padding: 3px; border-radius: 10px; font-size: 13px; color: var(--lt-muted); background: color-mix(in srgb, var(--lt-fg) 6%, transparent); }
  & .lt-toggle button { padding: 5px 13px; white-space: nowrap; }
  & .lt-toggle button[aria-pressed=true] { background: var(--lt-bg); color: var(--lt-fg); font-weight: 550; box-shadow: 0 1px 4px var(--lt-line); }
  & .lt-warning { display: flex; align-items: center; gap: 10px; font-size: 12px; color: var(--lt-muted); }
  & [data-team-graph] { container: lumina-graph / inline-size; min-width: 0; padding-block: 10px; }
  & [data-lumina-atlas] {
    --ink: var(--lt-fg); --muted: var(--lt-muted); --paper: var(--lt-bg);
    --blue: var(--lt-blue); --tint: var(--lt-tint); --line: var(--lt-line);
    --glass: color-mix(in srgb, var(--lt-bg) 92%, transparent);
    --shadow: 0 4px 16px var(--lt-line);
    --orbit: color-mix(in srgb, var(--lt-blue) 12%, transparent);
    --green: var(--lt-success); --red: var(--dsw-alias-state-danger-label, var(--lm-coral));
    --faint: var(--lt-muted);
    height: clamp(290px, min(57vh, 112cqw + 62px), 545px);
    border-radius: 16px;
    background: radial-gradient(ellipse at center, var(--lt-tint), transparent 78%);
  }
  & .lt-find { display: flex; flex-wrap: wrap; align-items: start; margin-bottom: 4px; }
  & .lt-find-panel {
    flex: 1 0 100%; margin-block: 4px 7px; padding: 6px;
    border: 1px solid var(--lt-line); border-radius: 10px; background: var(--lt-bg); font-size: 13px;
  }
  & .lt-find-panel input {
    width: 100%; padding: 6px 8px; border: 1px solid var(--lt-line); border-radius: 6px;
    font: inherit; background: var(--lt-tint); color: var(--lt-fg);
  }
  & .lt-find-panel ul { list-style: none; margin: 6px 0 0; padding: 0; max-height: 170px; overflow: auto; }
  & .lt-find-panel li button { width: 100%; min-height: 36px; padding: 3px 6px; overflow-wrap: anywhere; }
  & .lt-find-panel li button:hover { background: var(--lt-tint); }
  & .lt-find-panel small { display: block; color: var(--lt-muted); }
  & .lt-find-panel [data-lm-badge] { --lm-icon: 22px; }
  & .lt-lineage {
    display: flex; flex-wrap: wrap; align-items: center; gap: 3px 8px;
    padding-block: 6px; font-size: 12px; color: var(--lt-muted); overflow-wrap: anywhere;
  }
  & .lt-lineage button { min-height: 22px; font-size: inherit; color: var(--lt-blue); overflow-wrap: anywhere; }
  & .lt-lineage button::after { content: "›"; color: var(--lt-muted); }
  & .lt-heading { min-height: 51px; border-bottom: 1px solid var(--lt-line); margin-top: 12px; }
  & h2 { font-size: 16px; font-weight: 600; min-width: 0; }
  & .lt-heading > span { display: inline-flex; align-items: center; flex: none; gap: 10px; font-size: 12px; color: var(--lt-muted); font-variant-numeric: tabular-nums; }
  & .lt-heading > span > i { width: 58px; height: 5px; background: var(--lt-line); border-radius: 3px; mask: repeating-linear-gradient(90deg,currentColor 0 12px,transparent 12px 15px); }
  & .lt-heading i i { display: block; height: 100%; background: var(--lt-success); }
  & :is(.lt-link,.lt-all) { color: var(--lt-blue); font-size: 13px; min-height: 28px; overflow-wrap: anywhere; }
  & .lt-all { flex: none; }
  & .lt-heading:has(.lt-all), & .lt-profile li, & .lt-assignment > div {
    padding-inline-end: var(--lt-inset);
  }
  & .lt-assignment > div { flex-wrap: wrap; row-gap: 4px; }
  & .lt-assignment .lt-link, & .lt-extra .lt-link { max-width: 100%; }
  & .lt-extra:has(> .lt-link) { padding-inline-end: var(--lt-inset); }
  & .lt-assignment { padding: 12px 0; border-bottom: 1px solid var(--lt-line); font-size: 13px; color: var(--lt-muted); }
  & .lt-assignment > div > span { display: inline-flex; align-items: center; gap: 8px; flex: none; }
  & .lt-assignment [data-lm-badge] { --lm-icon: 25px; }
  & .lt-assignment p { margin-top: 6px; white-space: pre-wrap; overflow-wrap: anywhere; }
  & .lt-note { padding: 20px 0; text-align: center; font-size: 13px; color: var(--lt-muted); }
  &:has(> .lt-empty-tasks) {
    min-height: 100%; display: flex; flex-direction: column;
    padding-bottom: clamp(10px, 100vh - 405px, var(--lt-clearance));
  }
  & .lt-empty-tasks {
    flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
    padding-block: 18px clamp(12px, 6vh, 80px); text-align: center;
  }
  & .lt-empty-tasks img {
    width: min(70%, 310px, 54vh); height: auto; pointer-events: none; user-select: none;
  }
  & .lt-empty-tasks h2 { margin-top: 18px; font-size: 17px; }
  & .lt-empty-tasks p {
    margin-top: 6px; max-width: 23em; color: var(--lt-muted); font-size: 13px; line-height: 1.65; text-wrap: balance;
  }
  & .lt-profile { min-width: 0; }
  & .lt-profile ul { margin: 0; padding: 0; list-style: none; }
  & .lt-profile li { display: flex; align-items: center; gap: 12px; }
  & .lt-profile li + li { border-top: 1px solid var(--lt-line); }
  & .lt-summary { flex: 1; gap: 10px; padding-block: 12px; min-height: 50px; overflow-wrap: anywhere; }
  & .lt-summary [data-lm-badge] { width: 32px; justify-content: center; }
  & .lt-summary [data-lm-badge]:not([data-lm-tone=lead]) { --lm-icon: 26px; }
  & .lt-info { display: grid; min-width: 0; grid-template-columns: minmax(0, 1fr); gap: 4px; }
  & .lt-name { display: flex; align-items: center; gap: 10px; }
  & .lt-summary[aria-pressed=true] .lt-name { flex-wrap: wrap; row-gap: 3px; }
  & .lt-summary strong { font-size: 14px; font-weight: 560; min-width: 0; }
  & .lt-summary:hover strong { color: var(--lt-blue); }
  & .lt-summary small { flex: none; display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--lt-muted); }
  & .lt-summary small::before { content: ""; width: 6px; height: 6px; border-radius: 50%; corner-shape: round; background: var(--lt-dot, currentColor); }
  & [data-lt-status=done] { --lt-dot: var(--lt-success); }
  & [data-lt-status=running] { --lt-dot: var(--lt-blue); }
  & [data-lt-status=failed] { --lt-dot: var(--dsw-alias-state-error-primary); }
  & :is([data-lt-status=approval],[data-lt-status=question],[data-lt-status=review]) { --lt-dot: var(--dsw-alias-state-warn-primary); }
  & .lt-name + span { font-size: 13px; color: var(--lt-muted); white-space: pre-wrap; line-height: 1.55; }
  & .lt-summary[aria-pressed=false] strong { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  & .lt-summary[aria-pressed=false] .lt-name + span { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  & .lt-profile .lt-link { flex: none; min-height: 32px; padding: 4px 7px; }
  & .lt-profile .lt-link:hover { background: var(--lt-tint); }
  & .lt-summary[aria-pressed=true] + .lt-link { background: var(--lt-tint); padding-inline: 10px; min-height: 32px; }
  & .lt-summary[aria-pressed=true] + .lt-link:hover { background: color-mix(in srgb, var(--lt-blue) 11%, var(--lt-bg)); }
  & .lt-record { border-bottom: 1px solid var(--lt-line); }
  & .lt-record:last-child { border-bottom: 0; }
  & .lt-row { display: flex; gap: 12px; width: 100%; min-height: clamp(60px, 8vh, 82px); padding: 9px 4px; }
  & .lt-row:hover, & .lt-related button:hover { background: var(--dsw-alias-interactive-bg-hover, var(--lt-line)); }
  & .lt-row[aria-expanded=true] { background: var(--lt-tint); border-radius: 10px 10px 0 0; }
  & .lt-row[aria-expanded=true] > svg { transform: rotate(90deg); }
  & .lt-row > svg { color: var(--lt-muted); }
  & .lt-row > span:first-child { display: inline-flex; }
  & .lt-row > span:first-child svg { width: 18px; height: 18px; }
  & .lt-row > span:nth-child(2) { min-width: 0; flex: 1; }
  & .lt-row strong { font-size: 14px; font-weight: 500; }
  & .lt-row small { color: var(--lt-muted); font-size: 12px; margin-top: 3px; }
  & .lt-owner { display: inline-flex; align-items: center; gap: 5px; font-size: 13px; color: var(--lt-muted); max-width: 34%; min-width: 0; }
  & .lt-owner [data-lm-badge] { --lm-icon: 20px; }
  & .lt-owner [data-lm-mark] > svg { width: 70%; height: 70%; }
  & .lt-extra { background: var(--lt-tint); border-radius: 0 0 11px 11px; padding: 0 18px 14px 34px; font-size: 13px; overflow-wrap: anywhere; }
  & .lt-extra :is(h3,summary) { font-weight: 500; font-size: 12px; color: var(--lt-muted); line-height: 1.7; }
  & .lt-extra p { white-space: pre-wrap; line-height: 1.7; margin-top: 4px; user-select: text; }
  & .lt-extra summary { cursor: pointer; }
  & .lt-extra .lt-link, & .lt-extra > div + div, & .lt-extra p + div { margin-top: 10px; }
  & .lt-related button { display: flex; gap: 6px; padding: 7px 0; width: 100%; color: var(--lt-blue); }
  & .lt-related button small { margin-left: auto; max-width: 45%; color: var(--lt-muted); font-size: 12px; }
  & .lt-closeup { background: var(--lt-tint); border-radius: 10px; padding: 12px 16px; font-size: 13px; overflow-wrap: anywhere; }
  & .lt-closeup h3, & .lt-closeup p { font-size: 12px; font-weight: 500; color: var(--lt-muted); }
  & .lt-closeup .lt-related { margin-top: 8px; }
  & .lt-closeup .lt-link { font-size: 14px; font-weight: 550; }
  & .lt-diagram { overflow: auto; max-height: 440px; }
  & .lt-diagram > div { position: relative; }
  & .lt-diagram > div > svg { width: 100%; height: 100%; position: absolute; inset: 0; color: color-mix(in srgb, var(--lt-muted) 75%, transparent); }
  & .lt-job {
    display: grid; grid-template-columns: minmax(0,1fr); justify-items: start; gap: 3px; position: absolute; transform: translate(-50%, -50%);
    height: 80px; padding: 8px 10px; background: var(--lt-bg); border: 1px solid var(--lt-line);
    border-radius: 12px; font-size: 13px; box-shadow: 0 2px 6px color-mix(in srgb, var(--lt-fg) 4%, transparent);
  }
  & .lt-job:hover, & .lt-job[aria-pressed=true] { border-color: var(--lt-blue); background: var(--lt-tint); }
  & .lt-job strong { font-weight: 550; }
  & .lt-job span { color: var(--lt-muted); }
  & .lt-job span, & .lt-job small { font-size: 12px; }
  & .lt-job > * { max-width: 100%; }
  & .lt-job small { display: flex; align-items: center; gap: 5px; overflow: hidden; white-space: nowrap; }
  & .lt-job svg { width: 13px; height: 13px; }
  & [data-phase] { color: var(--lt-muted); }
  & [data-phase=done] { color: var(--lt-success); }
  & :is([data-phase=active],[data-phase=ready]) { color: var(--lt-blue); }
}
@container lumina-team (min-width: 900px) {
  [data-lumina-team] .lt-split { display: grid; grid-template-columns: minmax(0,1.18fr) minmax(0,1fr); align-items: start; gap: 32px; }
  [data-lumina-team] .lt-body .lt-heading { margin-top: 0; }
  [data-lumina-team] [data-team-graph] { position: sticky; top: 14px; }
  [data-lumina-team] .lt-profile:has(.lt-all) { position: sticky; top: 14px; }
}
@container lumina-team (max-width: 475px) {
  [data-lumina-team] .lt-body {
    & .lt-toggle button { font-size: 12px; padding-inline: 8px; }
    & .lt-row { gap: 7px; }
    & .lt-owner { font-size: 12px; }
    & .lt-owner > svg, & .lt-heading i, & .lt-job svg { display: none; }
    & h1 { font-size: 19px; }
    & .lt-job { padding-inline: 6px; font-size: 12px; }
    & .lt-extra { padding-inline: 12px; }
    & .lt-summary[aria-pressed=false] + .lt-link { justify-content: center; width: 32px; height: 32px; background: var(--lt-tint); }
    & .lt-summary[aria-pressed=false] + .lt-link svg { width: 16px; }
    & .lt-summary[aria-pressed=false] + .lt-link span { display: none; }
    & .lt-job small, & .lt-job span, & .lt-row small { font-size: 11px; }
  }
}
@container lumina-team (max-width: 379px) {
  [data-lumina-team] .lt-body {
    & .lt-profile li:has(.lt-summary[aria-pressed=true]) { flex-wrap: wrap; row-gap: 0; }
    & .lt-summary[aria-pressed=true] { flex-basis: 100%; }
    & .lt-summary[aria-pressed=true] + .lt-link { margin-left: 42px; }
    & .lt-name { flex-wrap: wrap; gap: 3px 6px; }
  }
}
@container lumina-team (max-width: 475px) or (min-width: 900px) {
  [data-lumina-team] .lt-body h1:has(span + span) span:first-child { display: none; }
  [data-lumina-team] .lt-body h1 span + span { display: inline; }
}
` + atlasStyle
