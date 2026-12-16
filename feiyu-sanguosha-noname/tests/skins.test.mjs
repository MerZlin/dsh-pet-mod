import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog, filterGenerals, readSettings, resolvePortrait, setChoice, setDefault } from '../extension/skin-core.mjs';

const manifest = { version: 1, generals: [
  { id: 'dc_sb_zhouyu', name: '谋周瑜', forms: [
    { id: 'dc_sb_zhouyu', label: '明', original: 'image/character/dc_sb_zhouyu.jpg', status: 'approved', file: 'skin/dc_sb_zhouyu/鲸鱼娘.png' },
    { id: 'dc_sb_zhouyu_shadow', label: '暗', original: 'image/character/dc_sb_zhouyu_shadow.jpg', status: 'approved', file: 'skin/dc_sb_zhouyu/鲸鱼娘/dc_sb_zhouyu_shadow.png' },
  ] },
  { id: 'dingshangwan', name: '丁尚涴', forms: [{ id: 'dingshangwan', original: 'image/character/dingshangwan.jpg', status: 'pending', file: null }] },
] };
const catalog = buildCatalog(manifest);
test('unconfigured profiles prefer whale; every form has its own image', () => {
  const s = readSettings();
  assert.equal(s.default, 'whale_cos');
  const a = resolvePortrait(catalog, s, 'dc_sb_zhouyu');
  const b = resolvePortrait(catalog, s, 'dc_sb_zhouyu_shadow');
  assert.equal(b.generalId, a.generalId);
  assert.notEqual(b.src, a.src);
  assert.equal(b.mode, 'whale_cos');
});
test('choosing original through the shadow persists for both forms', () => {
  const s = setChoice(catalog, readSettings(), 'dc_sb_zhouyu_shadow', 'original');
  const restored = readSettings(JSON.parse(JSON.stringify(s)));
  for (const id of ['dc_sb_zhouyu', 'dc_sb_zhouyu_shadow']) {
    assert.equal(resolvePortrait(catalog, restored, id).src, `image/character/${id}.jpg`);
  }
});
test('global default preserves per-general exceptions; apply-all clears them', () => {
  let s = setChoice(catalog, readSettings(), 'dc_sb_zhouyu', 'original');
  s = setDefault(s, 'whale_cos');
  assert.equal(resolvePortrait(catalog, s, 'dc_sb_zhouyu').mode, 'original');
  s = setDefault(s, 'whale_cos', true);
  assert.equal(resolvePortrait(catalog, s, 'dc_sb_zhouyu_shadow').mode, 'whale_cos');
  s = setChoice(catalog, s, 'dc_sb_zhouyu', 'original');
  s = setChoice(catalog, s, 'dc_sb_zhouyu_shadow', 'default');
  assert.deepEqual(s.choices, {});
});
test('pending or broken whale images fall back to the exact original form', () => {
  const pending = resolvePortrait(catalog, readSettings(), 'dingshangwan');
  assert.equal(pending.mode, 'original'); assert.equal(pending.requested, 'whale_cos');
  assert.equal(pending.ready, false);
  const broken = resolvePortrait(catalog, readSettings(), 'dc_sb_zhouyu_shadow', { unavailable: new Set(['dc_sb_zhouyu_shadow']) });
  assert.equal(broken.src, 'image/character/dc_sb_zhouyu_shadow.jpg');
  assert.equal(broken.mode, 'original');
});
test('same-name versions and unknown IDs are never guessed or aliased', () => {
  assert.equal(resolvePortrait(catalog, readSettings(), 'sb_zhouyu'), null);
  assert.equal(resolvePortrait(catalog, readSettings(), 'gz_dc_sb_zhouyu'), null);
  assert.throws(() => setChoice(catalog, readSettings(), 'not_found', 'original'));
});
test('noskin explicitly resolves original even with a preferred whale image', () => {
  assert.equal(resolvePortrait(catalog, readSettings(), 'dc_sb_zhouyu', { original: true }).src, 'image/character/dc_sb_zhouyu.jpg');
});
test('invalid preferences recover; existing legacy original preferences survive', () => {
  assert.equal(readSettings({ version: 1, default: 'oops', choices: null }).default, 'whale_cos');
  assert.equal(readSettings(null, { mode: 'original' }).default, 'original');
  assert.equal(readSettings(null, { overrides: { dc_sb_zhouyu: 'original' } }).choices.dc_sb_zhouyu, 'original');
  assert.throws(() => setDefault(readSettings(), 'unknown'));
});
test('catalog refuses duplicate form ownership and nonlocal generated paths', () => {
  const duplicate = structuredClone(manifest); duplicate.generals.push(duplicate.generals[0]);
  assert.throws(() => buildCatalog(duplicate));
  const remote = structuredClone(manifest); remote.generals[0].forms[0].file = 'https://example.com/a.png';
  assert.throws(() => buildCatalog(remote));
  const badExt = structuredClone(manifest); badExt.generals[0].forms[0].file = 'skin/dc_sb_zhouyu/鲸鱼娘.gif';
  assert.throws(() => buildCatalog(badExt));
});

test('uppercase IDs, webp skins, sharedFrom aliases and filterGenerals all work', () => {
  const extended = {
    version: 1,
    generals: [
      { id: 'eu_Macrinus', name: '马克里努斯', pack: 'offline', packName: '线下武将', forms: [
        { id: 'eu_Macrinus', label: '原形态', original: 'image/character/eu_Macrinus.jpg', status: 'approved', file: 'skin/eu_Macrinus/鲸鱼娘.webp' },
      ] },
      { id: 'eu_Ardashir', name: '阿尔达希尔', pack: 'offline', packName: '线下武将', forms: [
        { id: 'eu_Ardashir', label: '原形态', original: 'image/character/eu_Ardashir.jpg', status: 'pending', file: null },
      ] },
      { id: 'caocao', name: '曹操', pack: 'standard', packName: '标准', forms: [
        { id: 'caocao', label: '原形态', original: 'image/character/caocao.jpg', status: 'approved', file: 'skin/caocao/鲸鱼娘.webp' },
      ] },
      { id: 'tw_jsrg_caocao', name: '台服江山曹操', pack: 'tw', packName: '外服武将', forms: [
        { id: 'tw_jsrg_caocao', label: '原形态', original: 'image/character/caocao.jpg', status: 'approved', file: 'skin/caocao/鲸鱼娘.webp', sharedFrom: 'caocao' },
      ] },
      { id: 'dc_sb_lusu', name: '谋鲁肃', pack: 'xianding', packName: '限定专属', forms: [
        { id: 'dc_sb_lusu', label: '明形态', original: 'image/character/dc_sb_lusu.jpg', status: 'approved', file: 'skin/dc_sb_lusu/鲸鱼娘.png' },
        { id: 'dc_sb_lusu_shadow', label: '暗形态', original: 'image/character/dc_sb_lusu_shadow.jpg', status: 'pending', file: null },
      ] },
    ],
  };
  const cat = buildCatalog(extended);
  const s = readSettings();
  const mac = resolvePortrait(cat, s, 'eu_Macrinus');
  assert.equal(mac.mode, 'whale_cos');
  assert.equal(mac.src, 'extension/肥鱼工坊/skin/eu_Macrinus/鲸鱼娘.webp');

  const alias = resolvePortrait(cat, s, 'tw_jsrg_caocao');
  assert.equal(alias.mode, 'whale_cos');
  assert.equal(alias.src, 'extension/肥鱼工坊/skin/caocao/鲸鱼娘.webp');
  const aliasOrig = resolvePortrait(cat, setChoice(cat, s, 'tw_jsrg_caocao', 'original'), 'tw_jsrg_caocao');
  assert.equal(aliasOrig.mode, 'original');
  assert.equal(aliasOrig.src, 'image/character/caocao.jpg');

  assert.deepEqual(filterGenerals(cat, { pack: 'offline' }).map(g => g.id), ['eu_Macrinus', 'eu_Ardashir']);
  assert.deepEqual(filterGenerals(cat, { status: 'ready' }).map(g => g.id), ['eu_Macrinus', 'caocao', 'tw_jsrg_caocao']);
  assert.deepEqual(filterGenerals(cat, { status: 'pending' }).map(g => g.id), ['eu_Ardashir', 'dc_sb_lusu']);
  assert.deepEqual(filterGenerals(cat, { query: '线下' }).map(g => g.id), ['eu_Macrinus', 'eu_Ardashir']);
  assert.deepEqual(filterGenerals(cat, { status: 'ready', unavailable: new Set(['caocao']) }).map(g => g.id), ['eu_Macrinus', 'tw_jsrg_caocao']);
});
