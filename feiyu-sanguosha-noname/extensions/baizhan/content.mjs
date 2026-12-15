/* GPL-3.0-only. Original campaign content; existing noname cards and generals. */
export const CHAPTERS = ['起势·荆襄', '交锋·益州', '破局·中原'];
export const FINALE_NAME='终局·长安';
export const DIFFICULTIES=[
  {id:'normal',name:'普通',hp:0,opening:0,eliteOnlyOpening:false,draw:0,text:'沿用原三章强度，适合探索武将与技能组合。'},
  {id:'hard',name:'鏖战',hp:1,opening:1,eliteOnlyOpening:true,draw:0,text:'所有敌军体力上限额外＋1；精英与首领起手额外＋1张。推荐挑战。'},
  {id:'nightmare',name:'绝境',hp:2,opening:1,eliteOnlyOpening:false,draw:1,text:'所有敌军体力上限额外＋2、起手额外＋1张；精英与首领摸牌阶段额外＋1张。'},
];
export const SEALS=[
  {id:'red',name:'赤誓玉',text:'前三章营地放弃本次恢复或删牌，改为立誓取玉。'},
  {id:'green',name:'青锋玉',text:'击败地图标记的镇玉精英。该阵容额外＋1体力上限、起手＋1张。'},
  {id:'blue',name:'苍璧玉',text:'前三章领取遗物奖励时，放弃这一组遗物换玉。'},
];
export function isSealElite(run,node){return node?.type==='elite'&&node.chapter<3&&(node.sealElite===true||(node.sealElite==null&&node.row===3&&node.lane===2));}
export function enemyProfile(run,node,id){
  const difficulty=DIFFICULTIES.find(d=>d.id===(run.difficulty||'normal'));
  if(!difficulty)throw new Error('未知征程难度');
  const strong=node.type==='elite'||node.type==='boss',boss=node.type==='boss',finale=node.chapter===3,sealed=isSealElite(run,node);
  const extraSkills=[];
  if(id==='caocao'&&boss&&node.chapter===2)extraSkills.push('bz_boss');
  if(id==='caocao'&&boss&&finale)extraSkills.push('bz_finale_boss');
  const drawBonus=(strong?difficulty.draw:0)+(finale?1:0);
  if(drawBonus)extraSkills.push('bz_enemy_supply');
  return {hpBonus:(boss?2:strong?1:0)+difficulty.hp+(sealed?1:0)+(finale?(boss?3:2):0),
    opening:(strong?5:4)+(!difficulty.eliteOnlyOpening||strong?difficulty.opening:0)+(sealed?1:0)+(finale?1:0),drawBonus,extraSkills};
}
export function buildFinale(){
  const definitions=[
    {type:'rest',label:'决战前夕',encounter:null},
    {type:'shop',label:'最后整备',encounter:null},
    {type:'elite',label:'禁军锁关',encounter:{name:'禁军锁关',generals:['ganning','xiahoudun','zhenji'],hint:'甘宁拆牌、夏侯惇反击与甄姬补牌相互牵制。终章敌军摸牌阶段额外摸一张；可以选择先拆哪一环。'}},
    {type:'boss',label:'长安终军',encounter:{name:'长安终军',generals:['caocao','huatuo','zhangliao'],hint:'华佗续航、张辽突袭与曹操奸雄互相配合。曹操首次受伤至半血后摸两张，并获得英姿与咆哮；全队保留原技能。'}},
  ];
  return {name:FINALE_NAME,rows:definitions.map((n,row)=>[{...n,id:`3:${row}:1`,chapter:3,row,lane:1}])};
}
export const SUITS = ['spade','heart','club','diamond'];
export const CARDS = ['sha','shan','tao','jiu','wuzhong','guohe','shunshou','juedou','wuxie','nanman','wanjian','wugu','taoyuan','tiesuo','huogong','lebu','bingliang','zhuge','qinggang','bagua','renwang','baiyin','chitu'];
export const AUGMENTS = [
  {id:'baizhan',name:'百战成章',tier:1,tags:['attack','trick','equip'],text:'每个自己的回合首次使用齐基本、锦囊、装备三类牌后，摸两张牌，本回合出杀次数加一。'},
  {id:'qibu',name:'七步成诗',tier:1,tags:['trick','draw'],text:'本轮冒险累计使用七种不同牌名后，永久获得：每个自己的回合首次使用非基本牌结算后摸一张牌。'},
  {id:'xiansheng',name:'先声夺人',tier:1,tags:['draw'],text:'每场战斗起手额外摸两张牌。'},
  {id:'bingjing',name:'兵精器利',tier:1,tags:['equip','draw'],text:'每个自己的回合，首次使用装备牌结算后摸一张牌。'},
  {id:'tongpao',name:'同袍共命',tier:2,tags:['hurt','heal','team'],text:'每轮首次将受伤时，可将其中一点转移给队友。队友因此受伤后摸两张牌，此次伤害不能再次由同袍共命转移。'},
  {id:'beishui',name:'背水一战',tier:2,tags:['hurt','attack'],text:'体力不高于一半时，每回合首次造成的伤害加一；每场首次进入濒死时摸两张牌。'},
  {id:'yunchou',name:'运筹帷幄',tier:2,tags:['draw'],text:'摸牌阶段额外摸一张牌。'},
  {id:'ceying',name:'同袍策应',tier:2,tags:['hurt','draw','team'],text:'每轮首次有队友受到伤害后，你摸两张牌。'},
  {id:'chengsheng',name:'乘胜追击',tier:3,tags:['attack'],text:'每场首次击败敌人后，在当前结算完成时获得一个额外出牌阶段。'},
  {id:'diaobing',name:'调兵遣将',tier:3,tags:['team'],text:'开放第二名队友上场位，立即获得一次队友三选一招募。'},
  {id:'zaiqi',name:'再整旗鼓',tier:3,tags:['heal','hurt'],text:'每场首次进入濒死时回复一点体力，并令所有存活队友各摸一张牌。'},
  {id:'qice',name:'奇策连环',tier:3,tags:['trick','draw'],text:'每个自己的回合，首次使用实体普通锦囊结算后，若此牌仍在弃牌堆，将其收回手牌。转化牌不触发。'},
  {id:'lianying',name:'万众一心',tier:3,tags:['team','draw'],text:'主将与所有存活队友的摸牌阶段均额外摸一张牌。'},
];
export const RELICS = [
  {id:'xingjun',name:'行军囊',text:'每场胜利额外获得二十金币。'},
  {id:'junyi',name:'军医箱',text:'普通与精英战后，存活成员额外恢复一点体力。'},
  {id:'cangfeng',name:'藏锋匣',text:'主将每场首次失去装备后摸两张牌。'},
  {id:'bingshu',name:'旧兵书',text:'商店多出售一个技能。'},
];
export function random(seed) { let n=(Number(seed)>>>0)||0x9e3779b9; return ()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return(n>>>0)/4294967296;}; }
export function shuffled(items,seed) {const list=items.slice(),rng=random(seed);for(let i=list.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[list[i],list[j]]=[list[j],list[i]];}return list;}
export function starterDeck(general='sunquan') {
  const names=['sha','sha','sha','sha','sha','sha','sha','sha','shan','shan','shan','shan','shan','tao','tao','jiu','wuzhong','guohe','shunshou','juedou','wuxie','zhuge','bagua','chitu'];
  return names.map((name,i)=>({name,suit:general.includes('guanyu')&&i<8?['heart','diamond'][i%2]:SUITS[i%4],number:1+(i*5)%13}));
}
const FORMATIONS = [
  {name:'借伤蓄势',generals:['guojia','xiahoudun'],hint:'郭嘉受伤后可以向队伍分配牌。观察其资源流向，再决定集火目标。'},
  {name:'仁心相护',generals:['liubei','huatuo'],hint:'供牌与治疗相互配合，拆牌或集中爆发可以打断续航。'},
  {name:'夜观天象',generals:['simayi','zhenji'],hint:'改判与判定收益形成配合。各自的个人牌堆也会影响判定。'},
  {name:'烈弓破阵',generals:['ganning','re_huangzhong'],hint:'拆除防具后发动进攻，注意装备和手牌的保护。'},
  {name:'铁骑先登',generals:['machao','zhangfei'],hint:'压制响应与连续出杀，优先准备防御或迅速击杀。'},
];
export function encounter(chapter,row,lane,seed,type='battle') {
  if(type==='boss')return [
    {name:'虎牢试锋',generals:['lvbu','diaochan'],hint:'吕布的双响应压力与貂蝉的离间配合。先处理副将或储备足够响应。'},
    {name:'江东合围',generals:['sunquan','zhouyu','huanggai'],hint:'制衡、英姿与苦肉各有资源路线，寻找最脆弱的突破口。'},
    {name:'魏武中军',generals:['caocao','guojia','simayi'],hint:'奸雄回收伤害牌、遗计供牌与反馈改判配合；曹操首次降至半血将进入鏖战。'},
  ][chapter];
  const f=FORMATIONS[(seed+row+lane+chapter)%FORMATIONS.length];
  return {...f,generals:chapter===0&&row<3&&type!=='elite'?[f.generals[0]]:f.generals.slice(),elite:type==='elite'};
}
export function buildMap(seed) {
  const rng=random(seed);
  return CHAPTERS.map((name,chapter)=>({name,rows:Array.from({length:9},(_,row)=>{
    if(row===8)return[{id:`${chapter}:8:1`,chapter,row,lane:1,type:'boss',label:'章末首领',encounter:encounter(chapter,row,1,seed,'boss')}];
    return Array.from({length:3},(_,lane)=>{
      let type=row%2===0?'battle':row===7?'rest':row===1?(chapter===0?'recruit':['event','recruit','shop'][lane]):['elite','shop','event'][Math.floor(rng()*3)];
      // Every route offers recovery or shopping before the next mandatory battle.
      if(row===3)type=['rest','shop','elite'][lane];
      const labels={battle:'交锋',elite:'精英',shop:'行商',event:'奇遇',rest:'扎营',recruit:'访贤'};
      return{id:`${chapter}:${row}:${lane}`,chapter,row,lane,type,label:labels[type],sealElite:row===3&&lane===2,encounter:['battle','elite'].includes(type)?encounter(chapter,row,lane,seed,type):null,event:['teacher','supply','ordeal'][Math.floor(rng()*3)]};
    });
  })}));
}
