import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalog} from '../extensions/baizhan/catalog.mjs';
test('inline subskills and guarded identity AI do not exclude working native characters',()=>{
  const lib={character:{hero:{hp:4,skills:['dragon','ruler','gift']}},skill:{
    dragon:{group:'dragon_attack',subSkill:{attack:{enable:'chooseToUse',async content(){}}}},
    ruler:{zhuSkill:true,trigger:{player:'recoverEnd'},async content(){}},
    gift:{ai:{order(player){return player.identity==='zhu'?2:1;}},async content(){}},
  },translate:{hero:'角色',dragon_info:'将闪当杀使用',ruler_info:'主公技',gift_info:'摸一张牌'}};
  const c=buildCatalog(lib);assert.equal(c.generals.length,1);assert(c.skills.some(s=>s.id==='dragon'));assert(c.skills.some(s=>s.id==='gift'));assert(!c.skills.some(s=>s.id==='ruler'));
});
test('actual missing dependency and control-flow replacement are still excluded',()=>{
  const c=buildCatalog({character:{bad:{hp:4,skills:['missing']},ending:{hp:4,skills:['end']}},skill:{missing:{group:'missing_child'},end:{content(){game.over(true);}}},translate:{missing_info:'missing',end_info:'end'}});
  assert.equal(c.generals.length,0);assert.equal(c.skills.length,0);assert.equal(c.excluded.length,2);
});
test('catalog order is independent of asynchronous character-pack insertion order',()=>{
  const a={hp:4,skills:['draw']},b={hp:3,skills:['attack']};
  const lib={character:{a,b},skill:{draw:{async content(){}},attack:{async content(){}}},translate:{draw_info:'摸一张牌',attack_info:'造成伤害'}};
  assert.deepEqual(buildCatalog(lib),buildCatalog({...lib,character:{b,a}}));
});
