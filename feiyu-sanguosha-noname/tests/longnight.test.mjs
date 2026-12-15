import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../extensions/longnight/campaign.mjs';
import {missions, buildRoute, REGIONS, TRINKETS,recommendedSupplies} from '../extensions/longnight/content.mjs';
import {buildCatalog} from '../extensions/baizhan/catalog.mjs';

const names=['guanyu','zhangfei','zhaoyun','guojia','huatuo','liubei','sunquan','huangyueying','luxun','ganning'];
const catalog={generals:names.map(id=>({id,name:id,hp:id==='huatuo'?3:4,skills:[id+'_original']})),skills:['yingzi','paoxiao','jizhi','qingnang'].map(id=>({id,name:id,text:id}))};
const fresh=(extra={})=>c.createCampaign({seed:73,...extra},catalog);
const party=s=>s.roster.slice(0,4).map(h=>h.uid);
const launch=(s=fresh(),id='0:scout')=>{c.depart(s,id,party(s),{food:15,torch:2,medicine:2});return s;};
function win(s,dead=[]){const b=c.beginBattle(s);c.settleBattle(s,{id:b.id,outcome:'victory',heroes:s.expedition.party.map(uid=>({uid,hp:dead.includes(uid)?0:c.hero(s,uid).hp,dead:dead.includes(uid)}))},catalog);}
function room(s,lane=0){c.enterRoom(s,lane);if(s.phase==='preview')win(s);else if(s.phase==='camp'){c.leaveCamp(s);}else c.resolveRoom(s,'safe');}
function expedition(s,id){c.depart(s,id,party(s),{food:15,torch:2,medicine:2});while(s.expedition)room(s);c.dismissReport(s);}

test('new town owns six stable heroes, original skills and independent loss rules',()=>{const s=fresh();assert.equal(s.roster.length,6);assert.equal(c.rosterCapacity(s),8);assert.equal(new Set(party(s)).size,4);assert.equal(s.lossRule,'standard');assert.equal(fresh({lossRule:'ironman'}).lossRule,'ironman');assert(s.roster.every(h=>h.originalSkills.length&&h.stress===0));assert.throws(()=>fresh({lossRule:'bad'}));});
test('missions and enemies are seeded independently of player builds',()=>{const a=launch(),b=fresh();b.roster[0].skills=['paoxiao'];launch(b);assert.deepEqual(a.expedition.route,b.expedition.route);assert.deepEqual(buildRoute(1,missions[0]),buildRoute(1,missions[0]));assert.equal(REGIONS.length,4);assert.equal(a.expedition.route.length,7);assert.equal(buildRoute(1,missions.find(m=>m.id==='0:boss')).length,10);});
test('deployment requires four unique healthy heroes and validates costs before charging',()=>{const s=fresh(),before=c.serializeCampaign(s);assert.throws(()=>c.depart(s,'0:scout',[...party(s).slice(0,3),party(s)[0]],{}));assert.equal(c.serializeCampaign(s),before);s.roster[0].restWeeks=2;assert.throws(()=>c.depart(s,'0:scout',party(s),{}));assert.throws(()=>c.depart(fresh(),'3:boss',party(s),{}));});
test('room entry charges once and a restored battle returns to its exact checkpoint',()=>{const s=launch();c.enterRoom(s,0);assert.equal(s.expedition.supplies.food,14);const before=structuredClone(s);const b=c.beginBattle(s);s.roster[0].hp=1;s.roster[0].stress=77;const restored=c.restoreCampaign(c.serializeCampaign(s));assert.equal(restored.phase,'preview');assert.equal(restored.roster[0].hp,before.roster[0].hp);assert.equal(restored.expedition.supplies.food,14);assert.equal(c.beginBattle(restored).seed,b.seed);assert.throws(()=>c.enterRoom(s,0));});
test('settlement is idempotent and not tied to the controlled protagonist',()=>{const s=launch();c.enterRoom(s,0);const b=c.beginBattle(s),uid=party(s)[0];const result={id:b.id,outcome:'victory',heroes:party(s).map(id=>({uid:id,hp:id===uid?0:3,dead:id===uid}))};assert.equal(c.settleBattle(s,result,catalog),true);const saved=c.serializeCampaign(s);assert.equal(c.settleBattle(s,result,catalog),false);assert.equal(c.serializeCampaign(s),saved);assert(s.expedition);assert.equal(s.expedition.fallen.length,1);assert.equal(s.phase,'map');});
test('room retreat preserves loot; immediate retreat does not advance a week',()=>{const s=launch(),w=s.week;c.returnToTown(s,'retreat');assert.equal(s.week,w);c.dismissReport(s);launch(s);room(s);const earned=s.expedition.loot.gold,base=s.gold;c.returnToTown(s,'retreat');assert.equal(s.gold,base+earned);assert.equal(s.week,w+1);});
test('combat retreat rounds resource loss up, adds pressure only to survivors',()=>{const s=launch();c.enterRoom(s,0);const b=c.beginBattle(s);s.expedition.loot={gold:21,wood:5,trinkets:[]};const uid=party(s)[0];c.settleBattle(s,{id:b.id,outcome:'retreat',heroes:party(s).map(id=>({uid:id,hp:id===uid?0:3,dead:id===uid}))},catalog);assert.equal(s.report.loot.gold,15);assert.equal(s.report.loot.wood,3);assert.equal(c.hero(s,party(s)[1]).stress,15);assert.equal(c.hero(s,uid).restWeeks,2);});
test('heavy injuries take two later completed expeditions, not the return journey',()=>{const s=launch();c.enterRoom(s,0);const uid=party(s)[0];win(s,[uid]);c.returnToTown(s,'retreat');assert.equal(c.hero(s,uid).restWeeks,2);c.dismissReport(s);for(const expected of [1,0]){c.depart(s,'patrol',[],{});room(s);assert.equal(c.hero(s,uid).restWeeks,expected);c.dismissReport(s);}assert(c.hero(s,uid).hp>=1);});
test('ironman victory recovers fallen trinkets and rehire creates a fresh identity',()=>{const s=launch(fresh({lossRule:'ironman'})),h=s.roster[0],old=h.uid;h.trinkets=['anshen'];s.inventory=[];c.enterRoom(s,0);win(s,[old]);assert(!s.roster.some(h=>h.uid===old));assert(s.expedition.loot.trinkets.includes('anshen'));assert(s.memorial.some(h=>h.uid===old));c.returnToTown(s,'retreat');assert(s.inventory.includes('anshen'));c.dismissReport(s);const h2=c.recruit(s,h.general,catalog);assert.notEqual(h2.uid,old);assert.equal(h2.xp,0);});
test('ironman retreat and wipe lose fallen equipment; campaign survives',()=>{for(const outcome of ['retreat','defeat']){const s=launch(fresh({lossRule:'ironman'}));s.roster[0].trinkets=['anshen'];s.inventory=[];c.enterRoom(s,0);const b=c.beginBattle(s);c.settleBattle(s,{id:b.id,outcome,heroes:party(s).map((uid,i)=>({uid,hp:i===0||outcome==='defeat'?0:2,dead:i===0||outcome==='defeat'}))},catalog);assert(!s.inventory.includes('anshen'));assert.equal(s.phase,'report');assert(s.roster.length>=2);}});
test('pressure checks once per expedition and uses stable independent seeded rolls',()=>{const a=launch(),b=launch(),uid=party(a)[0];c.changeStress(a,uid,100,'test');c.changeStress(b,uid,100,'test');assert.equal(a.expedition.will[uid],b.expedition.will[uid]);const will=a.expedition.will[uid];c.changeStress(a,uid,-100,'test');c.changeStress(a,uid,100,'test');assert.equal(a.expedition.will[uid],will);assert.equal(a.expedition.log.filter(x=>x.type==='will'&&x.uid===uid).length,1);});
test('200 stress produces one collapse effect and does not recursively remove hp',()=>{const s=launch(),uid=party(s)[0],hp=c.hero(s,uid).hp;const effects=c.changeStress(s,uid,250,'test');assert.equal(c.hero(s,uid).stress,120);assert.equal(effects.filter(e=>e.type==='collapse').length,1);assert.equal(c.hero(s,uid).hp,hp);});
test('round attrition starts at five and repeated notifications do not count extra phases',()=>{const s=launch();c.enterRoom(s,0);c.beginBattle(s);for(const n of [1,2,3,4])c.roundPressure(s,n);assert.equal(s.roster[0].stress,0);c.roundPressure(s,5);c.roundPressure(s,5);assert.equal(s.roster[0].stress,5);c.roundPressure(s,6);assert.equal(s.roster[0].stress,10);});
test('starvation and dark rooms affect everyone once; torch restores forty',()=>{const s=launch();s.expedition.supplies.food=0;s.expedition.light=20;c.enterRoom(s,0);assert(s.roster.slice(0,4).every(h=>h.stress===8));assert.equal(s.expedition.room.goldMultiplier,1.2);const light=s.expedition.light;c.useTorch(s);assert.equal(s.expedition.light,light+40);});
test('camp actions require rations, have finite uses and cannot revive fallen heroes',()=>{const s=launch();while(s.phase!=='camp'){c.enterRoom(s,0);if(s.phase==='preview')win(s);else if(s.phase!=='camp')c.resolveRoom(s,'safe');}s.roster[0].hp=1;const food=s.expedition.supplies.food;c.startCamp(s);assert.equal(s.expedition.supplies.food,food-2);c.campAction(s,'heal',party(s)[0]);assert.equal(s.roster[0].hp,3);c.campAction(s,'calm');assert.throws(()=>c.campAction(s,'heal',party(s)[0]));});
test('training enforces two slots, compatibility and town-only changes',()=>{const s=fresh(),h=s.roster[0];assert.throws(()=>c.learn(s,h.uid,'yingzi',0,catalog));h.xp=200;s.gold=1000;c.learn(s,h.uid,'yingzi',0,catalog);c.learn(s,h.uid,'paoxiao',1,catalog);assert.deepEqual(h.skills,['yingzi','paoxiao']);assert.throws(()=>c.learn(s,h.uid,'jizhi',2,catalog));assert.throws(()=>c.learn(s,h.uid,'missing',0,catalog));launch(s);assert.throws(()=>c.learn(s,h.uid,'jizhi',0,catalog));});
test('two trinket slots conserve inventory and town transfers',()=>{const s=fresh(),h=s.roster[0];s.inventory=['anshen','hujun','bingshu'];c.equip(s,h.uid,'anshen',0);c.equip(s,h.uid,'hujun',1);c.equip(s,h.uid,'bingshu',0);assert.deepEqual(h.trinkets,['bingshu','hujun']);assert.deepEqual(s.inventory,['anshen']);assert.throws(()=>c.equip(s,h.uid,'anshen',2));assert.equal(TRINKETS.length>=3,true);});
test('traits require explicit acceptance/replacement and preserve cap',()=>{const s=fresh(),h=s.roster[0];h.positive=['veteran','steady'];s.pendingTraits=[{uid:h.uid,id:'kind',positive:true}];assert.throws(()=>c.acceptTrait(s,0));c.acceptTrait(s,0,1);assert.deepEqual(h.positive,['veteran','kind']);assert.equal(s.pendingTraits.length,0);});
test('zero-resource and fully injured town can progress via free patrol',()=>{const s=fresh();s.gold=0;s.wood=0;for(const h of s.roster)h.restWeeks=2;c.depart(s,'patrol',[],{});room(s);assert.equal(s.week,1);assert(s.gold>0);assert(s.roster.every(h=>h.restWeeks===1));});
test('three regions require distinct contracts and lead to final campaign ending',()=>{const s=fresh();s.gold=10000;for(let region=0;region<3;region++){expedition(s,`${region}:scout`);expedition(s,`${region}:scout`);assert(!c.availableMissions(s).some(m=>m.id===`${region}:boss`));expedition(s,`${region}:salvage`);assert(c.availableMissions(s).some(m=>m.id===`${region}:boss`));expedition(s,`${region}:boss`);assert.equal(s.progress[region].boss,true);}expedition(s,'3:boss');assert.equal(s.won,true);assert.equal(s.progress[3].boss,true);});
test('save validation rejects corruption, unknown version and aliased identities',()=>{const s=fresh();assert.deepEqual(c.restoreCampaign(c.serializeCampaign(s)),s);assert.throws(()=>c.restoreCampaign('{'));assert.throws(()=>c.restoreCampaign(JSON.stringify({...s,version:99})));s.roster[1].uid=s.roster[0].uid;assert.throws(()=>c.restoreCampaign(JSON.stringify(s)));});
test('temporary awakening HP does not invalidate an otherwise valid battle checkpoint',()=>{const s=launch();c.enterRoom(s,0);c.beginBattle(s);s.roster[0].hp=9;const restored=c.restoreCampaign(c.serializeCampaign(s));assert.equal(restored.roster[0].hp,4);assert.equal(restored.phase,'preview');});
test('journey traits arise from witnessed experiences instead of unrelated rolls',()=>{for(let seed=0;seed<15;seed++){const s=fresh({seed});c.depart(s,'patrol',[],{});room(s);assert.equal(s.pendingTraits.length,0);c.dismissReport(s);launch(s);room(s);c.returnToTown(s,'retreat');assert.equal(s.pendingTraits.length,0,'no injury, fear, or rescue experienced');}});
test('grouped skill mode constraints are audited recursively',()=>{const lib={character:{a:{hp:4,skills:['root']}},skill:{root:{group:'child'},child:{mode:['feiyu_baizhan']}},translate:{root_info:'r'}};assert.equal(buildCatalog(lib,'feiyu_longnight').generals.length,0);assert.equal(buildCatalog(lib).generals.length,1);});
test('compatibility catalog checks the requested mode without changing baizhan defaults',()=>{const lib={character:{a:{hp:4,skills:['x']},b:{hp:4,skills:['y']}},skill:{x:{mode:['feiyu_longnight']},y:{forbid:['feiyu_longnight']}},translate:{x_info:'x',y_info:'y'}};assert.deepEqual(buildCatalog(lib).generals.map(x=>x.id),['b']);assert.deepEqual(buildCatalog(lib,'feiyu_longnight').generals.map(x=>x.id),['a']);});
test('structurally broken saves fail before the dashboard can consume them',()=>{
  for(const corrupt of [s=>delete s.inventory,s=>delete s.pendingTraits,s=>s.roster[0].maxHp=null,s=>s.progress[0].contracts=null,s=>s.nextHero=1,s=>s.inventory.push('missing-relic'),s=>s.inventory.push(null)]){const s=fresh();corrupt(s);assert.throws(()=>c.restoreCampaign(JSON.stringify(s)));}
  for(const corrupt of [s=>s.expedition.party.push(s.expedition.party[0]),s=>s.expedition.supplies.food=-1,s=>s.expedition.route=null,s=>s.expedition.will=null]){const s=launch();corrupt(s);assert.throws(()=>c.restoreCampaign(JSON.stringify(s)));}
});
test('learning the second unlocked slot first has a round-trippable empty first slot',()=>{const s=fresh();s.roster[0].xp=200;c.learn(s,s.roster[0].uid,'yingzi',1,catalog);assert.deepEqual(c.restoreCampaign(c.serializeCampaign(s)).roster[0].skills,[null,'yingzi']);});
test('native zero-HP survivors are not treated as dead or permanently removed',()=>{for(const lossRule of ['standard','ironman']){const s=launch(fresh({lossRule}));c.enterRoom(s,0);const b=c.beginBattle(s),uid=s.roster[0].uid;c.settleBattle(s,{id:b.id,outcome:'victory',heroes:party(s).map(id=>({uid:id,hp:id===uid?-1:4,dead:false}))},catalog);assert.equal(c.hero(s,uid).hp,-1);assert(c.living(s).some(h=>h.uid===uid));assert.deepEqual(s.expedition.fallen,[]);assert.equal(s.memorial.length,0);assert.equal(c.restoreCampaign(c.serializeCampaign(s)).roster[0].hp,-1);}});
test('recovered ironman gear is expedition loot until the party actually returns',()=>{const s=launch(fresh({lossRule:'ironman'})),uid=s.roster[0].uid;s.roster[0].trinkets=['anshen'];s.inventory=[];c.enterRoom(s,0);win(s,[uid]);room(s);c.enterRoom(s,0);const b=c.beginBattle(s);c.settleBattle(s,{id:b.id,outcome:'defeat',heroes:c.living(s).map(h=>({uid:h.uid,hp:0,dead:true}))},catalog);assert.deepEqual(s.inventory,[]);assert.deepEqual(s.report.loot.trinkets,[]);});
test('recommended provisions support all camps and two aid events without starvation or darkness',()=>{for(const id of ['0:scout','3:boss']){const s=fresh(),m=missions.find(m=>m.id===id);s.progress.forEach(p=>p.boss=true);c.depart(s,id,party(s),recommendedSupplies(m));while(s.expedition){const e=s.expedition;if(e.light<35&&e.supplies.torch)c.useTorch(s);const lane=e.row===5?1:0;c.enterRoom(s,lane);assert(!e.log.some(x=>['军粮耗尽','暗夜行军'].includes(x.source)));if(s.phase==='preview')win(s);else if(s.phase==='camp'){c.startCamp(s);c.leaveCamp(s);}else c.resolveRoom(s,e.room.type==='event'?'aid':'safe');}assert.equal(s.report.reason,'completed');}});
test('return reports preserve the actual deployed identities beyond the first six roster slots',()=>{const s=fresh();c.recruit(s,'sunquan',catalog);const ids=[s.roster.at(-1).uid,...party(s).slice(0,3)];c.depart(s,'0:scout',ids,{food:11});room(s);c.returnToTown(s,'retreat');assert.deepEqual(s.report.party,ids);assert.deepEqual(c.restoreCampaign(c.serializeCampaign(s)).report.party,ids);});
test('equipping the second trinket slot first creates a dense round-trippable array',()=>{
  const s=fresh(),uid=s.roster[0].uid;
  c.equip(s,uid,'anshen',1);
  assert.equal(0 in s.roster[0].trinkets,true);
  assert.deepEqual(s.roster[0].trinkets,[null,'anshen']);
  assert.deepEqual(c.restoreCampaign(c.serializeCampaign(s)).roster[0].trinkets,[null,'anshen']);
});
test('infirmary trait removal supports choosing a specific negative trait and validates bounds',()=>{
  const s=fresh(),h=s.roster[0];
  h.negative=['firefear','nightfear'];
  assert.throws(()=>c.treatment(s,h.uid,'trait',-1));
  assert.throws(()=>c.treatment(s,h.uid,'trait',2));
  c.treatment(s,h.uid,'trait',1);
  assert.deepEqual(h.negative,['firefear']);
});
test('retreatPreview exposes kept loot, forfeited mission rewards, week advance and fallen count',()=>{
  const s=launch();
  room(s);
  s.expedition.loot={gold:21,wood:5,trinkets:['anshen']};
  s.expedition.fallen=['h1'];
  assert.deepEqual(c.retreatPreview(s,false),{
    stress:0,goldLost:0,woodLost:0,
    keepGold:21,keepWood:5,keepTrinkets:1,
    forfeitGold:90,forfeitWood:6,
    rooms:1,weekAdvanced:true,fallenCount:1,
  });
  room(s);
  s.expedition.loot={gold:21,wood:5,trinkets:['anshen']};
  c.enterRoom(s,0);
  c.beginBattle(s);
  assert.deepEqual(c.retreatPreview(s,true),{
    stress:15,goldLost:6,woodLost:2,
    keepGold:15,keepWood:3,keepTrinkets:1,
    forfeitGold:90,forfeitWood:6,
    rooms:2,weekAdvanced:true,fallenCount:1,
  });
});
