import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, restoreRun, serializeRun, availableNodes, enterNode, beginBattle, settleBattle, chooseReward, chooseAugment, rerollAugment, leaveNode, buy, rest, recruit, deploy, setTactic } from '../extensions/baizhan/campaign.mjs';
import { buildMap, starterDeck, AUGMENTS } from '../extensions/baizhan/content.mjs';
const catalog = {
  skills: Array.from({length:80},(_,i)=>({id:'skill'+i,tags:i%2?['attack']:['draw'],tier:1+i%3})),
  generals: ['guanyu','zhangfei','liubei','huatuo','zhaoyun'].map(id=>({id,hp:4,skills:['base_'+id]})),
};
const fresh=()=>createRun({general:'guanyu',hp:4,skills:['wusheng'],seed:123},catalog);
const resolve=r=>{while(r.phase==='reward')chooseReward(r,0,catalog);while(r.phase==='augment')chooseAugment(r,0,catalog);};
test('three deterministic branching chapters each have eight rows and a visible boss',()=>{
  assert.deepEqual(buildMap(123),buildMap(123));assert.notDeepEqual(buildMap(123),buildMap(124));
  for(const chapter of buildMap(123)){assert.equal(chapter.rows.length,9);assert.equal(chapter.rows[8][0].type,'boss');assert.equal(chapter.rows[7][0].type,'rest');}
});
test('new run keeps original skills, deck suits and a durable three-choice augment',()=>{
  const r=fresh();assert.deepEqual(r.originalSkills,['wusheng']);assert.equal(r.deck.length,24);
  assert.equal(r.pending.options.length,3);const saved=serializeRun(r);assert.deepEqual(restoreRun(saved),r);
  rerollAugment(r);assert.equal(r.pending.rerolls,0);assert.throws(()=>rerollAugment(r));
  chooseAugment(r,0,catalog);assert.equal(r.phase,'map');assert.equal(availableNodes(r).length,3);
});
test('battle resolution is idempotent and reload restores the chosen prebattle node',()=>{
  const r=fresh();resolve(r);enterNode(r,availableNodes(r)[0].id,catalog);beginBattle(r);
  const loaded=restoreRun(serializeRun(r));assert.equal(loaded.phase,'preview');assert.equal(loaded.node.id,r.node.id);
  assert.equal(settleBattle(r,{id:r.battleId,won:true,hp:2,allies:[]},catalog),true);
  const after=serializeRun(r);assert.equal(settleBattle(r,{id:r.battleId,won:true,hp:2,allies:[]},catalog),false);assert.equal(serializeRun(r),after);
  assert.equal(r.hp,3);resolve(r);assert.equal(r.row,1);
});
test('skill rewards exclude owned skills and do not impose a skill cap',()=>{
  const r=fresh();resolve(r);r.skills=catalog.skills.slice(0,25).map(x=>x.id);
  enterNode(r,availableNodes(r)[0].id,catalog);beginBattle(r);settleBattle(r,{id:r.battleId,won:true,hp:4},catalog);
  assert(r.rewards.find(x=>x.kind==='skill').options.every(x=>!r.skills.includes(x)));
  resolve(r);assert.equal(r.skills.length,26);
});
test('unreachable nodes and repeated purchases cannot mutate the run',()=>{
  const r=fresh();resolve(r);const before=serializeRun(r);assert.throws(()=>enterNode(r,r.map[0].rows[4][0].id,catalog));assert.equal(serializeRun(r),before);
  r.phase='shop';r.shop=[{kind:'card',value:starterDeck()[0],price:20,sold:false}];r.gold=20;
  buy(r,0,catalog);assert.equal(r.gold,0);assert.throws(()=>buy(r,0,catalog));assert.equal(r.gold,0);
});
test('injured companions, roster limit, expanded seats and tactical preference persist',()=>{
  const r=fresh();resolve(r);r.phase='recruit';r.pending={options:['liubei','huatuo','zhaoyun']};recruit(r,'liubei',catalog);
  r.phase='recruit';r.pending={options:['huatuo','zhaoyun']};recruit(r,'huatuo',catalog);
  assert.throws(()=>deploy(r,['liubei','huatuo']));r.augments.push('diaobing');deploy(r,['liubei','huatuo']);
  r.allies[0].injured=true;assert.throws(()=>deploy(r,['liubei']));r.phase='rest';rest(r,'heal');assert.equal(r.allies[0].injured,false);
  setTactic(r,'protect');assert.equal(restoreRun(serializeRun(r)).tactic,'protect');
});
test('three complete chapters preserve queued choices and finish exactly once',()=>{
  const r=fresh();resolve(r);let wins=0,augments=1;
  for(let guard=0;guard<160&&r.phase!=='won';guard++){
    if(r.phase==='map'){const nodes=availableNodes(r);enterNode(r,nodes.find(n=>n.type==='battle')?.id||nodes[0].id,catalog);}
    else if(r.phase==='preview'){beginBattle(r);settleBattle(r,{id:r.battleId,won:true,hp:3,allies:[]},catalog);wins++;}
    else if(r.phase==='reward')chooseReward(r,0,catalog);
    else if(r.phase==='augment'){chooseAugment(r,0,catalog);augments++;}
    else if(r.phase==='rest')rest(r,'heal');
    else if(r.phase==='recruit')recruit(r,r.pending.options[0],catalog);
    else leaveNode(r);
    assert.deepEqual(restoreRun(serializeRun(r)),r);
  }
  assert.equal(r.phase,'won');assert.equal(r.chapter,2);assert.equal(augments,4);assert(wins>=15);assert(r.skills.length>=15);assert.equal(r.completed.length,27);
});
test('invalid saves fail validation instead of silently replacing the existing run',()=>{
  assert.throws(()=>restoreRun('{bad'));const r=fresh();r.hp=-1;assert.throws(()=>restoreRun(JSON.stringify(r)));
  const s=fresh();s.deck[0].number=99;assert.throws(()=>restoreRun(JSON.stringify(s)));
  assert(AUGMENTS.find(x=>x.id==='tongpao'));assert(AUGMENTS.find(x=>x.id==='qibu'));
});
test('an augment refresh introduces an unseen choice instead of just reordering the same three',()=>{
  const r=fresh(),old=r.pending.options.slice();rerollAugment(r);assert(r.pending.options.some(id=>!old.includes(id)));
});
test('malformed battle and pending reward state is rejected on restore',()=>{
  const r=fresh();r.phase='battle';r.node=null;assert.throws(()=>restoreRun(JSON.stringify(r)));
  const s=fresh();s.phase='reward';s.rewards=[];assert.throws(()=>restoreRun(JSON.stringify(s)));
});
test('early local enemy aliases are migrated without changing rewards or map position',()=>{
  const r=fresh();resolve(r);enterNode(r,availableNodes(r)[0].id,catalog);r.node.encounter.generals=['ganning','huangzhong'];r.map[0].rows[0][0].encounter.generals=['ganning','huangzhong'];
  const loaded=restoreRun(serializeRun(r));assert.deepEqual(loaded.node.encounter.generals,['ganning','re_huangzhong']);assert.equal(loaded.row,r.row);assert.equal(loaded.rng,r.rng);assert.deepEqual(loaded.rewards,r.rewards);
});
test('different engine variants of an owned skill name are not offered again',()=>{
  const variants=structuredClone(catalog);variants.skills[0].name='武圣';variants.skills[1].name='武圣';variants.skills[2].name='英姿';variants.skills[3].name='英姿';
  for(let seed=1;seed<=30;seed++){
    const r=createRun({general:'guanyu',hp:4,skills:['skill0'],seed},variants);resolve(r);enterNode(r,availableNodes(r)[0].id,variants);beginBattle(r);settleBattle(r,{id:r.battleId,won:true,hp:4},variants);
    const ids=r.rewards.find(x=>x.kind==='skill').options,names=ids.map(id=>variants.skills.find(s=>s.id===id).name||id);
    assert(!ids.includes('skill1'),'owned display-name variant excluded');assert.equal(new Set(names).size,names.length,'three choices have distinct skill names');
  }
});
test('original exclusive skills also reserve their visible names in the reward pool',()=>{
  const c={...catalog,skillNames:{exclusive:'同名技能'},skills:[{id:'borrowed',name:'同名技能',tags:['attack'],tier:1},{id:'another',name:'补给',tags:['draw'],tier:1}]};
  const r=createRun({general:'guanyu',hp:4,skills:['exclusive'],seed:123},c);resolve(r);enterNode(r,availableNodes(r)[0].id,c);beginBattle(r);settleBattle(r,{id:r.battleId,won:true,hp:4},c);
  assert.deepEqual(r.rewards.find(x=>x.kind==='skill').options,['another']);
});
