/* GPL-3.0-only. Feiyu additions to libnoname/noname; upstream engine is unchanged. */
import { lib } from 'noname';
import { skills, translations } from './skills.js';
import { chibiCards } from './chibi-cards.js';
import { installAiCompatibility } from './compat-ai.js';
import { installWorkshopCharacterDialog } from './character-dialog.js';
import { installSkinManager } from './skin-manager.js';
import { installChibiSkins } from './chibi-skins.js';
import { registerAiBrawlConfig, installAiBrawl } from './ai-brawl.js';
import { register as registerFuqin } from '../抚琴益州/mode.js';
import { register as registerBaizhan } from '../百战成名/mode.js';
import { register as registerLongnight } from '../孤城长夜/mode.js';

export const type = 'extension';
export default async function () {
  const [existing, chibi, catalog] = await Promise.all(['characters', 'chibi-characters', 'chibi-catalog'].map(name => lib.init.promises.json(`${lib.assetURL}extension/肥鱼工坊/${name}.json`)));
  const definitions = { ...existing, ...chibi };
  const characterReplace = Object.fromEntries(catalog.families.map(f => ['feiyu_chibi_' + f.slug, f.variants.map(v => v.id)]));
  const groups = { feiyu_workshop_ai: [], feiyu_workshop_mygo: [], feiyu_workshop_guests: [], feiyu_workshop_yjcm: ['feiyu_yjcm_weicaozhang'] };
  const mygo = new Set(['tomori', 'anon', 'rana', 'soyo', 'taki']);
  for (const family of catalog.families) {
    const group = mygo.has(family.slug) ? 'feiyu_workshop_mygo' : ['gugu', 'doro'].includes(family.slug) ? 'feiyu_workshop_guests' : 'feiyu_workshop_ai';
    groups[group].push(...family.variants.map(v => v.id));
  }
  const characterSort = { '肥鱼工坊': groups };
  const character = {};
  const translate = { ...translations, '肥鱼工坊': '肥鱼工坊', feiyu_workshop_ai: 'AI娘', feiyu_workshop_mygo: 'MyGO!!!!!', feiyu_workshop_guests: '咕咕嘎嘎与Doro', feiyu_workshop_yjcm: '一将·威曹彰',
    ...Object.fromEntries(catalog.families.map(f => ['feiyu_chibi_' + f.slug, f.name])) };
  for (const family of catalog.families) for (const variant of family.variants) translate[variant.id + '_ab'] = family.name;
  const characterIntro = {};
  for (const [id, entry] of Object.entries(definitions)) {
    if (!/^feiyu_[a-z0-9_]+$/.test(id) || !Array.isArray(entry.skills) || !Number.isInteger(entry.hp) || entry.hp < 1) {
      throw new Error(`自定义武将格式无效：${id}`);
    }
    character[id] = {
      sex: entry.sex, group: entry.group, hp: entry.hp,
      skills: entry.skills, img: entry.image, dieAudios: entry.dieAudios || [],
    };
    translate[id] = entry.name;
    characterIntro[id] = entry.intro || '';
  }
  return {
    name: '肥鱼工坊', editable: false,
    precontent() { registerFuqin(); registerBaizhan(); registerLongnight(); registerAiBrawlConfig(); },
    async content() {
      installAiCompatibility(); installWorkshopCharacterDialog(characterReplace); installAiBrawl(catalog);
      document.title = '肥鱼三国杀 · 测试版';
      lib.init.css(`${lib.assetURL}extension/肥鱼工坊`, 'chibi');
      lib.init.css(`${lib.assetURL}extension/肥鱼工坊`, 'skins');
      const skinManifest = await lib.init.promises.json(`${lib.assetURL}extension/肥鱼工坊/whale-skins.json`);
      await installSkinManager(skinManifest);
      installChibiSkins();
    },
    config: {},
    package: {
      intro: '肥鱼版的自定义武将与玩法扩展。新增武将修改 characters.json，新增技能修改 skills.js。测试内容与正式养成分开。',
      author: '肥鱼版开发', version: '0.4.0',
      character: { character, skill: skills, translate, characterIntro, characterSort, characterReplace },
      card: { card: chibiCards, skill: {}, translate, list: [] },
    },
  };
}
