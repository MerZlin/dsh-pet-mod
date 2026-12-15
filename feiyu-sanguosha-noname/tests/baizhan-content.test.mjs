import test from 'node:test';
import assert from 'node:assert/strict';
import standard from '../_upstream/engine/apps/core/character/standard/character.js';
import shenhua from '../_upstream/engine/apps/core/character/shenhua/character.js';
import {buildMap,buildFinale} from '../extensions/baizhan/content.mjs';
test('every configured encounter refers to real characters in the pinned engine',()=>{
  const installed={...standard,...shenhua};
  for(let seed=1;seed<=20;seed++)for(const chapter of buildMap(seed))for(const node of chapter.rows.flat())for(const id of node.encounter?.generals||[])assert(installed[id],`Unknown enemy ${id} at ${node.id}`);
  for(const node of buildFinale().rows.flat())for(const id of node.encounter?.generals||[])assert(installed[id],`Unknown finale enemy ${id}`);
});
