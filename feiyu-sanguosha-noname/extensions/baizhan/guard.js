/* GPL-3.0-only. A pause with explanation for suspected loops, never a global skill cap. */
import {game,ui,get} from 'noname';
import {RepeatGuard} from './repeat-guard.mjs';
export function installGuard(){
  const original=game.createTrigger,guard=new RepeatGuard();let seen=0,totalMs=0,snapshotErrors=0;
  const serialize=value=>{const visited=new WeakSet();const clean=(v,depth=0)=>{
    if(typeof v==='function'||depth>6)return undefined;if(typeof v==='bigint')return String(v);
    if(!v||typeof v!=='object')return v;
    if(v.nodeType)return v.cardid||v.playerid||v.name||'node';if(visited.has(v))return '[circular]';visited.add(v);
    if(Array.isArray(v))return v.map(x=>clean(x,depth+1));
    const out={};for(const key of Object.keys(v)){if(key==='counttrigger')continue;out[key]=clean(v[key],depth+1);}return out;
  };return JSON.stringify(clean(value));};
  game.createTrigger=function(name,skill,player,event,indexedData){
    const next=original.call(this,name,skill,player,event,indexedData);if(!next||skill.startsWith('bz_'))return next;
    seen++;const start=performance.now();let state;
    try{state=serialize(game.players.map(p=>({id:p.playerid,hp:p.hp,max:p.maxHp,armor:p.hujia,linked:p.isLinked(),turned:p.isTurnedOver(),cards:p.getCards('hejxs').map(c=>c.cardid),storage:p.storage,marks:p.countMark?.(skill)||0})));}
    catch{snapshotErrors++;return next;}
    const repeated=guard.observe(game.phaseNumber,`${player.playerid}:${skill}:${name}`,state);totalMs+=performance.now()-start;
    if(repeated){
      const trace=guard.trace.slice();next.insert(async function(){
        game.baizhanLoopReport={skill,player:player.name,trace,phase:game.phaseNumber};
        const dialog=ui.create.dialog('检测到长时间重复结算');dialog.addText(`技能“${get.translation(skill)}”在相同场面下反复触发。可以返回战前保留构筑，或继续观察。`);dialog.addText(trace.map(x=>x.split(':')[1]).map(get.translation).join(' → '));
        await new Promise(resolve=>{const back=ui.create.control('返回战前',()=>game.reload()),resume=ui.create.control('继续观察',()=>{back.close();resume.close();dialog.close();guard.reset();resolve();});back.dataset.baizhanGuard='back';resume.dataset.baizhanGuard='resume';});
      },{});
    }
    return next;
  };
  game.baizhanGuard={guard,get metrics(){return {observed:seen,totalMs,snapshotErrors,states:guard.counts.size};},dispose(){game.createTrigger=original;}};
}
