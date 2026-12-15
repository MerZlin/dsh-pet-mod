import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../extensions/baizhan/campaign.mjs';
import * as content from '../extensions/baizhan/content.mjs';
import { emptyChronicle, recordChronicle, restoreChronicle } from '../extensions/baizhan/chronicle.mjs';
const catalog={generals:['guanyu','liubei','huatuo'].map(id=>({id,hp:4,skills:['wusheng']})),skills:Array.from({length:30},(_,i)=>({id:'skill'+i,tags:['draw'],tier:2}))};
const fresh=(difficulty='hard')=>{const r=c.createRun({general:'guanyu',hp:4,skills:['wusheng'],seed:71,difficulty},catalog);c.chooseAugment(r,0,catalog);return r;};
const win=r=>{c.beginBattle(r);c.settleBattle(r,{id:r.battleId,won:true,hp:3},catalog);};
const rewards=r=>{while(r.phase==='reward')c.chooseReward(r,0);};
function node(r,chapter,row,lane=1){r.chapter=chapter;r.row=row;r.lane=1;r.phase='map';c.enterNode(r,`${chapter}:${row}:${lane}`,catalog);}
test('difficulty is fixed for the run and enemy preview uses shared deterministic profiles',()=>{
  const a=fresh('normal'),b=fresh('hard'),d=fresh('nightmare');
  assert.equal(b.difficulty,'hard');assert.equal(c.restoreRun(c.serializeRun(b)).difficulty,'hard');
  const n=a.map[0].rows[0][1];
  const normal=content.enemyProfile(a,n,n.encounter.generals[0]),hard=content.enemyProfile(b,n,n.encounter.generals[0]);
  assert.equal(hard.hpBonus,normal.hpBonus+1);
  const elite=d.map[1].rows[3][2],profile=content.enemyProfile(d,elite,elite.encounter.generals[0]);
  assert.equal(profile.drawBonus,1);assert(profile.opening>4);
  b.skills.push('skill0');b.augments.push('qice');assert.deepEqual(content.enemyProfile(b,n,n.encounter.generals[0]),hard);
  assert.throws(()=>fresh('unknown'));
});
test('each chapter has one visible optional seal elite and every node has a forward route',()=>{
  for(let seed=1;seed<=30;seed++)for(const chapter of content.buildMap(seed)){
    const marked=chapter.rows.flat().filter(n=>n.sealElite);assert.equal(marked.length,1);assert.equal(marked[0].type,'elite');
    for(const row of chapter.rows.slice(0,-1))for(const n of row)assert(chapter.rows[n.row+1].some(next=>next.type==='boss'||Math.abs(next.lane-n.lane)<=1));
  }
});
test('rest seal costs the entire rest action; no healing or double acquisition',()=>{
  const r=fresh();r.hp=1;r.allies=[{id:'liubei',hp:0,maxHp:4,injured:true}];node(r,0,7,1);
  c.rest(r,'seal');assert.deepEqual(r.seals,['red']);assert.equal(r.hp,1);assert.equal(r.allies[0].injured,true);
  node(r,1,7,1);const before=c.serializeRun(r);assert.throws(()=>c.rest(r,'seal'));assert.equal(c.serializeRun(r),before);
});
test('marked elite awards green only on a win and cannot duplicate it on replay',()=>{
  const r=fresh();node(r,0,3,2);win(r);assert.deepEqual(r.seals,['green']);
  const before=c.serializeRun(r);assert.equal(c.settleBattle(r,{id:r.battleId,won:true,hp:4},catalog),false);assert.equal(c.serializeRun(r),before);
  const lost=fresh();node(lost,0,3,2);c.beginBattle(lost);c.settleBattle(lost,{id:lost.battleId,won:false,hp:0},catalog);assert.deepEqual(lost.seals,[]);
});
test('blue seal replaces a real relic choice without consuming other rewards',()=>{
  const r=fresh();node(r,0,3,2);win(r);assert.throws(()=>c.takeRelicSeal(r));
  c.chooseReward(r,0);c.chooseReward(r,0);assert.equal(r.rewards[0].kind,'relic');c.takeRelicSeal(r);
  assert(r.seals.includes('blue'));assert.deepEqual(r.relics,[]);assert.equal(r.skills.length,1);assert.equal(r.phase,'map');assert.throws(()=>c.takeRelicSeal(r));
});
test('three chapter victory without all seals ends normally',()=>{
  const r=fresh();node(r,2,8);win(r);rewards(r);assert.equal(r.phase,'won');assert.equal(r.ending,'normal');assert.throws(()=>c.enterFinale(r));
});
test('all seals open a durable choice after third-boss rewards, then four-node finale',()=>{
  const r=fresh();node(r,0,7);c.rest(r,'seal');node(r,1,3,2);win(r);c.chooseReward(r,0);c.chooseReward(r,0);c.takeRelicSeal(r);
  node(r,2,8);win(r);assert.throws(()=>c.enterFinale(r));rewards(r);assert.equal(r.phase,'gate');
  const saved=c.restoreRun(c.serializeRun(r));assert.deepEqual(saved,r);const prior={skills:[...r.skills],deck:structuredClone(r.deck),gold:r.gold};
  c.enterFinale(r);assert.equal(r.chapter,3);assert.deepEqual(r.map[3].rows.map(row=>row[0].type),['rest','shop','elite','boss']);
  assert.deepEqual(r.skills,prior.skills);assert.deepEqual(r.deck,prior.deck);assert.equal(r.gold,prior.gold);assert.throws(()=>c.enterFinale(r));
  for(let i=0;i<4;i++){const n=c.availableNodes(r)[0];c.enterNode(r,n.id,catalog);if(r.phase==='rest')c.rest(r,'heal');else if(r.phase==='shop')c.leaveNode(r);else{win(r);rewards(r);}assert.deepEqual(c.restoreRun(c.serializeRun(r)),r);}
  assert.equal(r.phase,'won');assert.equal(r.ending,'finale');
  let chronicle=recordChronicle(emptyChronicle(),r);assert(chronicle.unlocked.includes(3));assert.equal(chronicle.records[0].difficulty,'hard');assert.equal(chronicle.records[0].ending,'finale');assert.deepEqual(restoreChronicle(JSON.stringify(chronicle)),chronicle);
  assert.deepEqual(recordChronicle(chronicle,r),chronicle);
});
test('player may finish at the gate; finale death retains third chapter achievement',()=>{
  const r=fresh();r.seals=['red','green','blue'];node(r,2,8);win(r);rewards(r);const decline=structuredClone(r);c.finishAdventure(decline);assert.equal(decline.phase,'won');assert.equal(decline.ending,'normal');
  c.enterFinale(r);node(r,3,2);c.beginBattle(r);c.settleBattle(r,{id:r.battleId,won:false,hp:0},catalog);
  const chronicle=recordChronicle(emptyChronicle(),r);assert(chronicle.unlocked.includes(2));assert(!chronicle.unlocked.includes(3));assert.equal(chronicle.records[0].won,false);
});
test('v1 ongoing saves migrate without rerolling maps/rewards or granting seals',()=>{
  const r=fresh('hard');node(r,0,0);win(r);r.version=1;delete r.difficulty;delete r.seals;delete r.ending;for(const chapter of r.map)for(const n of chapter.rows.flat())delete n.sealElite;
  const before=structuredClone(r);const loaded=c.restoreRun(JSON.stringify(r));assert.equal(loaded.version,2);assert.equal(loaded.difficulty,'normal');assert.deepEqual(loaded.seals,[]);assert.deepEqual(loaded.rewards,before.rewards);assert.deepEqual(loaded.map,before.map);assert.equal(loaded.rng,before.rng);
  assert(c.isSealElite(loaded,loaded.map[0].rows[3][2]));
});
test('finished v1 runs stay finished; bad difficulty/seals/finale state are rejected',()=>{
  const r=fresh();r.version=1;r.phase='won';delete r.difficulty;delete r.seals;delete r.ending;const loaded=c.restoreRun(JSON.stringify(r));assert.equal(loaded.phase,'won');assert.equal(loaded.ending,'normal');
  for(const change of [s=>s.difficulty='invalid',s=>s.seals=['red','red'],s=>s.seals=['bad'],s=>s.chapter=3,s=>s.phase='gate']){const s=fresh();change(s);assert.throws(()=>c.restoreRun(JSON.stringify(s)));}
});
test('an already selected v1 elite keeps its original combat parameters',()=>{
  const r=fresh('normal');node(r,0,3,2);c.beginBattle(r);r.version=1;delete r.difficulty;delete r.seals;delete r.ending;delete r.node.sealElite;for(const chapter of r.map)for(const n of chapter.rows.flat())delete n.sealElite;
  const loaded=c.restoreRun(JSON.stringify(r));assert.equal(loaded.phase,'preview');assert.equal(c.isSealElite(loaded,loaded.node),false);
  const profile=content.enemyProfile(loaded,loaded.node,loaded.node.encounter.generals[0]);assert.equal(profile.hpBonus,1);assert.equal(profile.opening,5);
  assert.deepEqual(loaded.map,r.map);assert(c.isSealElite(loaded,loaded.map[1].rows[3][2]));
});
test('a reachable three-chapter route can collect all seals without teleporting or rerolling',()=>{
  for(let seed=1;seed<=12;seed++){
    const r=c.createRun({general:'guanyu',hp:4,skills:['wusheng'],seed,difficulty:'hard'},catalog);
    for(let guard=0;guard<220&&r.phase!=='gate';guard++){
      if(r.phase==='augment')c.chooseAugment(r,0,catalog);
      else if(r.phase==='map'){const choices=c.availableNodes(r);c.enterNode(r,(choices.find(n=>r.row===3?n.lane===2:n.lane===1)||choices[0]).id,catalog);}
      else if(r.phase==='preview')win(r);
      else if(r.phase==='reward'){if(r.rewards[0].kind==='relic'&&!r.seals.includes('blue'))c.takeRelicSeal(r);else c.chooseReward(r,0);}
      else if(r.phase==='rest')c.rest(r,r.seals.includes('red')?'heal':'seal');
      else c.leaveNode(r);
      assert.deepEqual(c.restoreRun(c.serializeRun(r)),r);
    }
    assert.equal(r.phase,'gate');assert.equal(r.completed.length,27);assert.equal(r.seals.length,3);
    const rng=r.rng;c.enterFinale(r);assert.equal(r.rng,rng);assert.equal(r.map[3].rows.length,4);
  }
});
test('finale battle reload preserves the exact encounter and cannot bypass its gate',()=>{
  const r=fresh();r.seals=['red','green','blue'];node(r,2,8);win(r);rewards(r);c.enterFinale(r);node(r,3,2);c.beginBattle(r);
  const loaded=c.restoreRun(c.serializeRun(r));assert.equal(loaded.phase,'preview');assert.deepEqual(loaded.node,r.node);assert.deepEqual(loaded.seals,r.seals);assert.equal(loaded.difficulty,'hard');
  const bad=structuredClone(r);bad.completed=bad.completed.filter(id=>id!=='2:8:1');assert.throws(()=>c.restoreRun(JSON.stringify(bad)));
});
