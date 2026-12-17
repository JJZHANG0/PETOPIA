const paths = {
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
