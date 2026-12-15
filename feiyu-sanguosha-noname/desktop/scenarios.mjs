/* GPL-3.0-only. Deterministic fixtures in the REAL noname event loop. */
import { lib, game, get, ui, _status } from 'noname';

const K='feiyu_yjcm_kuipan', N='feiyu_yjcm_ningpao', G=N+'_guard';
const results=[];
const equal=(actual,expected,message)=>{if(actual!==expected)throw new Error(`${message}: expected ${expected}, got ${actual}`);};
const ok=(value,message)=>{if(!value)throw new Error(message);};
async function test(name,fn){
  if(window.__feiyuScenarioFilter&&!new RegExp(window.__feiyuScenarioFilter).test(name))return;
  console.log('FEIYU_SCENARIO '+name);
  window.__feiyuScenarios.current=name;
  try{await fn();results.push({name,passed:true});}
  catch(error){results.push({name,passed:false,error:String(error.stack)});}
}

export function install(){
  window.__feiyuScenarios={done:false,results,current:'waiting for native selection'};
  lib.skill.feiyu_verify_scenarios={
    trigger:{global:'phaseBefore'},forced:true,popup:false,firstDo:true,priority:100000,
    filter(){return !window.__feiyuScenarioStarted;},
    async content(){
      window.__feiyuScenarioStarted=true;
      while(!_status.auto)await new Promise(r=>setTimeout(r,50));
      try{await run();}catch(e){results.push({name:'suite',passed:false,error:String(e.stack)});}
      window.__feiyuScenarios.done=true;
      window.__feiyuScenarios.passed=results.length>0&&results.every(r=>r.passed);
      // The verifier exits the process after persisting results. Avoid random subsequent phases.
      await new Promise(()=>{});
    },
  };
  game.addGlobalSkill('feiyu_verify_scenarios');
}

async function run(){
  const owner=game.me;
  const others=game.players.filter(p=>p!==owner);
  const [enemy,friend,other]=others;
  const reset=async(id='feiyu_yjcm_weicaozhang')=>{
    for(const p of game.players){
      p.removeSkill(G);
      p.uninit();p.init(p===owner?id:'sunquan');
      if(p!==owner)await p.clearSkills();
      p.identity=p===owner?'zhu':p===friend?'zhong':'fan';p.setIdentity();p.ai.shown=1;
      p.hp=p===owner?lib.character[id].hp:12;
      p.maxHp=p===owner?(lib.character[id].maxHp||p.hp):12;p.hujia=0;p.update();
      if(p.countCards('hej'))await p.lose(p.getCards('hej'),ui.discardPile);
      p.actionHistory.push({useCard:[],respond:[],skipped:[],lose:[],gain:[],sourceDamage:[],damage:[],custom:[],useSkill:[]});
      p.stat.push({card:{},skill:{}});
    }
    game.zhu=owner;
    _status.currentPhase=owner;
  };
  const gain=async(p,names)=>{
    const cards=names.map((name,i)=>game.createCard(name,'spade',i+2));
    await p.gain(cards,'gain2');return cards;
  };
  const equip=async()=>{const [card]=await gain(owner,['zhuge']);await owner.useCard(card,owner);};
  const hit=async(target=enemy)=>owner.useCard({name:'sha',isCard:true},target,false);
  const signal=async(name)=>{
    const event=game.createEvent('feiyu_fixture');event.player=owner;event.signal=name;
    event.setContent(async event=>{await event.trigger(event.signal);});await event;
  };

  await test('kuipan: damage card alone does not start combo',async()=>{
    await reset();await hit();equal(owner.hp,5,'owner HP');equal(enemy.hp,11,'ordinary sha damage');
  });
  await test('kuipan: equip + sha loses HP and draws before damage',async()=>{
    await reset();await equip();const before=owner.countCards('h');await hit();
    equal(owner.hp,4,'combo HP cost');ok(owner.countCards('h')>=before+1,'lost-HP draw');
    ok(enemy.hp<=10,'HP loss plus actual damage');
    ok(owner.getHistory('useCard').some(e=>e.feiyuKuipan===owner.playerid),'real combo event');
  });
  await test('kuipan: intervening card breaks combo',async()=>{
    await reset();await equip();await owner.useCard({name:'wuzhong',isCard:true},owner);await hit();
    equal(owner.hp,5,'no combo cost');equal(enemy.hp,11,'one ordinary damage');
  });
  await test('kuipan: only gain-history participants can replay after the original resolves',async()=>{
    await reset();await gain(friend,['shan']);await equip();await hit();
    ok(friend.getHistory('useCard').some(e=>e.card.name==='sha'&&e.targets.includes(enemy)),'eligible ally replayed sha');
    equal(other.getHistory('useCard').length,0,'non-recipient cannot replay');
    const original=owner.getHistory('useCard').find(e=>e.feiyuKuipan);
    ok(original.finished,'original completed before aftermath finishes');
  });
  await test('kuipan: multi-target card costs each distinct participant one HP',async()=>{
    await reset();await equip();await owner.useCard({name:'wanjian',isCard:true},[enemy,other],false);
    equal(owner.hp,4,'source not charged per target');ok(enemy.hp<=10&&other.hp<=10,'both original targets lose HP');
  });
  await test('ningpao: discard two, two recipients draw two, zero-card use allowed',async()=>{
    await reset();const cards=await gain(owner,['shan','shan']);
    await owner.useSkill({skill:N,cards,targets:[owner,friend]});
    equal(friend.countCards('h'),2,'friend draws');equal(owner.countCards('h'),2,'owner draws');
    ok(owner.getStorage(G).includes(friend),'friend protected');
    await owner.useSkill({skill:N,cards:[],targets:[other],addCount:false});
    ok(owner.getStorage(G).includes(other),'zero-card protection');equal(other.countCards('h'),0,'draw zero');
  });
  await test('ningpao: first damage prevented, repeated damage is not',async()=>{
    await reset();await owner.useSkill({skill:N,cards:[],targets:[friend]});
    const hp=friend.hp;await friend.damage(2,enemy);
    equal(friend.hp,hp,'first damage prevented');equal(owner.hp,4,'owner pays one HP');
    ok(owner.getHistory('custom').some(e=>e.feiyuNingpao===friend.playerid),'first occurrence consumed');
    ok(owner.getStorage(G).includes(owner),'reactive protection selected again');
    await friend.damage(2,enemy);equal(friend.hp,hp-2,'second damage passes');equal(owner.hp,4,'no second cost');
  });
  await test('ningpao: next other-player turn refreshes first-damage allowance',async()=>{
    await reset();await owner.useSkill({skill:N,cards:[],targets:[friend]});await friend.damage(1,enemy);
    await friend.phase().set('phaseList',[]);const hp=owner.hp;await friend.damage(1,enemy);
    equal(friend.hp,12,'first damage of new turn prevented');equal(owner.hp,hp-1,'new turn pays again');
  });
  await test('ningpao: earlier damage before granting protection counts',async()=>{
    await reset();await friend.damage(1,enemy);await owner.useSkill({skill:N,cards:[],targets:[friend]});
    await friend.damage(1,enemy);equal(friend.hp,10,'not the first damage this turn');equal(owner.hp,5,'no cost');
  });
  await test('ningpao: protection expires at owner next turn',async()=>{
    await reset();await owner.useSkill({skill:N,cards:[],targets:[friend]});
    await owner.phase().set('phaseList',[]);
    ok(!owner.hasSkill(G),'temporary skill removed');equal(owner.getStorage(G).length,0,'targets cleared');
  });
  await test('dongzhuo: self-target grows max HP and draws',async()=>{
    await reset('v_dongzhuo');owner.hp=owner.maxHp=6;owner.update();await equip();
    equal(owner.maxHp,7,'guangyong max HP');equal(owner.countCards('h'),1,'guangyong draw');
  });
  await test('dongzhuo: wounded other-target steals before reducing max HP',async()=>{
    await reset('v_dongzhuo');owner.hp=4;owner.maxHp=6;owner.update();await gain(enemy,['shan']);
    await owner.useCard({name:'guohe',isCard:true},enemy,false);
    equal(owner.maxHp,5,'wounded max HP reduced');ok(owner.countCards('h')>=1,'stolen card');
  });
  await test('dongzhuo juchui: lower max-HP enemy loses HP',async()=>{
    await reset('v_dongzhuo');enemy.hp=3;enemy.maxHp=4;enemy.update();await gain(enemy,['shan']);await equip();
    await owner.useCard({name:'guohe',isCard:true},enemy,false);equal(enemy.hp,2,'lose-HP choice');
  });
  await test('dongzhuo juchui: lower max-HP ally recovers',async()=>{
    await reset('v_dongzhuo');friend.hp=3;friend.maxHp=4;friend.update();await gain(friend,['shan']);await equip();
    await owner.useCard({name:'guohe',isCard:true},friend,false);equal(friend.hp,4,'recover choice');
  });
  await test('dongzhuo juchui: higher max-HP target type ban expires at turn end',async()=>{
    await reset('v_dongzhuo');await gain(enemy,['shan']);await equip();
    await owner.useCard({name:'guohe',isCard:true},enemy,false);
    equal(enemy.getStorage('dcjuchui_ban').length,1,'one category disabled');
    await signal('phaseAfter');ok(!enemy.hasSkill('dcjuchui_ban'),'category ban removed');
  });
  await test('dongzhuo juchui: canceled choice does not change target HP',async()=>{
    await reset('v_dongzhuo');friend.hp=friend.maxHp=4;friend.update();await gain(friend,['shan']);await equip();
    await owner.useCard({name:'guohe',isCard:true},friend,false);equal(friend.hp,4,'AI declines harmful branch');
    ok(!owner.getHistory('useSkill').some(e=>e.skill==='dcjuchui'),'no activation logged');
  });
  await test('guanyu: heart card is sha, damage draws and marks nightmare',async()=>{
    await reset('dc_shen_guanyu');const card=game.createCard('shan','heart',8);await owner.gain(card,'gain2');
    equal(get.name(card,owner),'sha','heart conversion');await owner.useCard(card,enemy,false);
    ok(enemy.countMark('dcwuhun')>=1,'damage nightmare mark');ok(owner.countCards('h')>=1,'damage draw');
  });
  await test('zhangfei: shencai obtains the judgment card and applies a sentence',async()=>{
    await reset('shen_zhangfei');const judgment=game.createCard('tao','heart',3);ui.cardPile.insertBefore(judgment,ui.cardPile.firstChild);
    await owner.useSkill({skill:'shencai',targets:[enemy]});
    ok(owner.getCards('h').includes(judgment),'judgment obtained');
    ok(enemy.hasSkill('shencai_losehp'),'HP sentence applied');
    const hp=enemy.hp;await enemy.damage(1,owner);equal(enemy.hp,hp-2,'sentence adds HP loss');
  });
  await test('liubei: longnu conversion alternates HP and max-HP costs',async()=>{
    await reset('shen_liubei');const red=game.createCard('shan','heart',2);await owner.gain(red,'gain2');
    await signal('phaseUseBegin');equal(owner.hp,5,'yang HP cost');equal(get.name(red,owner),'sha','red converts');equal(get.nature(red,owner),'fire','fire sha');
    owner.removeSkill('nzry_longnu_1');await signal('phaseUseBegin');equal(owner.maxHp,5,'yin max-HP cost');
    const trick=game.createCard('guohe','spade',4);await owner.gain(trick,'gain2');equal(get.name(trick,owner),'sha','trick converts');equal(get.nature(trick,owner),'thunder','thunder sha');
  });
  await test('wuzhugeliang: jincui opening hand and zhizhe physical clone',async()=>{
    await reset('wu_zhugeliang');equal(owner.maxHp,7,'distinct max HP retained');await signal('enterGame');equal(owner.countCards('h'),7,'opening hand seven');
    const card=owner.getCards('h')[0];await owner.useSkill({skill:'dczhizhe',cards:[card],targets:[]});
    ok(owner.getCards('h').some(c=>c!==card&&c.hasGaintag('dczhizhe')&&c.name===card.name),'marked duplicate created');
    ok(owner.awakenedSkills.includes('dczhizhe'),'limited skill consumed');
  });
  await test('wuluxun: zhangcai draws and ruxian removes number restriction',async()=>{
    await reset('wu_luxun');const card=game.createCard('sha','spade',8);await owner.gain(card,'gain2');
    await owner.useCard(card,enemy,false);ok(owner.countCards('h')>=1,'number-eight draws');
    await owner.useSkill({skill:'dcruxian',targets:[]});ok(owner.hasSkill('dczhangcai_all'),'all numbers enabled');
  });
  await test('yuecaozhi: original hand becomes fu with an alternative card name',async()=>{
    await reset('yue_caozhi');const cards=await gain(owner,['sha','shan']);await signal('enterGame');
    ok(cards.every(c=>lib.skill.dcfuyue.hasFuyueTag(c)),'all opening cards marked');
    ok(cards.every(c=>lib.skill.dcfuyue.getFuyueName(c)),'all fu have another name');
    ok(cards.every(c=>owner.canIgnoreHandcard(c)),'fu excluded from hand limit');
  });
  await test('huangzhong: zhanjue draws and lieqiong actually triggers after damage',async()=>{
    await reset('shen_huangzhong');await signal('phaseUseBegin');ok(owner.countCards('h')>=4,'zhanjue draws HP count');
    const before=owner.getHistory('useSkill').length;await enemy.damage(1,owner);
    ok(owner.getHistory('useSkill').slice(before).some(e=>e.skill==='new_dclieqiong'),'lieqiong resolved from damage');
  });
  await test('mouhuanggai: lieji raises damage of existing hand cards',async()=>{
    await reset('dc_sb_huanggai');const [sha]=await gain(owner,['sha']);await owner.useCard({name:'wuzhong',isCard:true},owner);
    ok(sha.gaintag.some(t=>t.startsWith('dcsblieji_effect')),'damage card marked');
    const hp=enemy.hp;await owner.useCard(sha,enemy,false);equal(enemy.hp,hp-2,'boosted damage');
  });
  await test('zhangfei xunshi: multi-target trick becomes colorless sha and increases shencai',async()=>{
    await reset('shen_zhangfei');const [card]=await gain(owner,['wanjian']);equal(get.name(card,owner),'sha','multi-target conversion');equal(get.color(card,owner),'none','colorless');
    await owner.useCard(card,enemy,false);equal(owner.countMark('shencai'),1,'extra shencai use granted');
  });
  await test('liubei jieying: remains chained, expands hand limit and chains at end phase',async()=>{
    await reset('shen_liubei');await signal('enterGame');ok(owner.isLinked(),'starts linked');await owner.link(false);ok(owner.isLinked(),'cannot unlink');
    equal(owner.getHandcardLimit(),owner.hp+2,'linked hand limit');await signal('phaseJieshuBegin');
    ok(others.some(p=>p.isLinked()),'another player linked');ok(owner.countCards('h')>0,'linked owner draws');
  });
  await test('wuzhugeliang qingshi: repeated name in hand raises damage inside play phase',async()=>{
    await reset('wu_zhugeliang');const [card]=await gain(owner,['sha','sha','sha']);
    const phase=game.createEvent('phaseUse');phase.player=owner;phase.card=card;phase.target=enemy;
    phase.setContent(async event=>{await event.player.useCard(event.card,event.target,false);});await phase;
    equal(enemy.hp,10,'qingshi damage bonus');ok(owner.getStorage('dcqingshi_clear').includes('sha'),'name consumed this turn');
  });
  await test('wuluxun xiongmu: only first damage in a turn is reduced',async()=>{
    await reset('wu_luxun');const hp=owner.hp;await owner.damage(2,enemy);equal(owner.hp,hp-1,'first damage reduced to one');
    await owner.damage(1,enemy);equal(owner.hp,hp-2,'second damage is not reduced');
  });
  await test('yuecaozhi wenlan: two fu sharing a name obtain further marked cards',async()=>{
    await reset('yue_caozhi');
    // Wenlan counts the global use/respond history, which survives uninit().
    // Finish any preceding fixture's odd pair through a real card-use event.
    const prior=game.getAllGlobalHistory('everything',e=>['useCard','respond'].includes(e.name)&&e.player===owner&&get.type(e.card)!=='delay').length;
    console.log('FEIYU_SCENARIO Wenlan fixture prior events '+prior);
    if(prior%2)await owner.useCard({name:'wuzhong',isCard:true},owner,false);
    if(owner.countCards('h'))await owner.lose(owner.getCards('h'),ui.discardPile);
    const reward=game.createCard('sha','heart',7);ui.cardPile.insertBefore(reward,ui.cardPile.firstChild);
    const cards=await gain(owner,['sha','sha']);await signal('enterGame');
    await owner.useCard(cards[0],enemy,false);await owner.useCard(cards[1],enemy,false);
    ok(owner.getHistory('useSkill').some(e=>e.skill==='dcwenlan'),'wenlan triggered');
    ok(owner.getCards('h').includes(reward)&&lib.skill.dcfuyue.hasFuyueTag(reward),'the actual matching pile card is obtained as fu');
  });
  await test('mouhuanggai quzhou: revealed sha is actually used',async()=>{
    await reset('dc_sb_huanggai');const card=game.createCard('sha','spade',9);ui.cardPile.insertBefore(card,ui.cardPile.firstChild);
    await owner.useSkill({skill:'dcsbquzhou',targets:[]});ok(owner.getHistory('useCard').some(e=>e.cards.includes(card)),'revealed sha used through engine');
  });
  await test('kuipan: original target dying from HP loss stops follow-up',async()=>{
    await reset();const doomed=others.at(-1);doomed.hp=1;doomed.update();await equip();
    await hit(doomed);ok(doomed.isDead(),'target died from combo loss');
    equal(owner.getHistory('useCard').filter(e=>e.card.name==='sha').length,1,'no replay against dead target');
  });
  await test('ningpao: fatal HP cost still prevents damage and stops reactivation',async()=>{
    await reset();owner.identity='zhong';other.identity='zhu';game.zhu=other;owner.hp=1;owner.update();
    await owner.useSkill({skill:N,cards:[],targets:[owner]});const event=owner.damage(2,enemy);await event;
    ok(owner.isDead(),'owner dies from HP loss');ok(event._cancelled,'original damage canceled');
    equal(owner.getHistory('damage').length,0,'HP loss is not damage');
  });
}
