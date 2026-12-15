/* GPL-3.0-only. Before/after state costs using the actual installed skill catalog. */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import * as current from '../extensions/baizhan/campaign.mjs';
import {enemyProfile} from '../extensions/baizhan/content.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const prior=await import(pathToFileURL(path.join(root,'artifacts/baizhan-finale/before/extensions/baizhan/campaign.mjs')));
const catalog=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const g=catalog.generals.find(g=>g.id==='guanyu');
const create=(api,seed=71)=>api.createRun({general:g.id,hp:g.hp,skills:g.skills,seed,difficulty:'hard'},catalog);
function measure(count,fn){const times=[];for(let i=0;i<count;i++){const t=performance.now();fn(i);times.push(performance.now()-t);}times.sort((a,b)=>a-b);return {samples:count,p50Ms:times[Math.floor(count*.5)],p95Ms:times[Math.floor(count*.95)]};}
const result={environment:{platform:process.platform,node:process.version,cpu:os.cpus()[0].model},catalog:{generals:catalog.generals.length,skills:catalog.skills.length}};
for(const [name,api]of [['before',prior],['after',current]]){
  const r=create(api);r.skills=catalog.skills.slice(0,30).map(s=>s.id).filter(id=>!r.originalSkills.includes(id));const text=api.serializeRun(r);
  result[name]={bytes:Buffer.byteLength(text),create:measure(500,i=>create(api,i+1)),save:measure(500,()=>api.serializeRun(r)),restore:measure(500,()=>api.restoreRun(text))};
}
function journey(seed){
  const r=create(current,seed);
  for(let guard=0;guard<250&&r.phase!=='won';guard++){
    if(r.phase==='augment')current.chooseAugment(r,0,catalog);
    else if(r.phase==='map'){const ns=current.availableNodes(r);current.enterNode(r,(ns.find(n=>r.row===3&&r.chapter<3?n.lane===2:n.lane===1)||ns[0]).id,catalog);}
    else if(r.phase==='preview'){current.beginBattle(r);current.settleBattle(r,{id:r.battleId,won:true,hp:3},catalog);}
    else if(r.phase==='reward'){if(r.chapter<3&&r.rewards[0].kind==='relic'&&!r.seals.includes('blue'))current.takeRelicSeal(r);else current.chooseReward(r,0);}
    else if(r.phase==='rest')current.rest(r,r.seals.includes('red')?'heal':'seal');
    else if(r.phase==='gate')current.enterFinale(r);
    else current.leaveNode(r);
  }
  if(r.ending!=='finale')throw Error('Incomplete state journey');return r;
}
const finale=journey(71),saved=current.serializeRun(finale),n=finale.map[3].rows[3][0];
result.finale={bytes:Buffer.byteLength(saved),restore:measure(500,()=>current.restoreRun(saved)),enemyProfile:measure(5000,()=>enemyProfile(finale,n,'caocao')),stateOnlyFourChapters:measure(20,i=>journey(i+1)),completed:finale.completed.length};
console.log(JSON.stringify(result,null,2));

