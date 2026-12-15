import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const root = new URL('../', import.meta.url);
test('new official Wei Cao Zhang is registered with both real skills', async () => {
  const chars = JSON.parse(await fs.readFile(new URL('extension/characters.json', root), 'utf8'));
  const general = chars.feiyu_yjcm_weicaozhang;
  assert.ok(general, 'missing official Wei Cao Zhang');
  assert.equal(general.hp, 5);
  assert.equal(general.group, 'wei');
  assert.deepEqual(general.skills, ['feiyu_yjcm_kuipan', 'feiyu_yjcm_ningpao']);
});
test('target roster uses the YJCM variants without duplicating existing definitions', async () => {
  const roster = JSON.parse(await fs.readFile(new URL('extension/target-roster.json', root), 'utf8'));
  const entries = roster.entries;
  assert.ok(entries.length >= 66);
  assert.equal(new Set(entries.map(e => e.name)).size, entries.length);
  assert.equal(new Set(entries.map(e => e.engine_id)).size, entries.length);
  assert.equal(entries.find(e => e.name === '神关羽').engine_id, 'dc_shen_guanyu');
  assert.equal(entries.find(e => e.name === '谋黄盖').engine_id, 'dc_sb_huanggai');
  for (const entry of entries) {
    assert.ok(entry.rules_source?.startsWith('https://x.sanguosha.com/hero/'), entry.name);
    assert.ok(entry.skills?.length, entry.name);
  }
});

test('retired workshop adaptations resolve to existing upstream identities', async () => {
  const chars = JSON.parse(await fs.readFile(new URL('extension/characters.json', root), 'utf8'));
  const roster = JSON.parse(await fs.readFile(new URL('extension/target-roster.json', root), 'utf8'));
  const retired = roster.entries.filter(e => e.superseded_variant);
  assert.equal(retired.length, 5);
  assert.deepEqual(Object.keys(chars).sort(), ['feiyu_blue_fish','feiyu_yjcm_weicaozhang']);
  for (const entry of retired) {
    assert.equal(entry.implementation, 'reuse');
    assert.equal(entry.engine_id, entry.base_engine_id);
    assert.equal(chars[entry.superseded_variant.id], undefined);
    assert.ok(entry.skills.every(s => !s.startsWith('feiyu_yjcm_')));
  }
});
