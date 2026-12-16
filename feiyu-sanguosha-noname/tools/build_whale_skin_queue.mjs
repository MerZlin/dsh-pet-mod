/* GPL-3.0-only. Build full 23-pack + workshop whale-cos manifest, queue and priority batches. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const work = path.join(root, 'artifacts/whale-cos');
const queuePath = path.join(work, 'queue.json');
const batchesPath = path.join(work, 'batches.json');
const manifestPath = path.join(root, 'extension/whale-skins.json');
const upCore = path.join(root, '_upstream/engine/apps/core');
const charDir = path.join(upCore, 'character');
const imgDir = path.join(upCore, 'image/character');

const PACK_PRIORITY = [
  'standard', 'shenhua', 'extra', 'newjiang', 'yijiang', 'sb', 'xianding',
  'refresh', 'huicui', 'sp', 'sp2', 'mobile', 'onlyOL', 'yingbian',
  'clan', 'shiji', 'bingshi', 'sixiang', 'jsrg', 'sxrm', 'collab', 'tw', 'offline',
];

const readJson = async (p, fallback = null) => {
  try {
    return JSON.parse(await fs.readFile(p, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT' && fallback !== null) return fallback;
    throw e;
  }
};

const writeJson = async (p, value) => {
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p + '.tmp', JSON.stringify(value, null, 2) + '\n', 'utf8');
  await fs.rename(p + '.tmp', p);
};

const identity = path.join(work, 'references/whale-reference.png');
await fs.mkdir(path.dirname(identity), { recursive: true });
const referenceArg = process.argv.indexOf('--reference');
if (referenceArg >= 0) await fs.copyFile(path.resolve(process.argv[referenceArg + 1]), identity);
await fs.access(identity);
const refHash = createHash('sha256').update(await fs.readFile(identity)).digest('hex');

const exportedCfg = await readJson(path.join(root, 'export/FeiyuSanguosha/resources/app/game/config.json'), null);
const upstreamCfg = await readJson(path.join(upCore, 'game/config.json'), {});
const enabledSet = new Set(exportedCfg?.characters || upstreamCfg.characters || PACK_PRIORITY);
const enabledPacks = [
  ...PACK_PRIORITY.filter(p => enabledSet.has(p)),
  ...[...enabledSet].filter(p => !PACK_PRIORITY.includes(p)),
];

// Pack Chinese names from package.js
const pkgJs = await fs.readFile(path.join(upCore, 'game/package.js'), 'utf8');
const packNames = { workshop: '肥鱼工坊' };
const charPkgBlock = pkgJs.match(/character:\s*\{([\s\S]*?)\n\t\},/)?.[1] || '';
for (const m of charPkgBlock.matchAll(/([a-zA-Z0-9_]+):\s*["']([^"']+)["']/g)) {
  packNames[m[1]] = m[2];
}

// Available upstream portrait files
const imgMap = new Map();
for (const name of await fs.readdir(imgDir)) {
  const ext = path.extname(name).toLowerCase();
  if (['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
    imgMap.set(path.basename(name, ext), { rel: `image/character/${name}`, repoRel: `_upstream/engine/apps/core/image/character/${name}` });
  }
}

// Merge translations across ALL packs
const translations = { std_nanhualaoxian: '标南华老仙' };
for (const dirent of await fs.readdir(charDir, { withFileTypes: true })) {
  if (!dirent.isDirectory()) continue;
  const tf = path.join(charDir, dirent.name, 'translate.js');
  try {
    const txt = await fs.readFile(tf, 'utf8');
    for (const m of txt.matchAll(/^\s*([a-zA-Z0-9_]+):\s*["']([^"'\n]+)["']/gm)) {
      if (!(m[1] in translations)) translations[m[1]] = m[2];
    }
  } catch {}
}

// Character titles across packs (useful for fallback descriptions)
const titles = {};
for (const dirent of await fs.readdir(charDir, { withFileTypes: true })) {
  if (!dirent.isDirectory()) continue;
  const tf = path.join(charDir, dirent.name, 'characterTitle.js');
  try {
    const txt = await fs.readFile(tf, 'utf8');
    for (const m of txt.matchAll(/^\s*([a-zA-Z0-9_]+):\s*["']([^"'\n]+)["']/gm)) {
      if (!(m[1] in titles)) titles[m[1]] = m[2];
    }
  } catch {}
}

// Character family map from replace.js for silhouette-only references
const replaceJs = await fs.readFile(path.join(charDir, 'replace.js'), 'utf8');
const familyById = new Map();
for (const m of replaceJs.matchAll(/^\t([a-zA-Z0-9_]+):\s*\[([^\]]+)\]/gm)) {
  const members = [...m[2].matchAll(/["']([a-zA-Z0-9_]+)["']/g)].map(x => x[1]);
  for (const member of members) familyById.set(member, members);
}

// Collect PVE fixed general IDs across fuqin-yizhou, baizhan, longnight
const pveIds = new Set();
const scanPveDir = async dir => {
  for (const ent of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) await scanPveDir(full);
    else if (/\.(js|mjs|json)$/.test(ent.name)) {
      const txt = await fs.readFile(full, 'utf8');
      for (const m of txt.matchAll(/['"]([a-zA-Z][a-zA-Z0-9_]{1,30})['"]/g)) pveIds.add(m[1]);
    }
  }
};
for (const ext of ['fuqin-yizhou', 'baizhan', 'longnight']) {
  await scanPveDir(path.join(root, 'extensions', ext)).catch(() => {});
}

// Load prior manifest, queue, target roster & workshop characters
const roster = await readJson(path.join(root, 'extension/target-roster.json'));
const targetRosterOrder = new Map(roster.entries.map((e, i) => [e.engine_id, { index: i, exchange: e.exchange_sources.length > 0, name: e.name }]));
const workshopChars = await readJson(path.join(root, 'extension/characters.json'), {});
const oldManifest = await readJson(manifestPath, { generals: [] });
const priorForms = new Map(oldManifest.generals.flatMap(g => g.forms.map(f => [f.id, f])));
const oldQueue = await readJson(queuePath, { items: [] });
const priorQueueItems = new Map(oldQueue.items.map(item => [item.form_id || item.engine_id, item]));

// Parse all selectable generals from the 23 enabled packs
function extractSubstitutes(indexText) {
  const subs = new Map();
  const m = indexText.match(/characterSubstitute:\s*\{/);
  if (!m) return subs;
  let i = m.index + m[0].length;
  let depth = 1;
  while (i < indexText.length && depth > 0) {
    if (indexText[i] === '{') depth++;
    else if (indexText[i] === '}') depth--;
    i++;
  }
  const block = indexText.slice(m.index + m[0].length, i - 1);
  for (const lm of block.matchAll(/([a-zA-Z0-9_]+):\s*\[([\s\S]*?)\](?=,\s*\n|\s*\n)/g)) {
    const sids = [...lm[2].matchAll(/\[\s*["']([a-zA-Z0-9_]+)["']/g)].map(x => x[1]);
    if (sids.length) subs.set(lm[1], sids);
  }
  return subs;
}

const rawGenerals = [];
const seenGenerals = new Set();

// Workshop威曹彰 first (preserves target-roster inclusion)
if (workshopChars.feiyu_yjcm_weicaozhang) {
  const wc = workshopChars.feiyu_yjcm_weicaozhang;
  seenGenerals.add('feiyu_yjcm_weicaozhang');
  rawGenerals.push({
    id: 'feiyu_yjcm_weicaozhang',
    name: wc.name || '威曹彰',
    pack: 'workshop',
    packName: packNames.workshop,
    sex: wc.sex || 'male',
    group: wc.group || 'wei',
    skills: wc.skills || [],
    title: '功武驰誉',
    runtimeOriginal: 'extension/肥鱼工坊/image/weicaozhang.png',
    repoOriginal: 'extension/image/weicaozhang.png',
    refMode: 'direct',
    sharedFrom: null,
    substitutes: [],
  });
}

for (const pk of enabledPacks) {
  const cf = path.join(charDir, pk, 'character.js');
  const txt = await fs.readFile(cf, 'utf8');
  let subs = new Map();
  try {
    subs = extractSubstitutes(await fs.readFile(path.join(charDir, pk, 'index.js'), 'utf8'));
  } catch {}
  for (const m of txt.matchAll(/^\t([a-zA-Z0-9_]+):\s*\{([\s\S]*?)^\t\},?/gm)) {
    const cid = m[1];
    const body = m[2];
    if (seenGenerals.has(cid)) continue;
    if (/isUnseen:\s*true/.test(body)) continue;
    seenGenerals.add(cid);
    const sex = body.match(/sex:\s*["']([^"']+)["']/)?.[1] || 'male';
    const group = body.match(/group:\s*["']([^"']+)["']/)?.[1] || 'qun';
    const skillsRaw = body.match(/skills:\s*\[([^\]]*)\]/)?.[1] || '';
    const skills = [...skillsRaw.matchAll(/["']([^"']+)["']/g)].map(x => x[1]);
    const direct = imgMap.get(cid);
    let runtimeOriginal = null;
    let repoOriginal = null;
    let refMode = 'direct';
    let explicitTargetStem = null;

    if (direct) {
      runtimeOriginal = direct.rel;
      repoOriginal = direct.repoRel;
    } else {
      const imgOverride =
        body.match(/img:\s*["']([^"']+)["']/)?.[1] ||
        body.match(/["']img:([^"']+)["']/)?.[1];
      const charAlias = body.match(/["']character:([^"']+)["']/)?.[1];
      if (imgOverride) {
        const stem = path.basename(imgOverride, path.extname(imgOverride));
        const found = imgMap.get(stem);
        if (found) {
          runtimeOriginal = found.rel;
          repoOriginal = found.repoRel;
          explicitTargetStem = stem;
        }
      } else if (charAlias && imgMap.has(charAlias)) {
        const found = imgMap.get(charAlias);
        runtimeOriginal = found.rel;
        repoOriginal = found.repoRel;
        explicitTargetStem = charAlias;
      }
      if (!runtimeOriginal) {
        const silSex = sex === 'female' ? 'female' : 'male';
        runtimeOriginal = `image/character/default_silhouette_${silSex}.jpg`;
        const fam = familyById.get(cid) || [];
        const famMember = fam.find(mem => mem !== cid && imgMap.has(mem));
        if (famMember) {
          repoOriginal = imgMap.get(famMember).repoRel;
          refMode = 'family';
        } else {
          repoOriginal = null;
          refMode = 'single';
        }
      }
    }

    const subIds = (subs.get(cid) || []).filter(s => s !== cid && imgMap.has(s));
    rawGenerals.push({
      id: cid,
      name: targetRosterOrder.get(cid)?.name || translations[cid] || cid,
      pack: pk,
      packName: packNames[pk] || pk,
      sex,
      group,
      skills,
      title: titles[cid] || '',
      runtimeOriginal,
      repoOriginal,
      refMode,
      explicitTargetStem,
      substitutes: subIds,
    });
  }
}

// Resolve explicitTargetStem -> sharedFrom only if target is itself a non-alias general in seenGenerals
const generalById = new Map(rawGenerals.map(g => [g.id, g]));
for (const g of rawGenerals) {
  if (g.explicitTargetStem && g.explicitTargetStem !== g.id && generalById.has(g.explicitTargetStem)) {
    const target = generalById.get(g.explicitTargetStem);
    if (!target.explicitTargetStem) {
      g.sharedFrom = g.explicitTargetStem;
      g.refMode = 'shared';
    }
  }
}

// Sort generals: original 66 target-roster first (keeps page-1 UX & existing tests stable),
// then PVE unskinned generals, then pack priority order.
const packRank = new Map(PACK_PRIORITY.map((p, idx) => [p, idx + 1]));
rawGenerals.sort((a, b) => {
  const ta = targetRosterOrder.has(a.id) ? targetRosterOrder.get(a.id).index : 999999;
  const tb = targetRosterOrder.has(b.id) ? targetRosterOrder.get(b.id).index : 999999;
  if (ta !== tb) return ta - tb;
  const pa = pveIds.has(a.id) ? 0 : 1;
  const pb = pveIds.has(b.id) ? 0 : 1;
  if (pa !== pb) return pa - pb;
  const ra = packRank.get(a.pack) ?? 999;
  const rb = packRank.get(b.pack) ?? 999;
  if (ra !== rb) return ra - rb;
  return a.id.localeCompare(b.id);
});

const claimedForms = new Set();
const generals = [];
const items = [];
const batchCounts = new Map();

function resolveBatchId(g, formId, isApproved) {
  if (isApproved) return 'approved-existing';
  if (formId === 'dc_sb_lusu_shadow' || pveIds.has(g.id)) return 'batch-00-pve-core';
  const idx = packRank.get(g.pack);
  if (idx) return `batch-${String(idx).padStart(2, '0')}-${g.pack}`;
  return `batch-99-${g.pack}`;
}

for (const g of rawGenerals) {
  if (claimedForms.has(g.id)) continue;
  claimedForms.add(g.id);
  const subForms = g.substitutes.filter(sid => !claimedForms.has(sid) && !generalById.has(sid));
  subForms.forEach(sid => claimedForms.add(sid));
  const formIds = [g.id, ...subForms];
  const rosterMeta = targetRosterOrder.get(g.id);
  const generalEntry = {
    id: g.id,
    name: g.name,
    pack: g.pack,
    packName: g.packName,
    exchange: Boolean(rosterMeta?.exchange),
    forms: [],
  };

  for (let fi = 0; fi < formIds.length; fi++) {
    const fid = formIds[fi];
    const isShadow = fi > 0;
    const prior = priorForms.get(fid);
    const prevQ = priorQueueItems.get(fid);
    const isApproved = prior?.status === 'approved' && Boolean(prior?.file);
    const label = formIds.length === 1 ? '原形态' : isShadow ? (formIds.length === 2 ? '暗形态' : `形态${fi + 1}`) : '明形态';
    const subImg = isShadow ? imgMap.get(fid) : null;
    const runtimeOriginal = isShadow ? subImg.rel : g.runtimeOriginal;
    const repoOriginal = isShadow ? subImg.repoRel : g.repoOriginal;
    const isLegacyPng = isApproved
      ? prior.file.endsWith('.png')
      : fid === 'dc_sb_lusu_shadow';
    const ext = isLegacyPng ? 'png' : 'webp';
    const sharedFrom = !isShadow && !isApproved ? g.sharedFrom || null : null;
    let outputFile;
    if (isApproved) {
      outputFile = prior.file;
    } else if (sharedFrom) {
      const targetPrior = priorForms.get(sharedFrom);
      outputFile = targetPrior?.status === 'approved' && targetPrior.file
        ? targetPrior.file
        : `skin/${sharedFrom}/鲸鱼娘.webp`;
    } else {
      outputFile = isShadow ? `skin/${g.id}/鲸鱼娘/${fid}.${ext}` : `skin/${g.id}/鲸鱼娘.${ext}`;
    }

    const batchId = sharedFrom ? 'shared-aliases' : resolveBatchId(g, fid, isApproved);
    batchCounts.set(batchId, (batchCounts.get(batchId) || 0) + 1);

    const formObj = isApproved
      ? { ...prior, id: fid, label, original: prior.original || runtimeOriginal }
      : {
          id: fid,
          label,
          original: runtimeOriginal,
          status: 'pending',
          file: null,
          position: [50, 25],
          ...(sharedFrom ? { sharedFrom } : {}),
        };
    generalEntry.forms.push(formObj);

    items.push({
      ...(prevQ || {}),
      engine_id: g.id,
      form_id: fid,
      name: g.name,
      label,
      pack: g.pack,
      pack_name: g.packName,
      sex: g.sex,
      group: g.group,
      title: g.title,
      skills: g.skills,
      batch: batchId,
      ref_mode: isShadow ? 'direct' : g.refMode,
      shared_from: sharedFrom,
      format: ext,
      original_image: repoOriginal,
      original_reference: prevQ?.original_reference || repoOriginal,
      identity_reference: 'references/whale-reference.png',
      reference_sha256: refHash,
      output: outputFile,
      status: formObj.status,
      raw_file: prevQ?.raw_file || null,
    });
  }
  generals.push(generalEntry);
}

const batches = [...batchCounts.entries()]
  .sort((a, b) => a[0].localeCompare(b[0]))
  .map(([id, count]) => ({ id, count }));

const approvedCount = items.filter(i => i.status === 'approved').length;
const sharedCount = items.filter(i => Boolean(i.shared_from)).length;
const pendingToGenerate = items.filter(i => i.status !== 'approved' && !i.shared_from).length;

await writeJson(queuePath, {
  version: 3,
  total: items.length,
  general_count: generals.length,
  approved: approvedCount,
  shared_aliases: sharedCount,
  pending_to_generate: pendingToGenerate,
  source: 'gflow-flow',
  roster_as_of: roster.as_of,
  items,
});
await writeJson(batchesPath, {
  version: 1,
  generals: generals.length,
  forms: items.length,
  approved: approvedCount,
  shared_aliases: sharedCount,
  pending_to_generate: pendingToGenerate,
  batches,
});
await writeJson(manifestPath, {
  version: 1,
  name: '鲸鱼娘 COS',
  targetGenerals: generals.length,
  targetImages: items.length,
  generals,
});

console.log(JSON.stringify({
  generals: generals.length,
  forms: items.length,
  approved: approvedCount,
  sharedAliases: sharedCount,
  pendingToGenerate,
  batchCount: batches.length,
  batches,
}, null, 2));
