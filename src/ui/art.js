// Original letterforms and pictograms. No network fonts, emoji or icon library.
export const wordmark = `<svg viewBox="-8 0 650 92" fill="currentColor" fill-rule="evenodd" class="wordmark" role="img" aria-label="Afterwake">
  <g transform="translate(22 6) skewX(-14)">
    <path d="M-8 80 17 0H48L71 80H49L45 64H17L12 80ZM21 47H41L32 13Z"/>
    <path d="M74 0H129V17H94V33H123V50H94V80H74Z"/>
    <path d="M133 0H195V17H174V80H154V17H133Z"/>
    <path id="aw-e" d="M199 0H255V17H219V31H250V47H219V63H256V80H199Z"/>
    <path d="M262 80V0H306L323 14V41L310 52 326 80H302L289 55H282V80ZM282 17V39H299L303 35V21L299 17Z"/>
    <path d="M326 0H348L356 56 368 0H389L400 56 410 0H431L412 80H388L378 35 368 80H344Z"/>
    <path d="M413 80 438 0H469L492 80H470L466 64H438L433 80ZM442 47H462L453 13Z"/>
    <path d="M495 0H515V31L537 0H561L531 39 560 80H535L515 49V80H495Z"/>
    <path d="M563 0H619L614 17H583V31H612V47H583V63H610L606 80H563Z"/>
  </g>
</svg>`;

export const crest = `<svg class="crest" viewBox="0 0 78 48" fill="currentColor" aria-hidden="true">
  <path fill="#FFBA7B" d="M25 16a14 14 0 1 1 28 0l-14 6z"/>
  <path d="M0 9 33 21 39 38 45 21 78 9 57 28 45 32 39 47 33 32 21 28Z"/>
  <path fill="#48efdb" d="M0 19 19 30 30 34 34 42 21 33ZM78 19 59 30 48 34 44 42 57 33Z"/>
</svg>`;

const paths = {
  play:'<path fill="currentColor" stroke="none" d="M5 2.5 21 12 5 21.5Z"/>',
  pause:'<path stroke-width="4" d="M8 4v16m8-16v16"/>',
  crew:'<circle cx="9" cy="7" r="3.6"/><path d="M2 20v-1a7 6 0 0 1 14 0v1M16 4a3.6 3.6 0 0 1 0 7m2 3q4 1 4 6"/>',
  settings:'<path d="M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',
  help:'<circle cx="12" cy="12" r="9.3"/><path d="M9 9a3 3 0 1 1 5.3 2Q12 12 12 13.5M12 17h.01"/>',
  sound:'<path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/>',
  mute:'<path d="M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5"/>',
  enter:'<path d="M20 5v9H4m5-5-5 5 5 5"/>',
  left:'<path d="m15 5-7 7 7 7"/>',right:'<path d="m9 5 7 7-7 7"/>',
  back:'<path d="M21 12H3m7-7-7 7 7 7"/>',
  retry:'<path d="M4 9a8.5 8.5 0 1 1 0 6m0-12v6h6"/>',
  tide:'<path d="M2 9c4 0 4-4 8-4s5 6 12 2M2 14c4 0 4-4 8-4s5 6 12 2M2 19c4 0 4-4 8-4s5 6 12 2"/>',
  star:'<path d="m12 1 2 8 8 3-8 2-2 9-2-9-8-2 8-3z"/>',
  dash:'<path stroke-width="2.4" d="m4 5 6 7-6 7m9-14 6 7-6 7"/>',
  quickfin:'<path d="M3 17 21 3l-6 15H3ZM4 21h16"/>',
  shell:'<path d="m12 2 8 4v6q0 6-8 10-8-4-8-10V6ZM8 11l4 5 4-5"/>',
  echo:'<circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="9"/>',
  fork:'<path d="M12 21V3m0 13L4 9V5m8 11 8-7V5"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M5 16H3V3h13v2"/>',
  plus:'<path d="M3 12h18M12 3v18"/>',close:'<path d="m5 5 14 14M5 19 19 5"/>',
  check:'<path d="m3 12 6 6L21 6"/>',
  expand:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>',
  shrink:'<path d="M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5"/>',
};

export function icon(name) {
  return `<svg class="glyph" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.star}</svg>`;
}

export const lesson = `<svg class="lesson" viewBox="0 0 220 126" aria-hidden="true">
  <defs>
    <pattern id="lattice" patternUnits="userSpaceOnUse" width="22" height="22"><path d="M11 9v4m-2-2h4" stroke="#477386"/></pattern>
  </defs>
  <rect width="220" height="126" fill="url(#lattice)"/>
  <path d="M34 109h90a42 42 0 1 0-42-42v42Z" fill="#FFDB78" fill-opacity=".15"/>
  <path d="M6 109h118a42 42 0 1 0-42-42v42" fill="none" stroke="#49efdb" stroke-width="3" class="loop-path" pathLength="100"/>
  <path d="M66 109h32" stroke="#FFDB78" stroke-width="3"/>
  <circle cx="82" cy="109" r="9" fill="none" stroke="#FFDB78" stroke-width="2"/>
  <path fill="#EEFFF6" d="m74 84 8 4 8-4-8 19Z"/>
  <g fill="#ff9877"><path d="m104 59 10 3 10-3-10 11Zm20 15 10 3 10-3-10 11Zm-2-33 10 3 10-3-10 11Z"/></g>
</svg>`;

// Draw only the actual best seal supplied by the simulation, not a stock circle.
export function bestLoop(points) {
  const pts = Array.isArray(points) ? points.filter(p => Number.isFinite(p.x) && Number.isFinite(p.z)) : [];
  if (pts.length < 3) return '';
  const x = pts.map(p => p.x), z = pts.map(p => p.z);
  const x0 = Math.min(...x), z0 = Math.min(...z);
  const w = Math.max(...x)-x0, h = Math.max(...z)-z0, k = 86 / Math.max(w,h,0.01);
  const path = pts.map(p => [50+(p.x-x0-w/2)*k,50+(p.z-z0-h/2)*k].map(n => n.toFixed(1)).join(',')).join(' ');
  return `<svg class="best-loop" viewBox="0 0 100 100" role="img" aria-label="Outline of your best loop"><polygon points="${path}" stroke="#ffdb78" stroke-width="2.2" stroke-linejoin="round" fill="#ffdb78" fill-opacity=".14"/></svg>`;
}
