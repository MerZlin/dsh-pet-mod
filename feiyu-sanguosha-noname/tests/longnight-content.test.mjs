import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {REGIONS,missions,buildRoute} from '../extensions/longnight/content.mjs';
test('all longnight enemies exist in the pinned installed character packages',async()=>{
  const base=new URL('../_upstream/engine/apps/core/character/',import.meta.url),ids=new Set();
  for(const row of await fs.readdir(base,{withFileTypes:true})){if(!row.isDirectory())continue;try{const text=await fs.readFile(new URL(row.name+'/character.js',base),'utf8');for(const m of text.matchAll(/^\s*([a-z][a-z0-9_]*):\s*\{/gm))ids.add(m[1]);}catch(error){if(error.code!=='ENOENT')throw error;}}
  for(const region of REGIONS)for(const id of [...region.boss,...region.teams.flat()])assert(ids.has(id),'Missing enemy: '+id);
});
test('routes always contain advertised camps, expose enemies, and supply complete objectives',()=>{
  for(const m of missions){const route=buildRoute(42,m);assert.equal(route.length,m.length);if(m.kind==='patrol')continue;assert.equal(route.filter(row=>row[0].type==='camp').length,m.length===7?1:2);for(const node of route.flat())if(node.type==='battle')assert(node.encounter.generals.length&&node.encounter.hint);assert.equal(route.at(-1)[0].type,'battle');}
});
test('UI background and every CSS texture reuse existing original images',async()=>{
  const css=await fs.readFile(new URL('../extensions/longnight/style.css',import.meta.url),'utf8');for(const m of css.matchAll(/original\/([^']+\.png)/g))await fs.access(new URL('../extensions/fuqin-yizhou/ui/original/'+m[1],import.meta.url));
  for(let i=1;i<=4;i++)await fs.access(new URL(`../extensions/fuqin-yizhou/ui/original/fuqinyizhouMap${i}.png`,import.meta.url));
});
test('plague city hallway encounters differ from the region boss lineup',()=>{
  assert.deepEqual(REGIONS[1].teams[0],['jiaxu','huatuo']);
  assert.deepEqual(REGIONS[1].boss,['jiaxu','huatuo','caoren']);
});
test('boss missions converge to a single centered final boss node',()=>{
  for(const m of missions.filter(x=>x.kind==='boss')){
    const route=buildRoute(42,m);
    assert.equal(route.at(-1).length,1);
    assert.equal(route.at(-1)[0].id,'9:0');
    assert.equal(route.at(-1)[0].type,'battle');
  }
});
