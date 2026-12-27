// Inline SVG icon set — no external requests, works offline.

const PATHS = {
  today: '<path d="M4 9v6M7.5 6.5v11M16.5 6.5v11M20 9v6M7.5 12h9"/>',
  plan: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/><path d="M8.5 15l2.2 2.2 4.3-4.4"/>',
  progress: '<path d="M4 20h16"/><path d="M7 20v-6M12 20V9M17 20V4"/>',
  settings: '<path d="M4 7h8M17 7h3M4 17h3M12 17h8"/><circle cx="14.5" cy="7" r="2.4"/><circle cx="9.5" cy="17" r="2.4"/>',
  check: '<path d="M4.5 12.5l5 5L19.5 6.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  arrowRight: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  chevronRight: '<path d="M9 5l7 7-7 7"/>',
  chevronLeft: '<path d="M15 5l-7 7 7 7"/>',
  chevronDown: '<path d="M5 9l7 7 7-7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.7 1.8M9.5 2.5h5M12 2.5V5M19 6l1.5 1.5"/>',
  bolt: '<path d="M13 2L4.5 13.5H11L10 22l9-12h-6.5L13 2z"/>',
  share: '<path d="M12 15V3M8 7l4-4 4 4M7 11H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-2"/>',
  download: '<path d="M12 3v12M8 11l4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  upload: '<path d="M12 15V3M8 7l4-4 4 4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 12a2 2 0 0 0 2 1.8h5.4a2 2 0 0 0 2-1.8l.8-12M10 11v5.5M14 11v5.5"/>',
  edit: '<path d="M4 20h4l11-11a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="M13.5 7.5l3 3"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4z"/><path d="M8 6H4.5v1.5A3.5 3.5 0 0 0 8 11M16 6h3.5v1.5A3.5 3.5 0 0 1 16 11M12 13v4M8.5 20h7M9.5 17h5v3h-5z"/>',
  reset: '<path d="M4 4v6h6"/><path d="M5.2 15a8 8 0 1 0 .8-7.2L4 10"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.7v.3"/>',
  warning: '<path d="M12 3.5L2.8 19.5h18.4L12 3.5z"/><path d="M12 9.5v4.5M12 16.8v.2"/>',
  flame: '<path d="M12 22c4 0 7-2.8 7-6.8 0-2.8-1.7-4.7-3.4-6.3C14.4 7.8 13.5 6 13.8 3c-3.2 1.5-5.5 4.2-5.5 7.4 0 .9.2 1.7.5 2.4-1-.3-1.7-1-2.2-2.1C5.4 12.2 5 13.7 5 15.3 5 19.2 8 22 12 22z"/>',
  sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12"/>',
  arrowUp: '<path d="M12 20V5M6 11l6-6 6 6"/>',
  arrowDown: '<path d="M12 4v15M6 13l6 6 6-6"/>',
  repeat: '<path d="M4 11a6 6 0 0 1 6-6h9M16 2l3 3-3 3M20 13a6 6 0 0 1-6 6H5M8 22l-3-3 3-3"/>',
  dumbbell: '<path d="M4 9v6M7.5 6.5v11M16.5 6.5v11M20 9v6M7.5 12h9"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 5h3M11 18.5h2"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2.5"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="0.8" fill="currentColor"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/><path d="M18.5 15.5l.7 2.3 2.3.7-2.3.7-.7 2.3-.7-2.3-2.3-.7 2.3-.7.7-2.3z"/>',
};

export function icon(name, size = 20, strokeWidth = 1.8, cls = '') {
  const body = PATHS[name] || PATHS.info;
  return `<svg class="ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

export function logoMark(size = 32) {
  return `<svg class="logo-mark" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <defs><linearGradient id="lg-plate" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff3a48"/><stop offset="1" stop-color="#d91623"/></linearGradient></defs>
    <circle cx="16" cy="16" r="14" fill="url(#lg-plate)"/>
    <circle cx="16" cy="16" r="8.7" fill="#09090b"/>
    <circle cx="16" cy="16" r="4.1" fill="#f02b38"/>
    <circle cx="16" cy="16" r="1.25" fill="#09090b"/>
  </svg>`;
}

export function bigPlateMark(size = 64) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
    <circle cx="32" cy="32" r="29" fill="#f02b38"/>
    <circle cx="32" cy="32" r="18.5" fill="#0a0a0c"/>
    <circle cx="32" cy="32" r="8.6" fill="#f02b38"/>
    <circle cx="32" cy="32" r="2.5" fill="#0a0a0c"/>
  </svg>`;
}
