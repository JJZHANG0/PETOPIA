const paths = {
  moon:'<path d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12ZM17 3v6m-3-3h6"/>',
  bow:'<rect x="10" y="9" width="4" height="6" rx="1"/><path d="M10 10Q1 1 2 12T10 14M14 10Q23 1 22 12T14 14M11 15l-4 6m6-6 4 6"/>',
  glasses:'<circle cx="6" cy="14" r="4"/><circle cx="18" cy="14" r="4"/><path d="M10 14q2-2 4 0M2 13l2-8h2m16 8-2-8h-2"/>',
  comb:'<path d="M3 14V7a2 2 0 0 1 2-2h16v4H3m0 0v9m3-9v9m3-9v9m3-9v9m3-9v9m3-9v9m3-9v9"/>',
  drops:'<path d="M9 3C7 7 3 11 3 15a6 6 0 0 0 12 0c0-4-4-8-6-12Z"/><circle cx="18" cy="7" r="3"/><path d="M6 15q0 3 3 3"/>',
  gift:'<path d="M3 8h18v4H3zM5 12v9h14v-9m-7-4v13M12 8C1 8 7-3 12 8c5-11 11 0 0 0Z"/>',
  cake:'<path d="M3 12l15-6 3 6v8H3zM3 12h18M3 16h18"/><circle cx="11" cy="6" r="2"/>',
  cup:'<path d="M3 9h14v4a7 7 0 0 1-14 0Zm14 1h2a3 3 0 0 1 0 6h-2M7 6q-2-2 0-4m6 4q-2-2 0-4M2 21h17"/>',
  lamp:'<path d="M12 2v2L5 9h14l-7-5M7 9l2 7h6l2-7m-5 7v5m-4 0h8"/>',
  thread:'<path d="M5 3h14v3H5zM5 18h14v3H5zM7 6v12m10-12v12M7 11l10-4M7 15l10-4M9 18l8-3M17 15q5 0 5 5"/>',
  shirt:'<path d="M9 3q3 5 6 0l7 4-3 5-2-1v10H7V11l-2 1-3-5Z"/>',
  overalls:'<path d="M6 3h3v5h6V3h3v6l2 12h-7l-1-6-1 6H4L6 9zM10 11h4"/>',
  coat:'<path d="M8 3h8l4 4 2 11-4 1-2-8v10H8V11L6 19l-4-1L4 7zM8 3l4 7 4-7m-4 7v11"/>',
  coin:'<circle cx="12" cy="12" r="10" fill="#ffdf90" stroke="#bc8133"/><path d="m12 6 4 6-4 6-4-6Z" fill="#d39737" stroke="#b77724"/>',
  bag: '<path d="M9 5V4a3 3 0 0 1 6 0v1M4 19v-8a8 7 0 0 1 16 0v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z"/><rect x="7" y="13" width="10" height="6" rx="2"/><path d="M9 9h6m-2 0v2"/>',
  arch: '<path d="M4 21V10a8 8 0 0 1 16 0v11M8 21V10a4 4 0 1 1 8 0v11M2 21h8m4 0h8M4 13h4m8 0h4"/>',
  map: '<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v16m6-14v16"/>',
  leaf: '<path d="M5 17C1 8 10 3 21 3c0 10-5 19-14 15M3 21 16 8"/>',
  pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.4"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  arrow: '<path d="M3 12h17m-6-6 6 6-6 6"/>',
  back: '<path d="M21 12H4m6-6-6 6 6 6"/>',
  upRight: '<path d="m5 19 14-14M6 5h13v13"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  plus: '<path d="M5 12h14m-7-7v14"/>',
  minus: '<path d="M5 12h14"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.8 8.2-2.3 5.3-5.3 2.3 2.3-5.3 5.3-2.3Z"/>',
  book: '<path d="M3 4c3.4-.7 6.4 0 9 2 2.6-2 5.6-2.7 9-2v15c-3.4-.7-6.4 0-9 2-2.6-2-5.6-2.7-9-2V4Zm9 2v15"/>',
  mouse: '<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 5v4"/>',
  paw: '<path d="M7.4 14.2c.9-1.2 2.2-3.2 4.6-3.2s3.7 2 4.6 3.2c1.4 1.9 2.9 3.4 1.8 5.2-1.5 2.4-4.2.4-6.4.4s-4.9 2-6.4-.4c-1.1-1.8.4-3.3 1.8-5.2Z"/><ellipse cx="4.2" cy="10.1" rx="1.9" ry="2.8" transform="rotate(-22 4.2 10.1)"/><ellipse cx="9.1" cy="6.1" rx="2" ry="3"/><ellipse cx="14.9" cy="6.1" rx="2" ry="3"/><ellipse cx="19.8" cy="10.1" rx="1.9" ry="2.8" transform="rotate(22 19.8 10.1)"/>',
  left: '<path d="m8 3-5 5 5 5M3 8h11a6 6 0 0 1 0 12h-3"/>',
  right: '<path d="m16 3 5 5-5 5m5-5H10a6 6 0 0 0 0 12h3"/>'
} as const

export type IconName = keyof typeof paths
export function icon(name: IconName) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" class="icon" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">' + paths[name] + '</svg>'
}

// Paw mark used on the official PETOPIA concept sheets.
export const gardenSeal = '<svg class="garden-seal" aria-hidden="true" viewBox="0 0 42 42"><rect x="1" y="1" width="40" height="40" rx="13" fill="#ce7c39"/><g fill="#fff6dc"><path d="M10.4 27.9c0-3.2 3-5.2 5.2-8.5 2.6-4 7.5-4 10.3 0 2.5 3.5 5.5 5.4 5.5 8.6 0 3.4-3.1 5.1-6.2 4.3-2.9-.8-5.9-.8-8.7 0-3.2.8-6.1-1.1-6.1-4.4Z"/><ellipse cx="9.9" cy="17.2" rx="3.3" ry="4.5" transform="rotate(-24 9.9 17.2)"/><ellipse cx="17.1" cy="10.8" rx="3.2" ry="4.4"/><ellipse cx="25.1" cy="10.8" rx="3.2" ry="4.4"/><ellipse cx="32.1" cy="17.2" rx="3.3" ry="4.5" transform="rotate(24 32.1 17.2)"/></g></svg>'
