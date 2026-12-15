/* GPL-3.0-only. Real catalog input, no mocked engine throughput claims. */
import fs from 'node:fs';
import os from 'node:os';
import {performance} from 'node:perf_hooks';
import * as c from '../extensions/baizhan/campaign.mjs';
const catalog=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const general=catalog.generals.find(g=>g.id==='guanyu');
const create=seed=>c.createRun({general:general.id,hp:general.hp,skills:general.skills,seed},catalog);
function measure(samples,fn){const ms=[];for(let i=0;i<samples;i++){const start=performance.now();fn(i);ms.push(performance.now()-start);}ms.sort((a,b)=>a-b);return {samples,p50Ms:ms[Math.floor(samples*.5)],p95Ms:ms[Math.floor(samples*.95)],totalMs:ms.reduce((a,b)=>a+b,0)};}
const r=create(123);r.skills=catalog.skills.slice(0,30).map(s=>s.id);const text=c.serializeRun(r);
const result={environment:{node:process.version,platform:process.platform,cpu:os.cpus()[0].model},catalog:{skills:catalog.skills.length,generals:catalog.generals.length},saveBytes:Buffer.byteLength(text),
  create:measure(1000,i=>create(i+1)),restore:measure(1000,()=>c.restoreRun(text)),save:measure(1000,()=>c.serializeRun(r)),
  reward:measure(300,i=>{const run=create(i+1);c.chooseAugment(run,0,catalog);c.enterNode(run,c.availableNodes(run)[0].id,catalog);c.beginBattle(run);c.settleBattle(run,{id:run.battleId,won:true,hp:3},catalog);}),
  fullCampaign:measure(50,i=>{
    const run=create(i+1);
    for(let guard=0;guard<180&&run.phase!=='won';guard++){
      if(run.phase==='augment')c.chooseAugment(run,0,catalog);
      else if(run.phase==='map'){const ns=c.availableNodes(run);c.enterNode(run,(ns.find(n=>n.type==='battle')||ns[0]).id,catalog);}
      else if(run.phase==='preview'){c.beginBattle(run);c.settleBattle(run,{id:run.battleId,won:true,hp:3},catalog);}
      else if(run.phase==='reward')c.chooseReward(run,0);
      else if(run.phase==='rest')c.rest(run,'heal');
      else c.leaveNode(run);
    }
    if(run.phase!=='won')throw new Error('Campaign failed to finish');
  }),
};
console.log(JSON.stringify(result,null,2));
