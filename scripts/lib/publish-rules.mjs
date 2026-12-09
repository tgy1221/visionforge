// Which built files must never be published (scripts/check.mjs fails the build on them).
// Paths are relative to _site/, with / separators.

const NON_SITE = /\.(md|mjs|cjs|ts|json|lock|yml|yaml|env)$/i;

// The districts demo loads its place list and map data as JSON. Only those two spots may publish .json;
// the data is derived from OpenStreetMap and carries no names, queries or anything private.
const DISTRICTS_JSON = /^demos\/districts\/(data\/)?[^/]+\.json$/;

export function isNonSiteFile(path) {
  if (path.split('/').some((p) => p.startsWith('.'))) return true;
  if (path.startsWith('outreach/')) return true;
  if (DISTRICTS_JSON.test(path)) return false;
  return NON_SITE.test(path);
}
