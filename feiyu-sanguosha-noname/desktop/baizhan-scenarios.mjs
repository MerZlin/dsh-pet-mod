/* GPL-3.0-only. Real queued events in the isolated Baizhan verification match. */
import {lib,game,get,ui,_status} from 'noname';
import {attachGrowth} from '/extension/百战成名/skills.js';
const results=[];
const equal=(a,b,message)=>{if(a!==b)throw new Error(`${message}: ${a} != ${b}`);};
const ok=(value,message)=>{if(!value)throw new Error(message);};
async function test(name,fn){if(window.process?.env.FEIYU_VERIFY_SCENARIOS&&!name.includes(window.process.env.FEIYU_VERIFY_SCENARIOS))return;window.__baizhanScenarios.current=name;console.log('BZ_SCENARIO '+name);try{await fn();results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:String(e.stack)});}}
export function install(){
  window.__baizhanScenarios={done:false,results};
  lib.skill.bz_verify={trigger:{global:'phaseBefore'},forced:true,popup:false,firstDo:true,priority:100000,filter(){return !window.__bzTesting;},async content(){window.__bzTesting=true;while(!_status.auto)await new Promise(r=>setTimeout(r,100));try{await run();}catch(e){results.push({name:'suite',passed:false,error:String(e.stack)});}window.__baizhanScenarios.done=true;window.__baizhanScenarios.passed=results.every(x=>x.passed);await new Promise(()=>{});}};
  game.addGlobalSkill('bz_verify');
}
async function run(){
  const p=game.me,friend=game.players.find(x=>x!==p&&x.side),[enemy,second]=game.players.filter(x=>!x.side),decks=game.baizhanDecks,run=game.baizhanRun;
  const reset=async(augments=[])=>{
    for(const q of game.players){await q.clearSkills();q.hp=q.maxHp=q===p?8:30;q.hujia=0;q.storage.baizhan={types:[]};q.update();if(q.countCards('hej'))await q.lose(q.getCards('hej'),ui.discardPile);q.actionHistory.push({useCard:[],respond:[],skipped:[],lose:[],gain:[],sourceDamage:[],damage:[],custom:[],useSkill:[]});q.stat.push({card:{},skill:{},triggerSkill:{}});}
    run.skills=[];run.augments=augments;run.relics=[];run.questNames=[];attachGrowth(p,run);_status.currentPhase=p;game.roundNumber++;
  };
  const give=async(q,name,suit='heart',number=7)=>{const c=game.createCard2(name,suit,number);await q.gain(c,'gain2');return c;};
  await test('opening hands come from each role own deck',async()=>{for(const q of game.players)ok(q.getCards('h').every(c=>decks.owners.get(c)===q.playerid),'native gameDraw ownership '+q.name);});
  await test('native draw and judge use the receiving role deck',async()=>{
    await reset();const top=friend.getTopCards(1,true)[0];await friend.draw();ok(friend.getCards('h').includes(top),'friend draw');
    equal(get.position(p.getTopCards(1,true)[0]),'c','native position recognizes private pile');
    const judge=p.getTopCards(1,true)[0];const result=await p.judge(()=>1).forResult();equal(result.card,judge,'judge draws owner top');
  });
  await test('stolen physical card returns to original owner after native use',async()=>{
    await reset();const cards=friend.getTopCards(24),original=cards.find(c=>c.name==='sha');for(const c of cards)if(c!==original)decks.piles.get(friend.playerid).append(c);ok(original,'starter contains sha');await friend.gain(original);await p.gain(original,friend,'giveAuto');await p.useCard(original,enemy);
    equal(get.position(original,true),'d','used physical card discarded');decks.wash(friend.playerid);equal(original.parentNode,decks.piles.get(friend.playerid),'recycled by original owner');
  });
  await test('washing cannot reclaim a stolen card still held by another role',async()=>{
    await reset();const c=friend.getTopCards(1)[0];await p.gain(c);decks.wash(friend.playerid);ok(p.getCards('h').includes(c),'held card retained');
    const publicCard=game.createCard2('tao','heart',3);await game.cardsDiscard(publicCard);decks.wash(p.playerid);equal(publicCard.parentNode,ui.discardPile,'public card not swallowed by private wash');
  });
  await test('empty personal deck returns no cards without ending all combat',async()=>{
    await reset();const pile=decks.piles.get(p.playerid);decks.wash(p.playerid);const held=[...pile.childNodes];for(const c of held)ui.special.append(c);equal(p.getTopCards(2).length,0,'empty draw');ok(!_status.over,'battle remains active');for(const c of held)pile.append(c);
  });
  await test('native guanxing keeps personal cards in the same private pile',async()=>{
    await reset();const enemyTop=enemy.getTopCards(1,true)[0];p.addSkill('guanxing');const before=decks.piles.get(p.playerid).childNodes.length;
    await p.phase().set('phaseList',['phaseZhunbei']);equal(decks.piles.get(p.playerid).childNodes.length,before,'guanxing conserves pile size');equal(enemy.getTopCards(1,true)[0],enemyTop,'enemy top not changed');
  });
  await test('native wugu uses public supply and never consumes a private draw pile',async()=>{
    await reset();const counts=decks.snapshot().map(x=>x.draw);await p.useCard({name:'wugu',isCard:true},game.players,false);equal(JSON.stringify(decks.snapshot().map(x=>x.draw)),JSON.stringify(counts),'private draw counts unchanged');for(const q of game.players)ok(q.getCards('h').every(c=>(decks.owners.get(c)||'public')==='public'),'public supply ownership');
  });
  await test('baizhan combines three categories through native use events',async()=>{
    await reset(['baizhan']);await p.useCard({name:'sha',isCard:true},enemy,false);await p.useCard({name:'wuzhong',isCard:true},p,false);const equip=await give(p,'bagua');await p.useCard(equip,p);equal(p.storage.baizhan.bonusSha,1,'sha limit bonus');equal(p.countCards('h'),4,'trick two plus augment two');
  });
  await test('tongpao creates one real redirected damage and two draw cards per round',async()=>{
    await reset(['tongpao']);await p.damage(2,enemy);equal(p.hp,7,'one damage retained');equal(friend.hp,29,'one damage transferred');equal(friend.countCards('h'),2,'native draw after damage');await p.damage(2,enemy);equal(friend.hp,29,'no second redirect this round');
  });
  await test('tongpao declined first opportunity is not offered again later that round',async()=>{
    await reset(['tongpao']);friend.hp=1;friend.update();await p.damage(1,enemy);equal(p.hp,7,'unsafe transfer declined by native AI');
    friend.hp=30;friend.update();await p.damage(1,enemy);equal(friend.hp,30,'first opportunity has already passed');equal(p.hp,6,'second hit is not redirected');
  });
  await test('beishui damage bonus is consumed only once in a turn',async()=>{
    await reset(['beishui']);p.hp=4;p.update();await enemy.damage(1,p);await enemy.damage(1,p);equal(enemy.hp,27,'two then one');
  });
  await test('qibu completes a persistent seven-name quest and draws once',async()=>{
    await reset(['qibu']);run.questNames=['sha','shan','tao','jiu','guohe','shunshou'];await p.useCard({name:'wuzhong',isCard:true},p,false);equal(run.questNames.length,7,'quest complete '+JSON.stringify({names:run.questNames,live:game.baizhanRun.questNames,skills:p.getSkills(),events:game.getAllGlobalHistory('everything',e=>e.name==='bz_quest').map(e=>({name:e.name,card:e._trigger?.card?.name}))}));equal(p.countCards('h'),3,'base two and quest one');await p.useCard({name:'wuzhong',isCard:true},p,false);equal(p.countCards('h'),5,'quest once per own turn');
  });
  await test('equipment loss relic triggers on actual equipment movement once',async()=>{
    await reset();run.relics=['cangfeng'];const c=await give(p,'bagua');await p.equip(c);await p.discard(p.getCards('e'));equal(p.countCards('h'),2,'equipment loss bonus');
  });
  await test('equipment augment draws once after a real equip card use',async()=>{
    await reset(['bingjing']);const c=await give(p,'bagua');await p.useCard(c,p);equal(p.countCards('h'),1,'equipment augment draw');
  });
  await test('ceying responds to a teammate damage once per round',async()=>{
    await reset(['ceying']);await friend.damage(1,enemy);equal(p.countCards('h'),2,'team damage draws two');await friend.damage(1,enemy);equal(p.countCards('h'),2,'only once in round');
  });
  await test('qice retrieves only the first actual non-delayed trick card each own turn',async()=>{
    await reset(['qice']);const c=await give(p,'wuzhong');await p.useCard(c,p);ok(p.getCards('h').includes(c),'actual trick returned');await p.useCard(c,p);ok(!p.getCards('h').includes(c),'second use not returned');
  });
  await test('lianying and yunchou operate through real draw phases',async()=>{
    await reset(['lianying','yunchou']);await friend.phase().set('phaseList',['phaseDraw']);equal(friend.countCards('h'),3,'ally two plus one');await p.phase().set('phaseList',['phaseDraw']);equal(p.countCards('h'),4,'main two plus both bonuses');
  });
  await test('zaiqi rescues the first dying event without overriding the native dying flow',async()=>{
    await reset(['zaiqi','beishui']);p.hp=1;await p.damage(1,enemy);equal(p.hp,1,'one native recover');ok(p.isIn(),'main survived');equal(friend.countCards('h'),1,'team draw');equal(p.countCards('h'),2,'beishui first dying draw');
  });
  await test('boss half-health transition preserves original skills and adds yingzi',async()=>{
    await reset();enemy.addSkill(['jianxiong','bz_boss']);enemy.hp=16;await enemy.damage(2,p);ok(enemy.hasSkill('yingzi')&&enemy.hasSkill('jianxiong'),'new and original coexist');equal(enemy.countCards('h'),2,'boss draws two; cardless damage gives no jianxiong card');
  });
  await test('published enemy supply adds cards through the native draw phase',async()=>{
    await reset();enemy.storage.bzEnemyDraw=2;enemy.addSkill('bz_enemy_supply');
    await enemy.phase().set('phaseList',['phaseDraw']);equal(enemy.countCards('h'),4,'two base cards plus two published supply');
  });
  await test('finale boss half-health transformation fires once and keeps original skills',async()=>{
    await reset();enemy.addSkill(['jianxiong','bz_finale_boss']);enemy.hp=16;await enemy.damage(1,p);
    ok(enemy.hasSkill('jianxiong')&&enemy.hasSkill('yingzi')&&enemy.hasSkill('paoxiao'),'original plus both granted skills');equal(enemy.countCards('h'),2,'one transition draw');
    await enemy.damage(1,p);equal(enemy.countCards('h'),2,'second damage does not retrigger');
  });
  await test('more than twenty acquired skills attach without removing originals',async()=>{
    await reset();p.addSkill('wusheng');const ids=game.baizhanCatalog.skills.filter(s=>!lib.skill[s.id].init&&!lib.skill[s.id].group&&s.id!=='wusheng').slice(0,25).map(s=>s.id);p.addSkill(ids);ok(ids.every(id=>p.hasSkill(id)),'all 25 skills active');ok(p.hasSkill('wusheng'),'original remains');
  });
  await test('loop guard pauses repeated unchanged native triggers and permits explicit continuation',async()=>{
    await reset();const guard=game.baizhanGuard.guard,limit=guard.limit;guard.limit=3;guard.reset();
    lib.skill.baizhan_guard_probe={trigger:{global:'baizhanProbe'},forced:true,popup:false,async content(){}};p.addSkill('baizhan_guard_probe');
    for(let i=0;i<3;i++){const e=game.createEvent('baizhanProbeEvent');e.player=p;e.setContent(async event=>{await event.trigger('baizhanProbe');});await e;}
    equal(game.baizhanLoopReport?.skill,'baizhan_guard_probe','loop trace identifies exact skill');guard.limit=limit;guard.reset();await p.removeSkills('baizhan_guard_probe');
  });
  await test('first enemy kill schedules a real extra action phase',async()=>{
    await reset(['chengsheng']);enemy.hp=1;await enemy.damage(1,p);ok(p.storage.baizhan.chengsheng,'kill augment consumed');ok(game.hasPlayer(q=>q===second),'second enemy keeps encounter alive');ok(game.getAllGlobalHistory('everything',e=>e.name==='phaseUse'&&e.player===p).length>0,'native extra phase recorded');
  });
}
