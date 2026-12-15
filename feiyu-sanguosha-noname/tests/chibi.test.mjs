import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const paired = ['claude', 'gpt', 'gemini', 'qwen', 'glm', 'doubao', 'grok', 'minimax', 'gugu', 'doro', 'tomori', 'anon', 'rana', 'soyo', 'taki'];
const expected = ['feiyu_chibi_qun_fish', ...paired.flatMap(slug => ['qun', 'shen'].map(group => `feiyu_chibi_${group}_${slug}`))];
const catalog = async () => JSON.parse(await fs.readFile(new URL('extension/chibi-characters.json', root), 'utf8'));

test('both Gugu Gaga versions use the requested female Endministrator identity', async () => {
  const characters = await catalog();
  for (const group of ['qun', 'shen']) {
    assert.equal(characters[`feiyu_chibi_${group}_gugu`].sex, 'female', group + ' female identity reaches engine gender rules');
  }
});

test('Q-meng expansion declares exactly the approved 31 new independent definitions', async () => {
  const characters = await catalog();
  assert.deepEqual(Object.keys(characters).sort(), expected.slice().sort());
  const mainSkills = [];
  for (const [id, character] of Object.entries(characters)) {
    assert.equal(character.group, id.split('_')[2], id + ' approved group');
    assert.ok(Number.isSafeInteger(character.hp) && character.hp > 0, id + ' valid HP');
    assert.ok(typeof character.name === 'string' && character.name.length > 0, id + ' searchable name');
    assert.equal(character.skills.length, 2, id + ' exactly two main skills');
    assert.ok(character.skills.every(skill => skill.startsWith(id + '_')), id + ' owns independent skill IDs');
    mainSkills.push(...character.skills);
  }
  assert.equal(new Set(mainSkills).size, 62, 'all 62 main skills have unique IDs');
});

test('Q-meng expansion reuses the existing god fish without duplicate registration', async () => {
  const characters = await catalog();
  const existing = JSON.parse(await fs.readFile(new URL('extension/characters.json', root), 'utf8'));
  assert.ok(!characters.feiyu_blue_fish && !characters.feiyu_chibi_shen_fish, 'original god fish is not duplicated');
  assert.deepEqual(existing.feiyu_blue_fish.skills, ['feiyu_baifan', 'feiyu_deepthink']);
  assert.equal(existing.feiyu_blue_fish.group, 'shen');
  assert.equal(existing.feiyu_blue_fish.hp, 4);
  assert.deepEqual(Object.keys(existing).sort(), ['feiyu_blue_fish', 'feiyu_yjcm_weicaozhang'], 'only god fish and Wei Cao Zhang retained outside the paired roster');
});

test('Q-meng pairs share original RGBA art while basin fish has its own illustration', async () => {
  const characters = await catalog();
  const images = new Set();
  for (const slug of paired) {
    assert.equal(characters[`feiyu_chibi_qun_${slug}`].image, characters[`feiyu_chibi_shen_${slug}`].image, slug + ' shares its paired illustration');
  }
  for (const id of expected) {
    const image = characters[id].image;
    assert.ok(image?.startsWith('extension/肥鱼工坊/image/'), id + ' uses a project image');
    images.add(image);
  }
  assert.equal(images.size, 16, 'fifteen paired portraits plus the basin fish portrait');
  const old = JSON.parse(await fs.readFile(new URL('extension/characters.json', root), 'utf8'));
  assert.notEqual(characters.feiyu_chibi_qun_fish.image, old.feiyu_blue_fish.image, 'basin fish has a distinct picture');
  for (const image of images) {
    const bytes = await fs.readFile(new URL(image.replace('extension/肥鱼工坊/', 'extension/'), root));
    assert.ok(bytes.length > 4096, image + ' is not an empty placeholder');
    assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], image + ' PNG signature');
    assert.equal(bytes[25], 6, image + ' preserves RGBA transparency');
    assert.ok(bytes.readUInt32BE(16) >= 512 && bytes.readUInt32BE(20) >= 512, image + ' sufficient resolution');
  }
});
