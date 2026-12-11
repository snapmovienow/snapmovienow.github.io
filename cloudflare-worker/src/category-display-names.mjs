const categoryActions = new Set([
  'get_live_categories', 'get_vod_categories', 'get_series_categories',
  'live_categories', 'vod_categories', 'series_categories'
]);

export function presentCategoryNames(action, rows) {
  if (!categoryActions.has(action) || !Array.isArray(rows)) return rows;
  return rows.map((row) => {
    const name = row?.category_name;
    if (typeof name !== 'string') return row;
    const remainder = name.replace(/(?<![\p{L}\p{M}\p{N}])canales(?![\p{L}\p{M}\p{N}])(?:\s*[-‐‑‒–—−]+\s*)?/giu, '');
    if (remainder === name) return row;
    const label = remainder.replace(/^[\s\-‐‑‒–—−]+|[\s\-‐‑‒–—−]+$/gu, '').replace(/\s{2,}/gu, ' ');
    return {...row, category_name: label || 'GENERAL'};
  });
}

export function presentCategoryText(action, body) {
  if (!categoryActions.has(action)) return body;
  let rows;
  try {
    rows = JSON.parse(body);
  } catch {
    return body;
  }
  return Array.isArray(rows) ? JSON.stringify(presentCategoryNames(action, rows)) : body;
}
