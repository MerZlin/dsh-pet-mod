import test from 'node:test';
import assert from 'node:assert/strict';
import {RepeatGuard} from '../extensions/baizhan/repeat-guard.mjs';
test('guard catches repeated no-progress chains but permits productive combos and resets between turns',()=>{
  const g=new RepeatGuard(8);
  for(let i=0;i<100;i++)assert.equal(g.observe(1,'draw',JSON.stringify({hand:i})),false);
  for(let i=0;i<7;i++)assert.equal(g.observe(1,'same','unchanged'),false);
  assert.equal(g.observe(1,'same','unchanged'),true);
  assert.equal(g.observe(2,'same','unchanged'),false);assert(g.trace.length<=12);
});
test('guard memory is bounded within a long turn',()=>{const g=new RepeatGuard();for(let i=0;i<1000;i++)g.observe(1,'skill','state'+i);assert.equal(g.counts.size,512);});
