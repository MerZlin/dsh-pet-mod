/* GPL-3.0-only. Separate installation validity from completion of generated artwork. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { buildCatalog } from '../extension/skin-core.mjs';

export async function auditSkins(root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')) {
const manifest = JSON.parse(await fs.readFile(path.join(root, 'extension/whale-skins.json'), 'utf8'));
const catalog = buildCatalog(manifest);
const roster = JSON.parse(await fs.readFile(path.join(root, 'extension/target-roster.json'), 'utf8'));
const expected = roster.entries.map(e => e.engine_id);
if (catalog.generals.size !== 66 || catalog.forms.size !== 76 || expected.some(id => !catalog.generals.has(id))) throw Error('Skin catalog does not match approved roster');
const hashes = new Map(), missing = [], ready = [];
for (const [id, { form }] of catalog.forms) {
  if (form.status !== 'approved') { missing.push(id); continue; }
  const file = path.join(root, 'extension', form.file);
  const bytes = await fs.readFile(file);
  const sha = createHash('sha256').update(bytes).digest('hex');
  if (sha !== form.sha256) throw Error('Image checksum mismatch: ' + id);
  if (hashes.has(sha)) throw Error('Duplicate image: ' + id + ' / ' + hashes.get(sha));
  hashes.set(sha, id);
  if (bytes.subarray(1, 4).toString() !== 'PNG' || bytes.readUInt32BE(16) !== 700 || bytes.readUInt32BE(20) !== 932) throw Error('Invalid runtime portrait: ' + id);
  if (form.source !== 'gemini-desktop' || ['identity','costume','pose','anatomy','composition'].some(k => form.review?.[k] !== true)) throw Error('Missing Gemini provenance/visual review: ' + id);
  ready.push(id);
}
const report = { valid: true, complete: ready.length === 76, generals: 66, forms: 76, ready: ready.length, pending: missing.length, missing };
return report;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = await auditSkins();
  console.log(JSON.stringify(report, null, 2));
  if (process.argv.includes('--require-complete') && !report.complete) process.exitCode = 1;
}

