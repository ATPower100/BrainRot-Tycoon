/** Inline SVG art. Colors come from CSS so themes can change them. */
import type { Character } from '../config.ts';

/** A goober: the wobbly little employee who digs with a giant spoon. */
export const goober = (hue: number) => `
<svg class="goober" viewBox="0 0 60 64" style="--h:${hue}" aria-hidden="true">
  <g class="legs" stroke="#160a33" stroke-width="5" stroke-linecap="round">
    <path class="leg a" d="M23 50v9"/><path class="leg b" d="M36 50v9"/>
  </g>
  <path class="skin" d="M12 34c0-14 7-22 18-22s18 8 18 22c0 12-5 19-18 19S12 46 12 34z" stroke="#160a33" stroke-width="3"/>
  <circle cx="26" cy="31" r="6.5" fill="#fff" stroke="#160a33" stroke-width="2"/>
  <circle cx="40" cy="29" r="8.5" fill="#fff" stroke="#160a33" stroke-width="2"/>
  <circle cx="28" cy="32" r="2.6" fill="#160a33"/><circle cx="43" cy="30" r="3" fill="#160a33"/>
  <path d="M27 43q6 5 13-1" fill="none" stroke="#160a33" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M15 20c1-11 9-15 16-15s14 5 15 14z" fill="#ffe600" stroke="#160a33" stroke-width="3" stroke-linejoin="round"/>
  <circle cx="31" cy="11" r="3.4" fill="#fff" stroke="#160a33" stroke-width="1.6"/>
  <g class="spoon"><path d="M40 44L55 26" stroke="#160a33" stroke-width="6" stroke-linecap="round"/>
  <path d="M40 44L55 26" stroke="#dfe7ff" stroke-width="2.6" stroke-linecap="round"/>
  <ellipse cx="55" cy="22" rx="4.6" ry="7" transform="rotate(35 55 22)" fill="#dfe7ff" stroke="#160a33" stroke-width="2"/></g>
  <circle class="helmet" cx="31" cy="27" r="25" fill="#bfe9ff38" stroke="#fff" stroke-width="2.4"/>
  <circle class="sack" cx="15" cy="42" r="8" stroke="#160a33" stroke-width="2.4"/>
</svg>`;

/** The wall of raw Aura at the end of each tunnel. */
export const crystals = `
<svg class="crystals" viewBox="0 0 70 78" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
  <g stroke="#160a33" stroke-width="2.5" stroke-linejoin="round">
    <path class="c1" d="M20 78l-8-22 9-16 11 14v24z"/>
    <path class="c2" d="M34 78l-4-42 13-24 13 22 2 44z"/>
    <path class="c1" d="M54 78l-2-28 10-14 8 10v32z"/>
  </g>
  <path d="M43 18l-6 18 3 30" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>
</svg>`;

export const cabin = `
<svg viewBox="0 0 48 52" aria-hidden="true">
  <path d="M24 0v8" stroke="#160a33" stroke-width="4"/>
  <rect x="3" y="7" width="42" height="42" rx="9" fill="#ff3fa4" stroke="#160a33" stroke-width="3"/>
  <rect x="9" y="13" width="30" height="17" rx="5" fill="#fff" stroke="#160a33" stroke-width="2"/>
  <circle cx="18" cy="21" r="4" fill="#160a33"/><circle cx="31" cy="21" r="4" fill="#160a33"/>
  <circle cx="19.5" cy="19.5" r="1.3" fill="#fff"/><circle cx="32.5" cy="19.5" r="1.3" fill="#fff"/>
  <path d="M19 26q5 3 10 0" fill="none" stroke="#160a33" stroke-width="2" stroke-linecap="round"/>
</svg>`;

/** The Content Farm: a barn with a satellite dish and a play button for a door. */
export const farm = `
<svg class="farm" viewBox="0 0 120 100" aria-hidden="true">
  <g stroke="#160a33" stroke-width="3" stroke-linejoin="round">
    <path d="M12 46h84v52H12z" fill="#ff4d5e"/>
    <path d="M4 48l24-30h52l24 30z" fill="#7b2dff"/>
    <rect x="34" y="60" width="40" height="38" rx="7" fill="#160a33"/>
    <path d="M47 69l17 10-17 10z" fill="#c6ff00"/>
    <circle cx="54" cy="35" r="7" fill="#00f0ff"/>
    <path d="M92 28V8" fill="none"/><path d="M80 4c0 16 12 22 24 16z" fill="#fff"/>
  </g>
  <circle class="blink" cx="96" cy="8" r="4" fill="#ffe600"/>
  <path d="M18 56h10M18 66h10M80 56h10M80 66h10" stroke="#ffb3bb" stroke-width="3" stroke-linecap="round"/>
</svg>`;

export const portrait = (c: Character) =>
  `<span class="portrait r-${c.rarity}${c.vip ? ' vip' : ''}" aria-hidden="true"><b>${c.art[0]}</b><i>${c.art[1]}</i></span>`;
