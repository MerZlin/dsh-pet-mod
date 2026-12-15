/* GPL-3.0-only. Campaign choices use the engine's version-family registry. */
export function groupGenerals(ids, replacements) {
  const allowed = new Set(ids), byId = new Map(), families = new Map();
  for (const [key, versions] of Object.entries(replacements)) {
    const variants = versions.filter(id => allowed.has(id));
    if (!variants.length) continue;
    families.set(key, variants);
    for (const id of variants) byId.set(id, key);
  }
  const groups = [], seen = new Set();
  for (const id of ids) {
    const key = byId.get(id) || id;
    if (seen.has(key)) continue;
    seen.add(key); groups.push({ key, variants: families.get(key) || [id] });
  }
  return groups;
}

export function searchGeneralGroups(groups, query, names, versions) {
  const text = query.trim().toLowerCase();
  const matches = id => id.toLowerCase().includes(text) || (names[id] || '').toLowerCase().includes(text);
  return groups.flatMap(group => {
    const matching = group.variants.filter(matches);
    if (text && !matches(group.key) && !matching.length) return [];
    const familyName = (names[group.key] || '').toLowerCase();
    const exact = group.variants.find(id => id.toLowerCase() === text || (text !== familyName && (names[id] || '').toLowerCase() === text));
    const preferred = versions[group.key];
    const id = exact || (group.variants.includes(preferred) && (!text || matches(preferred) || matches(group.key)) ? preferred : matching[0] || group.variants[0]);
    return [{ ...group, id }];
  });
}
