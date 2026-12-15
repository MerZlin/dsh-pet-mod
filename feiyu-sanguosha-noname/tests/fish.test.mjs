import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const root = new URL('../', import.meta.url);
test('Blue Fat Fish is independently registered with the approved two skills', async () => {
  const characters = JSON.parse(await fs.readFile(new URL('extension/characters.json', root), 'utf8'));
  const fish = characters.feiyu_blue_fish;
  assert.ok(fish, 'missing 蓝色大肥鱼');
  assert.equal(fish.name, '蓝色大肥鱼');
  assert.equal(fish.group, 'shen');
  assert.equal(fish.hp, 4);
  assert.deepEqual(fish.skills, ['feiyu_baifan', 'feiyu_deepthink']);
  assert.equal(characters.feiyu_practice, undefined, 'retired practice general removed');
  assert.ok(characters.feiyu_yjcm_weicaozhang, 'previous expansion retained');
});

test('Blue Fat Fish points to a real project-bound original illustration', async () => {
  const characters = JSON.parse(await fs.readFile(new URL('extension/characters.json', root), 'utf8'));
  const image = characters.feiyu_blue_fish?.image;
  assert.ok(image?.startsWith('extension/肥鱼工坊/image/'), 'fish illustration must be a workshop asset');
  const bytes = await fs.readFile(new URL(image.replace('extension/肥鱼工坊/', 'extension/'), root));
  assert.ok(bytes.length > 4096, 'illustration is not an empty placeholder');
  assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], 'illustration is a PNG');
  assert.equal(bytes[25], 6, 'full illustration preserves RGBA transparency');
  assert.ok(bytes.readUInt32BE(16) >= 512 && bytes.readUInt32BE(20) >= 512, 'illustration has sufficient resolution');
});

test('fish media manifest matches packaged files and the original deep voice files', async () => {
  const crypto = await import('node:crypto');
  const entries = JSON.parse(await fs.readFile(new URL('extension/fish-assets.json', root), 'utf8'));
  const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
  const voices = entries.filter(entry => entry.path.endsWith('.mp3'));
  assert.ok(voices.length >= 5, 'two clips per skill and a death voice');
  for (const entry of entries) {
    const output = await fs.readFile(new URL(entry.path, root));
    assert.equal(hash(output), entry.sha256, entry.path + ' source manifest');
    assert.equal(output.length, entry.bytes, entry.path + ' byte size');
    if (entry.path.endsWith('.mp3')) {
      assert.ok(entry.source.includes('assets/sounds/Deep!Seek!/'), 'uses requested existing deep pack');
      const source = await fs.readFile(new URL(entry.source, root));
      assert.equal(hash(output), hash(source), entry.path + ' reuses the actual existing clip');
    }
  }
});
