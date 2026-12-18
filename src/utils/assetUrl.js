// Resolves a public asset path against the app's base URL.
// Vite serves the public folder from the site root, so a "public" path prefix
// only works in dev - this strips it and prefixes import.meta.env.BASE_URL.
export function assetUrl(path) {
  const raw = String(path == null ? '' : path).replace(/\\/g, '/');
  const clean = raw.replace(/^\/?public\//i, '').replace(/^\/+/, '');
  const base = import.meta.env.BASE_URL || '/';
  return (base.endsWith('/') ? base : base + '/') + clean;
}
