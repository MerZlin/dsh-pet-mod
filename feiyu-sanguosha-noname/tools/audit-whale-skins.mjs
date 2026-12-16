/* GPL-3.0-only. Separate installation validity from completion of generated artwork. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { buildCatalog } from '../extension/skin-core.mjs';

const VALID_SOURCES = new Set(['gemini-desktop', 'gflow-flow', 'agy-nano-banana', 'gemini-web']);
const REVIEW_KEYS = ['identity', 'costume', 'pose', 'anatomy', 'composition'];

export function readImageDimensions(bytes) {
  if (bytes.length >= 24 && bytes[0] === 0x89 && bytes.subarray(1, 4).toString('ascii') === 'PNG') {
    return { format: 'png', width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (
    bytes.length >= 30 &&
    bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
    bytes.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    const chunk = bytes.subarray(12, 16).toString('ascii');
    if (chunk === 'VP8X' && bytes.length >= 30) {
      const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
      const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
      return { format: 'webp', width, height };
    }
    if (chunk === 'VP8L' && bytes.length >= 25 && bytes[20] === 0x2f) {
      const bits = bytes.readUInt32LE(21);
      return { format: 'webp', width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    }
    if (chunk === 'VP8 ' && bytes.length >= 30 && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
      return { format: 'webp', width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
    }
  }
  return null;
}

export async function auditSkins(root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')) {
  const manifest = JSON.parse(await fs.readFile(path.join(root, 'extension/whale-skins.json'), 'utf8'));
  const catalog = buildCatalog(manifest);
  const roster = JSON.parse(await fs.readFile(path.join(root, 'extension/target-roster.json'), 'utf8'));
  const expected = roster.entries.map(e => e.engine_id);
  if (
    catalog.generals.size !== manifest.targetGenerals ||
    catalog.forms.size !== manifest.targetImages ||
    catalog.generals.size < 66 ||
    catalog.forms.size < 76 ||
    expected.some(id => !catalog.generals.has(id))
  ) {
    throw Error('Skin catalog does not match manifest targets or is missing approved target-roster entries');
  }

  const hashes = new Map();
  const missing = [];
  const ready = [];
  const byPack = {};
  let pngCount = 0;
  let webpCount = 0;
  let sharedCount = 0;
  const approvedPrimaryById = new Map();

  // First pass: validate all non-shared forms and collect primary hashes.
  for (const [id, { general, form }] of catalog.forms) {
    const pk = general.pack || 'other';
    byPack[pk] ||= { packName: general.packName || pk, totalForms: 0, readyForms: 0 };
    byPack[pk].totalForms++;
    if (form.status !== 'approved') {
      missing.push(id);
      continue;
    }
    if (form.sharedFrom) continue;
    const file = path.join(root, 'extension', form.file);
    const bytes = await fs.readFile(file);
    const sha = createHash('sha256').update(bytes).digest('hex');
    if (sha !== form.sha256) throw Error('Image checksum mismatch: ' + id);
    if (hashes.has(sha)) throw Error('Duplicate image: ' + id + ' / ' + hashes.get(sha));
    hashes.set(sha, id);
    const dims = readImageDimensions(bytes);
    if (!dims || dims.width !== 700 || dims.height !== 932) throw Error('Invalid runtime portrait: ' + id);
    if (!VALID_SOURCES.has(form.source) || REVIEW_KEYS.some(k => form.review?.[k] !== true)) {
      throw Error('Missing provenance/visual review: ' + id);
    }
    if (dims.format === 'png') pngCount++;
    else webpCount++;
    approvedPrimaryById.set(id, { file: form.file, sha256: sha });
    byPack[pk].readyForms++;
    ready.push(id);
  }

  // Second pass: validate approved sharedFrom aliases against their primary form.
  for (const [id, { general, form }] of catalog.forms) {
    if (form.status !== 'approved' || !form.sharedFrom) continue;
    const primary = approvedPrimaryById.get(form.sharedFrom);
    if (!primary) throw Error('Shared alias references unapproved or unknown primary: ' + id + ' -> ' + form.sharedFrom);
    if (form.file !== primary.file || form.sha256 !== primary.sha256) {
      throw Error('Shared alias file/hash mismatch: ' + id + ' -> ' + form.sharedFrom);
    }
    if (!VALID_SOURCES.has(form.source) || REVIEW_KEYS.some(k => form.review?.[k] !== true)) {
      throw Error('Missing provenance/visual review on shared alias: ' + id);
    }
    sharedCount++;
    byPack[general.pack || 'other'].readyForms++;
    ready.push(id);
  }

  return {
    valid: true,
    complete: ready.length === catalog.forms.size,
    generals: catalog.generals.size,
    forms: catalog.forms.size,
    ready: ready.length,
    pending: missing.length,
    pngCount,
    webpCount,
    sharedCount,
    byPack,
    missing: missing.slice(0, 50),
    missingTotal: missing.length,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = await auditSkins();
  console.log(JSON.stringify(report, null, 2));
  if (process.argv.includes('--require-complete') && !report.complete) process.exitCode = 1;
}
