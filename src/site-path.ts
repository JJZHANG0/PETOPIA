/** Resolve a path relative to the published garden (e.g. /PETOPIA/ on Pages). */
export function sitePath(path: string) {
  return import.meta.env.BASE_URL + path
}

/** Existing pet records may store a root-relative asset or portrait endpoint. */
export function mediaPath(path: string) {
  return /^\/(?:assets|api)\//.test(path) ? sitePath(path.slice(1)) : path
}
