/** A same-site path to return to after login. Rejects `//host`, `/\host`, spaces and control characters. */
export function safePath(next: string | null | undefined, fallback = "/account") {
  return next && /^\/(?![/\\])[\x21-\x7e]*$/.test(next) && !next.includes("\\") ? next : fallback;
}
