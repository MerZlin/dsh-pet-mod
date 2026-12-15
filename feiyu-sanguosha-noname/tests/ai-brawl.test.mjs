import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  AI_BRAWL_CONFIG_KEY,
  AI_BRAWL_MODES,
  buildBrawlPools,
  isBrawlApplicable,
  resolveBrawlSession,
  sanitizeContinueList,
  shouldOverrideConfig,
} from '../extension/ai-brawl-core.mjs';

const root = new URL('../', import.meta.url);
const loadCatalog = async () => JSON.parse(await fs.readFile(new URL('extension/chibi-catalog.json', root), 'utf8'));

test('buildBrawlPools produces exact 16 qun and 16 shen Q-meng IDs without Wei Cao Zhang', async () => {
  const catalog = await loadCatalog();
  const pools = buildBrawlPools(catalog);
  assert.equal(pools.qun.length, 16);
  assert.equal(pools.shen.length, 16);
  assert.equal(pools.familyKeys.length, 16);
  assert.ok(pools.qun.includes('feiyu_chibi_qun_fish'));
  assert.ok(pools.qun.includes('feiyu_chibi_qun_minimax'));
  assert.ok(pools.qun.includes('feiyu_chibi_qun_gugu'));
  assert.ok(pools.shen.includes('feiyu_blue_fish'));
  assert.ok(pools.shen.includes('feiyu_chibi_shen_minimax'));
  assert.ok(pools.shen.includes('feiyu_chibi_shen_gugu'));
  assert.ok(!pools.qun.includes('feiyu_yjcm_weicaozhang') && !pools.shen.includes('feiyu_yjcm_weicaozhang'));
  assert.equal(new Set([...pools.qun, ...pools.shen]).size, 32);
});

test('resolveBrawlSession handles modes, submodes, and 4 brawl tiers deterministically', async () => {
  const catalog = await loadCatalog();
  assert.deepEqual(AI_BRAWL_MODES, ['identity', 'doudizhu', 'versus']);
  assert.equal(AI_BRAWL_CONFIG_KEY, 'feiyu_ai_brawl');

  assert.equal(isBrawlApplicable('identity', 'normal'), true);
  assert.equal(isBrawlApplicable('identity', 'purple'), false);
  assert.equal(isBrawlApplicable('versus', 'two'), true);
  assert.equal(isBrawlApplicable('versus', 'four'), false);
  assert.equal(isBrawlApplicable('feiyu_baizhan', ''), false);

  const offSession = resolveBrawlSession({ mode: 'identity', submode: 'normal', setting: 'off', catalog });
  assert.equal(offSession.active, false);

  const qunSession = resolveBrawlSession({ mode: 'identity', submode: 'normal', setting: 'qun', catalog });
  assert.equal(qunSession.active, true);
  assert.equal(qunSession.tier, 'qun');
  assert.equal(qunSession.label, 'AI大乱斗·全群');
  assert.equal(qunSession.allowedIds.length, 16);

  const randomQun = resolveBrawlSession({ mode: 'versus', submode: 'two', setting: 'random', catalog, rng: () => 0.1 });
  assert.equal(randomQun.active, true);
  assert.equal(randomQun.tier, 'qun');
  assert.equal(randomQun.randomizedTier, true);

  const randomShen = resolveBrawlSession({ mode: 'versus', submode: 'two', setting: 'random', catalog, rng: () => 0.9 });
  assert.equal(randomShen.active, true);
  assert.equal(randomShen.tier, 'shen');

  const doudizhuOnline = resolveBrawlSession({ mode: 'doudizhu', submode: 'online', setting: 'shen', catalog });
  assert.equal(doudizhuOnline.active, true);
  assert.equal(doudizhuOnline.fallbackSubmode, 'normal');
});

test('config guards enforce random seat, block ban_identity, and prevent 8-player pool exhaustion', async () => {
  const catalog = await loadCatalog();
  const idSession = resolveBrawlSession({ mode: 'identity', submode: 'normal', setting: 'qun', catalog });
  assert.equal(shouldOverrideConfig({ session: idSession, key: 'change_identity', mode: 'identity', playerNumber: '8' }), false);
  assert.equal(shouldOverrideConfig({ session: idSession, key: 'ban_identity', mode: 'identity', playerNumber: '8' }), 'off');
  assert.equal(shouldOverrideConfig({ session: idSession, key: 'ban_identity2', mode: 'identity', playerNumber: '8' }), 'off');
  assert.equal(shouldOverrideConfig({ session: idSession, key: 'ban_identity3', mode: 'identity', playerNumber: '8' }), 'off');
  assert.equal(shouldOverrideConfig({ session: idSession, key: 'double_character', mode: 'identity', playerNumber: '8' }), false);
  assert.equal(shouldOverrideConfig({ session: idSession, key: 'double_character', mode: 'identity', playerNumber: '5' }), undefined);

  const ddOnline = resolveBrawlSession({ mode: 'doudizhu', submode: 'online', setting: 'shen', catalog });
  assert.equal(shouldOverrideConfig({ session: ddOnline, key: 'doudizhu_mode', mode: 'doudizhu' }), 'normal');

  assert.deepEqual(sanitizeContinueList(['feiyu_chibi_qun_fish'], idSession.allowedSet), ['feiyu_chibi_qun_fish']);
  assert.deepEqual(sanitizeContinueList(['feiyu_blue_fish'], idSession.allowedSet), []);
  assert.deepEqual(sanitizeContinueList(['caocao'], idSession.allowedSet), []);
});
