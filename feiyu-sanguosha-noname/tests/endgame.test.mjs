import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as campaign from '../extensions/fuqin-yizhou/campaign.mjs';
import { CHALLENGE_STAGES, battlePlan, challengeStage } from '../extensions/fuqin-yizhou/endgame.mjs';
import { cityModels } from '../extensions/fuqin-yizhou/ui-model.mjs';

const read = async name => JSON.parse(await fs.readFile(new URL(`../extensions/fuqin-yizhou/data/${name}.json`,import.meta.url),'utf8'));
const data={config:await read('official-fuqin'),combat:await read('fuqin-combat-config'),difficulties:await read('fuqin-difficulties')};
const c=data.config;
function won(difficulty=5,final=31){
  const run=campaign.createCampaign(c,{general:'feiyu_blue_fish',difficulty,baseHp:4,seed:1701,originalSkills:['feiyu_baifan'],loadout:[{type:1,id:18715},{type:2,id:c.FuQinYiZhouSkillConf[0].ConfID},{type:3,id:c.FuQinYiZhouCardConf[0].ConfID}]});
  Object.assign(run,{phase:'won',hp:2,currentStage:final,completed:[1,final],unlocked:[],skillSlots:4,copper:700});
  return run;
}
function win(run){
  campaign.beginBattle(c,run,run.unlocked[0]);
  campaign.completeBattle(c,run,{battleId:run.battleId,won:true,hp:1});
}
function settle(run){for(let i=0;i<5&&run.phase==='reward';i++)campaign.claimReward(c,run,-1);}

test('six postgame stages are separate from all official IDs and use six existing map cities',()=>{
  assert.equal(CHALLENGE_STAGES.length,6);
  assert.equal(new Set(CHALLENGE_STAGES.map(s=>s.CityID)).size,6);
  for(const s of CHALLENGE_STAGES){
    assert.ok(!c.FuQinYiZhouStageConf.some(o=>o.StageID===s.StageID));
    assert.ok(c.FuQinYiZhouCityConf.some(x=>x.CityID===s.CityID&&x.Regions.includes(4)));
    for(const id of s.ResultDropIDs)assert.ok(c.FuQinYiZhouDropConf.some(d=>d.ConfID===id));
  }
});
test('both old hell endings unlock the opt-in challenge, preserve the build and restore health',()=>{
  for(const final of [15,31]){
    const run=campaign.restore(campaign.serialize(won(5,final))),old=structuredClone(run);
    assert.equal(campaign.canStartChallenge(run),true);
    campaign.startChallenge(run);
    assert.equal(run.phase,'map');assert.equal(run.hp,campaign.maxHp(run));
    assert.deepEqual(run.skills,old.skills);assert.deepEqual(run.battleSkills,old.battleSkills);assert.deepEqual(run.initialCards,old.initialCards);
    assert.equal(run.general,old.general);assert.equal(run.copper,old.copper);
    assert.deepEqual(campaign.availableStages(c,run).map(x=>x.StageID),[20001]);
    assert.deepEqual(cityModels(c,run,4).filter(x=>x.state==='available').map(x=>x.stage.StageID),[20001]);
    assert.equal(cityModels(c,run,4).length,6);
    assert.deepEqual(campaign.restore(campaign.serialize(run)),run);
  }
});
test('winning the actual Hell route reaches the ordinary ending before opting into postgame',()=>{
  const run=campaign.createCampaign(c,{general:'feiyu_blue_fish',difficulty:5,baseHp:4,seed:1701});
  for(let id=1;id<=15;id++){
    campaign.beginBattle(c,run,id);campaign.completeBattle(c,run,{battleId:run.battleId,won:true,hp:3});
    for(let n=0;n<20&&!['map','won'].includes(run.phase);n++){
      if(run.phase==='reward')campaign.claimReward(c,run,-1);
      else if(run.phase==='shop')campaign.leaveShop(c,run);
      else if(run.phase==='event'){
        const event=c.FuQinYiZhouEventConf.find(e=>e.ConfID===run.eventId);
        for(const choice of event.EventSelectIDs){try{campaign.chooseEvent(c,run,choice);break;}catch{}}
      }
    }
  }
  assert.equal(run.phase,'won');assert.equal(run.challenge,undefined);assert.equal(campaign.canStartChallenge(run),true);
  campaign.startChallenge(run);assert.deepEqual(run.unlocked,[20001]);assert.equal(run.completed.length,15);
});
test('lower difficulties, ongoing games and incomplete wins cannot enter or skip the challenge',()=>{
  for(const run of [won(1),won(2),won(3),won(4),{...won(),phase:'map'},{...won(),completed:[1]}]){
    const before=campaign.serialize(run);assert.equal(campaign.canStartChallenge(run),false);
    assert.throws(()=>campaign.startChallenge(run));assert.equal(campaign.serialize(run),before);
  }
  const run=won();campaign.startChallenge(run);
  const before=campaign.serialize(run);assert.throws(()=>campaign.beginBattle(c,run,20006));assert.equal(campaign.serialize(run),before);
  assert.throws(()=>campaign.startChallenge(run));
});
test('all six wins unlock exactly the next tier, pay once, heal, offer rewards and finish',()=>{
  const run=won();campaign.startChallenge(run);
  for(const stage of CHALLENGE_STAGES){
    assert.deepEqual(campaign.availableStages(c,run).map(s=>s.StageID),[stage.StageID]);
    win(run);const after=campaign.serialize(run);
    assert.equal(run.hp,campaign.maxHp(run));assert.equal(run.challenge.cleared,stage.ChallengeTier);
    assert.throws(()=>campaign.completeBattle(c,run,{battleId:run.battleId,won:true,hp:1}));assert.equal(campaign.serialize(run),after);
    if(stage.ChallengeTier<6){assert.equal(run.phase,'reward');assert.ok(run.rewards.length);const restored=campaign.restore(after);assert.deepEqual(restored.rewards,run.rewards);settle(run);assert.equal(run.phase,'map');}
  }
  assert.equal(run.phase,'won');assert.deepEqual(run.unlocked,[]);assert.equal(campaign.canStartChallenge(run),false);
  assert.equal(campaign.restore(campaign.serialize(run)).challenge.cleared,6);
});
test('challenge reward replacement resumes the chain and save rollback preserves entry state',()=>{
  const run=won();campaign.startChallenge(run);win(run);
  campaign.claimReward(c,run,-1);assert.equal(run.rewards[0].type,2);
  run.skills=c.FuQinYiZhouSkillConf.slice(0,4).map(x=>x.ConfID);
  campaign.claimReward(c,run,0);assert.equal(run.phase,'replace');
  const resumed=campaign.restore(campaign.serialize(run));campaign.replaceSkill(c,resumed,-1);
  assert.equal(resumed.phase,'map');assert.deepEqual(resumed.unlocked,[20002]);
  campaign.beginBattle(c,resumed,20002);const entry={rng:resumed.rng,hp:resumed.hp,battleSequence:resumed.battleSequence};
  resumed.hp=1;resumed.rng=7;const restored=campaign.restore(campaign.serialize(resumed));
  assert.equal(restored.phase,'map');assert.equal(restored.rng,entry.rng);assert.equal(restored.hp,entry.hp);assert.equal(restored.battleSequence,entry.battleSequence-1);
});
test('defeat retains the hell clear and allows retry without duplicate rewards or progress',()=>{
  const run=won();campaign.startChallenge(run);campaign.beginBattle(c,run,20001);
  const copper=run.copper;campaign.completeBattle(c,run,{battleId:run.battleId,won:false,hp:0});
  assert.equal(run.phase,'lost');assert.ok(run.completed.includes(31));assert.equal(run.challenge.cleared,0);
  const restored=campaign.restore(campaign.serialize(run));campaign.retryChallenge(restored);
  assert.equal(restored.hp,campaign.maxHp(restored));assert.equal(restored.copper,copper);assert.deepEqual(restored.unlocked,[20001]);
  assert.equal(restored.phase,'map');assert.throws(()=>campaign.retryChallenge(restored));
});
test('malformed, premature or out-of-order challenge saves are rejected',()=>{
  const run=won();campaign.startChallenge(run);
  for(const change of [r=>r.difficulty=4,r=>r.challenge.cleared=3,r=>r.challenge.version=2,r=>r.unlocked=[20006],r=>r.completed.push(20002),r=>delete r.challenge,r=>r.phase='won']){
    const bad=structuredClone(run);change(bad);assert.throws(()=>campaign.restore(campaign.serialize(bad)));
  }
});
test('each tier strictly raises every existing enemy health, opening hand and armor, then adds reinforcements',()=>{
  const run=won();campaign.startChallenge(run);const before=JSON.stringify(data);let previous;
  for(const s of CHALLENGE_STAGES){
    const plan=battlePlan(data,run,s.StageID);
    assert.ok(plan.profiles.length>=4&&plan.profiles.length<=6);
    assert.equal(new Set(plan.profiles.map(p=>p.GeneralID)).size,plan.profiles.length);
    for(const p of plan.profiles){assert.ok(p.SetSpells.length);assert.ok(!p.SetSpells.includes(464));assert.ok(p.maxHp>13);}
    if(previous){
      for(const old of previous.profiles){const next=plan.profiles.find(p=>p.GeneralID===old.GeneralID);assert.ok(next.maxHp>old.maxHp);assert.ok(next.initialHand>old.initialHand);assert.ok(next.armor>old.armor);}
      for(const key of ['drawPhaseAdditionalCards','additionalShaUses','turnRecovery','damageAddition'])assert.ok(plan.difficulty[key]>=previous.difficulty[key]);
    }
    previous=plan;
  }
  assert.equal(previous.profiles.length,6);assert.equal(JSON.stringify(data),before);
});
test('official combat plans retain exact configured seats and difficulty values',()=>{
  const run=won(3);const plan=battlePlan(data,run,31),d=data.difficulties[2].additive;
  assert.deepEqual(plan.difficulty,d);assert.equal(plan.profiles.length,4);
  for(const p of plan.profiles){assert.equal(p.maxHp,p.MaxHp+d.initialAndMaxHpAddition);assert.equal(p.initialHand,p.FirstHandCount+d.initialHandAddition);assert.equal(p.armor,0);}
  assert.equal(challengeStage(31),undefined);
});
