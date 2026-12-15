/* GPL-3.0-only. Fixed encounters: never inspect the player's build. */
export const MODE = 'feiyu_longnight';
export const REGIONS = [
  {id:0,name:'黄巾荒祠',map:'fqyzMap1',story:'荒祠灯火不灭，守军却已三日未归。查清祭坛与粮道，破除惊惧之咒。',hint:'施咒者每轮首次造成伤害，令目标增加六点压力。',boss:['re_zhangjiao','zhangbao','zhoucang'],teams:[['zhangbao','ganning'],['re_zhangjiao','xiahoudun']]},
  {id:1,name:'疫乱古城',map:'fqyzMap2',story:'疫城的药仓落入乱军之手。先寻水源，再夺药材，逼出城中祸首。',hint:'施疫者首次伤及每名远征成员时留下疫症；医者延长战斗。',boss:['jiaxu','huatuo','caoren'],teams:[['jiaxu','huatuo'],['xunyu','re_xuhuang','zhoutai']]},
  {id:2,name:'赤壁沉营',map:'fqyzMap3',story:'沉营中仍有战鼓，铁索随潮而动。取回水图，清除火船，渡江迎战。',hint:'火军每轮首次伤害带有火焰性质；铁索与反击可能牵连同袍。',boss:['zhouyu','pangtong','huanggai','re_xiahouyuan'],teams:[['pangtong','huanggai','xiahoudun'],['zhouyu','ganning','zhoutai']]},
  {id:3,name:'洛阳阴阙',map:'fqyzMap4',story:'三处异变的线索汇于阴阙。带上足够的粮药，结束这场长夜。',hint:'董卓首次降至半血后获得英姿、咆哮并摸两张牌；李儒、贾诩与护卫仍保留原技能。',boss:['dongzhuo','xin_liru','jiaxu','caoren'],teams:[['zhangliao','re_xuhuang','caoren'],['xin_liru','jiaxu','zhoutai']]},
];
export const TRINKETS = [
  {id:'anshen',name:'安神佩',price:75,text:'每场第一次进入濒死时，压力减少十。'},
  {id:'hujun',name:'护军符',price:80,text:'每场首次用桃救起同袍后，双方压力各减少五。'},
  {id:'bingshu',name:'旧兵书',price:90,text:'每场首次使用无懈可击结算后，摸一张牌。'},
  {id:'yaonang',name:'随军药囊',price:75,text:'每场首次回复体力后，自身压力减少四。'},
  {id:'huozhe',name:'守夜火折',price:70,text:'低火光进入房间时，免除自身的三点黑暗压力。'},
  {id:'junci',name:'勇卒军刺',price:85,text:'每场首次击败敌人后，摸一张牌并减少五点压力。'},
];
export const TRAITS = [
  {id:'veteran',positive:true,name:'久经战阵',text:'同袍濒死带来的压力减半。'},
  {id:'steady',positive:true,name:'沉着',text:'每场首次因失去体力产生的压力减少四。'},
  {id:'kind',positive:true,name:'仁心',text:'每场首次救起同袍后，自身额外减少五点压力。'},
  {id:'firefear',positive:false,name:'惧火',text:'每次实际受到火焰伤害后，额外增加四点压力。'},
  {id:'nightfear',positive:false,name:'畏夜',text:'低火光进入房间时，额外增加三点压力。'},
  {id:'uneasy',positive:false,name:'惊梦',text:'每次宿营的全队减压对自己少生效四点。'},
];
export const INJURIES = {
  plague:{name:'疫症',text:'每个自己的回合结束时增加二点压力。'},
  exhausted:{name:'衰竭',text:'本次远征每场起手少一张牌。'},
};
export const WILL = {
  brave:{name:'坚毅',text:'自己的回合开始时减少四点压力。'},
  paranoid:{name:'疑惧',text:'每个自己的回合周期内，首次接受队友赠牌后增加三点压力。'},
  rash:{name:'躁进',text:'自己的回合结束时，若本回合未对敌造成伤害，增加四点压力。'},
};
export const SUPPLIES = {food:{name:'军粮',price:2,max:20},torch:{name:'火把',price:8,max:5},medicine:{name:'药材',price:10,max:5}};
export function recommendedSupplies(mission){return mission.kind==='patrol'?{food:0,torch:0,medicine:0}:{food:mission.length===10?16:11,torch:mission.length===10?1:0,medicine:mission.region===1?2:0};}
export const STARTERS = ['guanyu','zhangfei','guojia','huatuo','liubei','zhaoyun'];
export const missions = [
  {id:'patrol',region:0,kind:'patrol',name:'城郊运粮',length:1,reward:15,wood:1,hint:'城卫护送的一间安全物资房。无需远征队和补给，可推进休养一周；不推进战区军情。'},
  ...REGIONS.flatMap(r=>r.id===3?[{id:'3:boss',region:3,kind:'boss',name:'阴阙决战',length:10,reward:220,wood:12,hint:r.hint}]:[
    {id:`${r.id}:scout`,region:r.id,kind:'scout',name:['荒祠探路','疫城寻源','沉营水图'][r.id],length:7,reward:90+r.id*30,wood:6,hint:r.hint},
    {id:`${r.id}:salvage`,region:r.id,kind:'salvage',name:['夺回军粮','夺取药仓','焚毁火船'][r.id],length:7,reward:100+r.id*30,wood:7,hint:r.hint},
    {id:`${r.id}:boss`,region:r.id,kind:'boss',name:['荒祠破咒','疫城拔寨','沉营决战'][r.id],length:10,reward:160+r.id*30,wood:10,hint:r.hint},
  ]),
];
export function hash(value) {let h=2166136261;for(const ch of String(value)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
export function encounter(region,kind,variant=0) {
  const r=REGIONS[region],boss=kind==='boss';
  return {name:boss?r.name+' · 首领':'遭遇守军',hint:r.hint,generals:(boss?r.boss:r.teams[variant%r.teams.length]).slice(),
    hpBonus:(region>=2?1:0)+(boss?1:0),opening:region===0?3:region===3?5:4,
    extraSkills:region===0?['ln_dread']:region===1?['ln_plague']:region===2?['ln_fire']:[],bossPhase:region===3&&boss};
}
export function buildRoute(seed,mission) {
  if(mission.kind==='patrol')return [[{id:'0:0',type:'supply',name:'城卫粮车',gold:0}]];
  const long=mission.length===10,types=long?['battle','event','battle','camp','battle','supply','battle','camp','supply','battle']:['battle','event','battle','camp','battle','supply','battle'];
  return types.map((type,row)=>(row===mission.length-1&&mission.kind==='boss'?[0]:[0,1]).map(lane=>{
    const actual=row===mission.length-1?'battle':row===1&&lane===1?'supply':row===5&&lane===1?'event':type;
    const n={id:`${row}:${lane}`,type:actual,name:{battle:'守军',event:'荒途机缘',supply:'遗落物资',camp:'宿营'}[actual],gold:actual==='battle'?25+mission.region*8:20};
    if(actual==='battle'){n.encounter=encounter(mission.region,row===mission.length-1&&mission.kind==='boss'?'boss':'battle',hash(`${seed}:${row}:${lane}`));n.name=n.encounter.name;}
    return n;
  }));
}
