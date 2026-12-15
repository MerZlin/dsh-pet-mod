/* GPL-3.0-only. Native noname campaign mode and standalone Hex variant. */
import { lib, game, ui, get, _status } from 'noname';
import { dashboard, persist, SAVE_KEY } from './dashboard.js';
import { restore, completeBattle, maxHp } from './campaign.mjs';
import { traitSkills, startTraits } from './traits.js';
import { installCards } from './cards.js';
import { installAdapters } from './adapters.js';
import { battlePlan, stageDefinition, challengeRules } from './endgame.mjs';
import { HEX_MODE, HEX_SAVE_KEY, HEX_LOADOUT_KEY, HEX_POOL, HEX_TIERS, hexById, hexScalingSummary } from './hex-content.mjs';
import { hexSkills, hexTranslations, startHexes } from './hex-skills.js';

const ASSET_FOLDER = 'extension/抚琴益州/';
let data;
const cardNames = { '杀': 'sha', '闪': 'shan', '桃': 'tao', '酒': 'jiu', '决斗': 'juedou', '顺手牵羊': 'shunshou', '过河拆桥': 'guohe', '无中生有': 'wuzhong', '无懈可击': 'wuxie', '南蛮入侵': 'nanman', '万箭齐发': 'wanjian', '五谷丰登': 'wugu', '桃园结义': 'taoyuan', '借刀杀人': 'jiedao', '乐不思蜀': 'lebu', '闪电': 'shandian', '兵粮寸断': 'bingliang', '铁索连环': 'tiesuo', '火攻': 'huogong', '诸葛连弩': 'zhuge', '雌雄双股剑': 'cixiong', '青釭剑': 'qinggang', '青龙偃月刀': 'qinglong', '丈八蛇矛': 'zhangba', '贯石斧': 'guanshi', '方天画戟': 'fangtian', '麒麟弓': 'qilin', '寒冰剑': 'hanbing', '八卦阵': 'bagua', '仁王盾': 'renwang', '藤甲': 'tengjia', '白银狮子': 'baiyin', '古锭刀': 'guding', '朱雀羽扇': 'zhuque', '骅骝': 'hualiu', '绝影': 'jueying', '的卢': 'dilu', '爪黄飞电': 'zhuahuang', '赤兔': 'chitu', '大宛': 'dawan', '紫骍': 'zixin', '木牛流马': 'muniu' };
async function loadData() {
  if (data) return data;
  const files = { config: 'official-fuqin', difficulties: 'fuqin-difficulties', initial: 'fuqin-initial-generals', combat: 'fuqin-combat-config', enemies: 'fuqin-enemies', portraits: 'fuqin-enemy-portraits', skillTexts: 'fuqin-skill-texts', army: 'fuqin-army-cards', cards: 'fuqin-reward-cards', skillMap: 'fuqin-skill-engine-map', cardMap: 'fuqin-card-engine-map' };
  const result = {};
  await Promise.all(Object.entries(files).map(async ([key, name]) => {
    const response = await fetch(`${lib.assetURL}${ASSET_FOLDER}data/${name}.json`); if (!response.ok) throw new Error(`抚琴益州数据未找到：${name}`); result[key] = await response.json();
  }));
  const originals = ['old_dingfeng', 'xusheng', 'ganning', 'zhoutai', 'handang', 'chengpu', 'luxun', 'huanggai', 'sunquan', 'taishici', 'lvdai', 'lingtong', 'dc_sb_zhouyu', 'dc_sb_lusu'];
  result.initial.forEach((r, i) => { r.engineId = originals[i]; }); data = result; return result;
}
async function loadMissingRules() {
  const imported = new Set();
  for (const entry of data.skillMap.filter(s => s.id < 10000 && s.engineId && !lib.skill[s.engineId])) {
    const pack = entry.engineDefinitions?.[0]?.pack;
    if (!pack || pack === 'guozhan' || imported.has(pack)) continue;
    imported.add(pack);
    await import(new URL(`${lib.assetURL}character/${pack}.js?fuqin=1`, document.baseURI).href);
    await Promise.all(_status.importing?.character || []);
    const module = lib.imported.character[pack];
    if (!module) throw new Error('无法载入技能包：' + pack);
    for (const target of ['skill', 'translate']) for (const [name, value] of Object.entries(module[target] || {})) lib[target][name] ??= value;
  }
  if (!lib.character.old_dingfeng) {
    lib.character.old_dingfeng = get.convertedCharacter({ sex: 'male', group: 'wu', hp: 4, skills: ['fenxun', 'duanbing'], img: 'image/character/dingfeng.jpg', dieAudios: ['dingfeng'] });
    lib.translate.old_dingfeng = '丁奉';
  }
}
function skillId(id) {
  // Official cache references this ID but neither Skills nor the client registers it.
  // Keep the known skills playable; the affected gate explicitly discloses this gap.
  if (id === 464) return null;
  const custom = 'feiyu_fq_skill_' + id;
  if (lib.skill[custom]) return custom;
  const mapping = data.skillMap.find(s => s.id === id);
  if (!mapping?.engineId || !lib.skill[mapping.engineId]) throw new Error(`尚缺官方技能 ${id}（${mapping?.name || '未命名'}）的实现`);
  return mapping.engineId;
}
function cardTuple(entry) {
  const raw = entry.card || entry, label = raw.CardName || entry.Name;
  let name = cardNames[label], nature;
  if (label === '借刀') name = 'jiedao';
  if (label === '火杀' || entry.clientClass === 'FireShaNCard') { name = 'sha'; nature = 'fire'; }
  if (label === '雷杀' || entry.clientClass === 'ThunderShaNCard') { name = 'sha'; nature = 'thunder'; }
  if (!name) name = data.cardMap.find(c => c.name === label || c.Name === label)?.engineId;
  if (!lib.card[name]) throw new Error(`尚缺卡牌：${label}`);
  return [entry.suit, raw.Number, name, nature];
}
function deck(run) {
  const cards = data.army.map(cardTuple);
  let seed = (run.seed ^ run.currentStage * 2654435761) >>> 0;
  for (let i = cards.length - 1; i > 0; i--) {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    const j = Math.floor((seed >>> 0) / 4294967296 * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}
function createFuqinMode({ modeName, title, saveKey, loadoutKey, hexMode }) {
  function complete(won) {
    const run = game.fuqinRun; if (!run || run.phase !== 'battle') return;
    const defeatedEnemies = game.dead.filter(p => !p.side).length;
    completeBattle(data.config, run, { battleId: run.battleId, won, hp: Math.max(0, game.me.hp), defeatedEnemies });
    persist(run, saveKey); game.over(won);
    ui.create.control(won ? '继续征程' : '查看征程', () => game.reload());
  }
  function openBattleHexCompendium(run) {
    const d = ui.create.dialog(`${title} · 海克斯图鉴（${run.hexes.length}/3）`, 'noforcebutton');
    d.dataset.hexCompendium = '1';
    d.style.maxHeight = '56vh';
    if (d.contentContainer) {
      d.contentContainer.style.maxHeight = '52vh';
      d.contentContainer.style.overflowY = 'auto';
    }
    for (const tier of [1, 2, 3]) {
      const lines = HEX_POOL.filter(x => x.tier === tier).map(h => {
        const mark = run.hexes.includes(h.id) ? '【已获得】' : '';
        return `<b>${mark}${h.name}</b>（${h.tag}）：${h.text}`;
      });
      d.addText(`【${HEX_TIERS[tier].label} · ${HEX_TIERS[tier].milestone}】<br>${lines.join('<br>')}`);
    }
    ui.update();
    const close = ui.create.control('关闭图鉴', () => { d.close(); close.close(); });
  }
  return {
    name: modeName,
    start: [
      async event => {
        lib.init.onfree();
        data = await loadData();
        await loadMissingRules();
        await installCards(data.cardMap);
        await installAdapters(data.skillMap);
        game.fuqinData = data;
        for (const definition of data.config.FuQinYiZhouBattleSkillConf) {
          lib.translate['feiyu_fq_' + definition.ConfID] = definition.Name;
          lib.translate['feiyu_fq_' + definition.ConfID + '_info'] = definition.Desc;
        }
        let run = null;
        const saved = localStorage.getItem(saveKey);
        if (saved) {
          try {
            run = restore(saved);
            if (Boolean(run.hexMode) !== Boolean(hexMode)) throw new Error('存档与当前模式不匹配');
          } catch (error) {
            // Preserve the original bytes for diagnosis; never silently replace a bad save.
            localStorage.setItem(saveKey + '.invalid', saved); alert('征程存档无法读取，已保留备份。' + error.message); run = null;
          }
        }
        run = await dashboard(data, run, { hexMode, saveKey, loadoutKey });
        game.fuqinRun = run; game.fuqinData = data;
        const plan = battlePlan(data, run), profiles = plan.profiles;
        // Resolve dependencies before creating players so an incomplete install never starts an empty opponent.
        for (const profile of profiles) profile.skills = profile.SetSpells.map(skillId).filter(Boolean);
        const extraSkills = run.skills.map(skillId).filter(Boolean), pile = deck(run), d = plan.difficulty;
        lib.card.list = pile; _status.brawl = { orderedPile: true };
        game.prepareArena(profiles.length + 1);
        for (const player of game.players) player.getId();
        if (_status.waitingForCards) { ui.create.cards(true); delete _status.waitingForCards; }
        game.me.init(run.general); game.me.side = true; game.me.identity = 'zhu'; game.me.identityShown = true; game.me.setIdentity('吴军'); game.zhu = game.me;
        if (run.preset === 'original' && run.general === 'lvdai') { game.me.removeSkill('xinfu_qinguo'); game.me.addSkill('feiyu_fq_skill_813'); }
        game.me.maxHp = maxHp(run); game.me.hp = run.hp; game.me.update();
        for (const skill of run.removedOriginalSkills) game.me.removeSkill(skill);
        game.me.addSkill(extraSkills);
        game.me.storage.feiyuFuqinTraits = run.battleSkills.slice();
        game.me.addSkill('feiyu_fq_traits');
        game.me.addSkill('feiyu_fq_remove_reward_cards');
        if (hexMode) {
          game.me.storage.feiyuFuqinHexes = run.hexes.slice();
          game.me.addSkill('feiyu_fq_hex_engine');
        }
        for (let i = 0; i < profiles.length; i++) {
          const p = game.players[i + 1], profile = profiles[i], definition = data.enemies.find(e => e.CharacterId === profile.GeneralID);
          const id = `feiyu_fq_enemy_${profile.GeneralID}`;
          const portrait = data.portraits.find(row => row.id === profile.GeneralID);
          const npc = { sex: definition?.gender === 2 ? 'female' : 'male', group: ['shen', 'wei', 'shu', 'wu', 'qun'][definition?.country || 4],
            hp: profile.MaxHp, skills: profile.skills, img: portrait?.src || 'image/character/default_silhouette_male.jpg' };
          game.addCharacterPack({ character: { [id]: npc }, translate: { [id]: profile.Name } }, '抚琴益州敌将');
          p.init(id); p.side = false; p.identity = 'fan'; p.identityShown = true; p.setIdentity('守军');
          p.maxHp = profile.maxHp; p.hp = profile.hp; p.hujia = profile.armor; p.storage.fuqinDifficulty = { ...d };
          p.storage.fuqinInitialHand = profile.initialHand; p.addSkill('feiyu_fq_enemy'); p.update();
        }
        game.syncState(); event.trigger('gameStart');
        ui.create.system('征程', () => {
          const st = stageDefinition(data.config, run.currentStage);
          const hexText = hexMode ? `<br>已持海克斯（${run.hexes.length}/3）：${run.hexes.map(id => hexById(id)?.name).filter(Boolean).join('、') || '无'}<br>${hexScalingSummary(run.hexes.length, Boolean(st?.IsBoss))}` : '';
          const d = ui.create.dialog(`${title} · ${st.StageName}`, `${run.challenge ? `试炼${plan.tier}/6：${challengeRules(plan)}<br>` : ''}铜钱：${run.copper}；已过关卡：${run.completed.length}。${hexText}<br>关闭窗口或重新载入会回到本关入口，保留战前状态。`);
          const close = ui.create.control('关闭', () => { d.close(); close.close(); });
        }, true);
        if (hexMode) ui.create.system('海克斯图鉴', () => openBattleHexCompendium(run), true).dataset.action = 'battle-hex-pool';
        if (hexMode && window.__fuqinHexInstallScenarios) await window.__fuqinHexInstallScenarios();
        _status.videoInited = true;
        game.addVideo('init', null, game.players.map(p => ({ name: p.name, identity: p.identity })));
      },
      async () => {
        const run = game.fuqinRun;
        await game.gameDraw(game.me, p => p === game.me ? 4 + (run.battleSkills.includes(18707) && run.copper > 300 ? 2 : 0) : p.storage.fuqinInitialHand);
        const bonus = run.initialCards.map(id => {
          const info = data.cards.find(c => c.ConfID === id), tuple = cardTuple(info);
          const card = game.createCard2(tuple[2], tuple[0], tuple[1], tuple[3]); card.fuqinRewardCard = true; return card;
        });
        if (bonus.length) await game.me.gain(bonus, 'gain2');
        await startTraits(game.me);
        if (hexMode) await startHexes(game.me, run);
      },
      async () => { game.phaseLoop(game.me); },
    ],
    skill: hexMode ? { ...traitSkills, ...hexSkills } : traitSkills,
    game: {
      checkResult() {
        if (game.me.isDead()) complete(false);
        else if (!game.hasPlayer(p => !p.side)) complete(true);
      },
      getVideoName() { return [get.translation(game.me.name), title]; },
      getState() { return {}; }, updateState() {},
    },
    element: { player: { dieAfter() { game.checkResult(); }, dieAfter2() {} } },
    get: { rawAttitude(from, to) { return from.side === to.side ? 10 : -10; } },
    translate: hexMode
      ? { feiyu_fq_traits: '战技', feiyu_fq_enemy: '关卡难度', ...hexTranslations }
      : { feiyu_fq_traits: '战技', feiyu_fq_enemy: '关卡难度' },
  };
}

export const mode = createFuqinMode({ modeName: 'feiyu_fuqin', title: '抚琴益州', saveKey: SAVE_KEY, loadoutKey: 'feiyu.fuqin.loadout.v1', hexMode: false });
export const hexMode = createFuqinMode({ modeName: HEX_MODE, title: '海克斯抚琴益州', saveKey: HEX_SAVE_KEY, loadoutKey: HEX_LOADOUT_KEY, hexMode: true });

export function register() {
  if (!lib.mode.feiyu_fuqin) game.addMode('feiyu_fuqin', mode, { translate: '抚琴益州', extension: '抚琴益州', config: {} });
  if (!lib.mode[HEX_MODE]) game.addMode(HEX_MODE, hexMode, { translate: '海克斯抚琴益州', extension: '抚琴益州', config: {} });
}
