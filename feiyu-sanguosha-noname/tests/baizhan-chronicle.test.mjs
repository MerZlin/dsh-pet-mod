import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyChronicle,recordChronicle,restoreChronicle} from '../extensions/baizhan/chronicle.mjs';
test('chapter unlocks survive a later defeat, and revisiting an ending does not duplicate records',()=>{
  const run={runId:'one',completed:['0:8:1'],phase:'map',general:'guanyu',skills:[],chapter:1};let c=recordChronicle(emptyChronicle(),run);assert.deepEqual(c.unlocked,[0]);assert.equal(c.records.length,0);
  run.phase='lost';c=recordChronicle(c,run);assert.equal(c.records.length,1);assert.deepEqual(recordChronicle(c,run),c);assert.deepEqual(restoreChronicle(JSON.stringify(c)),c);
  assert(!('maxHp'in c)&&!('damage'in c));
});
