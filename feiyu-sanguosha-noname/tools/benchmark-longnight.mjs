import fs from 'node:fs/promises';
import os from 'node:os';
import {performance} from 'node:perf_hooks';
import * as c from '../extensions/longnight/campaign.mjs';
const root=new URL('../',import.meta.url);
const catalog=JSON.parse(await fs.readFile(new URL('artifacts/longnight/longnight-scenarios-03/catalog.json',root),'utf8'));
const samples=1000,measure=fn=>{for(let i=0;i<100;i++)fn();const values=[];for(let i=0;i<samples;i++){const t=performance.now();fn();values.push(performance.now()-t);}values.sort((a,b)=>a-b);return {samples,p50Ms:values[Math.floor(samples*.5)],p95Ms:values[Math.floor(samples*.95)],meanMs:values.reduce((a,b)=>a+b,0)/samples};};
const state=c.createCampaign({seed:73},catalog);c.depart(state,'0:scout',state.roster.slice(0,4).map(h=>h.uid),{food:12,torch:2,medicine:2});c.enterRoom(state,0);c.beginBattle(state);const raw=c.serializeCampaign(state);
const result={environment:{node:process.version,os:os.type()+' '+os.release(),arch:os.arch(),cpu:os.cpus()[0]?.model},catalog:{generals:catalog.generals.length,skills:catalog.skills.length},bytes:{town:Buffer.byteLength(c.serializeCampaign(c.createCampaign({seed:73},catalog))),battle:Buffer.byteLength(raw)},
  create:measure(()=>c.createCampaign({seed:73},catalog)),serialize:measure(()=>c.serializeCampaign(state)),restoreCheckpoint:measure(()=>c.restoreCampaign(raw)),stressEvent:measure(()=>c.changeStress(state,state.roster[0].uid,1,'benchmark'))};
global.gc?.();const before=process.memoryUsage().heapUsed;let retained=Array.from({length:100},(_,seed)=>c.createCampaign({seed},catalog));global.gc?.();const retainedHeap=process.memoryUsage().heapUsed;retained=null;global.gc?.();result.heap={liveCampaignSamples:100,beforeBytes:before,retainedBytes:retainedHeap,afterReleaseBytes:process.memoryUsage().heapUsed,retainedGrowthBytes:retainedHeap-before};
await fs.writeFile(new URL('artifacts/longnight/benchmark.json',root),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
