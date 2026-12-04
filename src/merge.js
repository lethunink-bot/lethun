/* Three-way merge of a book: base (what we last loaded), mine (this device)
   and theirs (what someone else saved). Changes to different chapters, pages,
   cards or settings are combined automatically. Only when both people changed
   the same field of the same item is it reported as a conflict (mine is kept
   in the result for those). */

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const isIdList = (...arrs) => arrs.every((a) => Array.isArray(a) && a.every((x) => isObj(x) && x.id));

const IGNORE = new Set(['updatedAt', 'updatedBy', 'words', 'stats']);

function mergeList(base = [], mine, theirs, path, conflicts) {
  const bMap = new Map(base.map((x) => [x.id, x]));
  const mMap = new Map(mine.map((x) => [x.id, x]));
  const tMap = new Map(theirs.map((x) => [x.id, x]));
  const order = (list) => list.map((x) => x.id);
  let chosen = order(mine);
  if (same(order(base), order(mine))) chosen = order(theirs);

  const result = new Map();
  const ids = new Set([...mMap.keys(), ...tMap.keys()]);
  for (const id of ids) {
    const b = bMap.get(id);
    const m = mMap.get(id);
    const t = tMap.get(id);
    if (m && t) result.set(id, mergeVal(b, m, t, `${path}/${labelOf(m)}`, conflicts));
    else if (m) {
      if (b && same(b, m)) continue; // they deleted it and I didn't touch it
      result.set(id, m);
    } else if (t) {
      if (b && same(b, t)) continue; // I deleted it and they didn't touch it
      result.set(id, t);
    }
  }
  const out = [];
  for (const id of chosen) if (result.has(id)) out.push(result.get(id)), result.delete(id);
  // items only the other side added: put them after their neighbour from their list
  for (const id of order(theirs)) {
    if (!result.has(id)) continue;
    const idx = order(theirs).indexOf(id);
    const before = order(theirs)[idx - 1];
    const at = before ? out.findIndex((x) => x.id === before) : -1;
    out.splice(at + 1, 0, result.get(id));
    result.delete(id);
  }
  for (const v of result.values()) out.push(v);
  return out;
}

function labelOf(item) {
  return item.title || item.label || item.name || item.id;
}

export function mergeVal(base, mine, theirs, path, conflicts) {
  if (same(mine, theirs)) return mine;
  if (same(base, mine)) return theirs;
  if (same(base, theirs)) return mine;
  if (isIdList(mine, theirs)) return mergeList(Array.isArray(base) ? base : [], mine, theirs, path, conflicts);
  if (isObj(mine) && isObj(theirs)) {
    const out = {};
    const b = isObj(base) ? base : {};
    for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      if (path === '' && IGNORE.has(k)) {
        out[k] = mine[k];
        continue;
      }
      out[k] = mergeVal(b[k], mine[k], theirs[k], path ? `${path}.${k}` : k, conflicts);
    }
    return out;
  }
  conflicts.push(path);
  return mine;
}

function mergeStats(mine = {}, theirs = {}) {
  const days = { ...(theirs.days || {}) };
  for (const [d, v] of Object.entries(mine.days || {})) {
    const t = days[d];
    days[d] = t ? { start: Math.min(t.start, v.start), end: Math.max(t.end, v.end) } : v;
  }
  return { ...theirs, ...mine, days };
}

/* Returns { book, conflicts } where conflicts is a list of readable places. */
export function mergeBooks(base, mine, theirs) {
  const conflicts = [];
  const book = mergeVal(base || {}, mine, theirs, '', conflicts);
  book.stats = mergeStats(mine.stats, theirs.stats);
  const nice = [...new Set(conflicts.map((p) => p.split('/')[1]?.split('.')[0] || p.split('.')[0]))];
  return { book, conflicts: nice };
}
