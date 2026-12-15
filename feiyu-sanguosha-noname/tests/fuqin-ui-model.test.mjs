import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { cityModels, journeyDate } from '../extensions/fuqin-yizhou/ui-model.mjs';
const config=JSON.parse(await fs.readFile(new URL('../extensions/fuqin-yizhou/data/official-fuqin.json',import.meta.url),'utf8'));
test('the first map retains seven authored city positions and only Jiangling is available',()=>{
 const cities=cityModels(config,{unlocked:[1],completed:[],currentStage:null},1);
 assert.equal(cities.length,7);assert.deepEqual(cities.find(c=>c.CityID===11).Pos,[1109,256]);
 assert.deepEqual(cities.filter(c=>c.state==='available').map(c=>c.stage.StageID),[1]);
});
test('a revisited city opens the newly unlocked stage rather than a completed battle',()=>{
 const city=cityModels(config,{unlocked:[1,2,3],completed:[1,2],currentStage:2},1).find(c=>c.CityID===11);
 assert.equal(city.state,'available');assert.equal(city.stage.StageID,3);
});
test('the historical Gongan choice remains available and does not unlock its later battle',()=>{
 const city=cityModels(config,{unlocked:[2,10001],completed:[1],currentStage:1},1).find(c=>c.CityID===14);
 assert.equal(city.stage.StageID,10001);assert.equal(city.state,'available');
});
test('calendar rolls over years without changing the persisted month count',()=>{
 assert.equal(journeyDate(0),'第1年 正月');assert.equal(journeyDate(12),'第2年 正月');
});
