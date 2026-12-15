import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import {
  CHIBI_SKIN_FAMILIES,
  applyChibiSkinSelection,
  findChibiSkinFamily,
  resolveChibiSkin,
  syncChibiSkinConfig,
} from '../extension/chibi-skins-core.mjs';

const root = new URL('../', import.meta.url);

async function readPngMeta(relativePath) {
  const bytes = await fs.readFile(new URL(relativePath, root));
  assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], relativePath + ' must be a PNG');
  assert.equal(bytes[25], 6, relativePath + ' must preserve RGBA transparency');
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  assert.ok(width >= 512 && height >= 512, relativePath + ' must be >= 512x512');
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  return { bytes, width, height, sha256 };
}

test('Gugu Gaga female default and archived male skin files are valid distinct RGBA PNGs', async () => {
  const female = await readPngMeta('extension/image/chibi/gugu.png');
  const male = await readPngMeta('extension/skin/gugu/男管理员.png');
  assert.equal(female.width, 1125);
  assert.equal(female.height, 1398);
  assert.equal(male.width, 1125);
  assert.equal(male.height, 1398);
  assert.notEqual(female.sha256, male.sha256, 'female default and male alternate skin must be distinct');
});

test('chibi skin core defaults to female Endministrator and syncs qun/shen variants', () => {
  assert.equal(CHIBI_SKIN_FAMILIES.length, 1);
  assert.ok(findChibiSkinFamily('feiyu_chibi_qun_gugu'));
  assert.ok(findChibiSkinFamily('feiyu_chibi_shen_gugu'));
  assert.equal(findChibiSkinFamily('feiyu_chibi_qun_claude'), null);

  const def = resolveChibiSkin({}, 'feiyu_chibi_qun_gugu');
  assert.equal(def.id, 'default');
  assert.equal(def.label, '女管理员');
  assert.equal(def.isDefault, true);
  assert.equal(def.src, 'extension/肥鱼工坊/image/chibi/gugu.png');

  const withMale = applyChibiSkinSelection({}, 'feiyu_chibi_qun_gugu', 'male');
  assert.deepEqual(withMale.feiyu_chibi_qun_gugu, ['男管理员.png', 'extension/肥鱼工坊/skin/gugu/男管理员.png']);
  assert.deepEqual(withMale.feiyu_chibi_shen_gugu, ['男管理员.png', 'extension/肥鱼工坊/skin/gugu/男管理员.png']);
  assert.equal(resolveChibiSkin(withMale, 'feiyu_chibi_shen_gugu').label, '男管理员');

  const backToDefault = applyChibiSkinSelection(withMale, 'feiyu_chibi_shen_gugu', 'default');
  assert.equal(backToDefault.feiyu_chibi_qun_gugu, undefined);
  assert.equal(backToDefault.feiyu_chibi_shen_gugu, undefined);
  assert.equal(resolveChibiSkin(backToDefault, 'feiyu_chibi_qun_gugu').isDefault, true);

  const nativePicked = { feiyu_chibi_shen_gugu: ['男管理员.png', 'extension/肥鱼工坊/skin/gugu/男管理员.png'] };
  const synced = syncChibiSkinConfig(nativePicked, 'feiyu_chibi_shen_gugu');
  assert.deepEqual(synced.feiyu_chibi_qun_gugu, synced.feiyu_chibi_shen_gugu);
});
