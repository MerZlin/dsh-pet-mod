import test from 'node:test';
import assert from 'node:assert/strict';
import { groupGenerals, searchGeneralGroups } from '../extensions/fuqin-yizhou/general-picker.mjs';

const ids = ['fish_god', 'caocao', 'fish_qun', 'doro_qun', 'doro_god'];
const replacements = { fish: ['fish_qun', 'fish_god'], doro: ['doro_qun', 'doro_god'], missing: ['absent'] };
const names = { fish: '蓝色大肥鱼', fish_qun: '群·蓝色大肥鱼', fish_god: '神·蓝色大肥鱼', caocao: '曹操', doro_qun: '群·Doro', doro_god: '神·Doro' };
test('one card per family preserves upstream variant IDs and singleton order', () => {
  assert.deepEqual(groupGenerals(ids, replacements), [
    { key:'fish', variants:['fish_qun','fish_god'] }, { key:'caocao',variants:['caocao'] }, { key:'doro',variants:['doro_qun','doro_god'] },
  ]);
});
test('a disabled or removed variant is not offered by a remaining family', () => {
  assert.deepEqual(groupGenerals(['fish_god'], replacements), [{key:'fish',variants:['fish_god']}]);
});
test('search matches any form and exact version searches show that version', () => {
  const groups=groupGenerals(ids,replacements);
  assert.deepEqual(searchGeneralGroups(groups,'神·蓝色',names,{fish:'fish_qun'}).map(x=>x.id),['fish_god']);
  assert.deepEqual(searchGeneralGroups(groups,'fish_god',names,{fish:'fish_qun'}).map(x=>x.id),['fish_god']);
});
test('a family search keeps the selected form and name searches ignore case', () => {
  assert.equal(searchGeneralGroups(groupGenerals(ids,replacements),'蓝色',names,{fish:'fish_god'})[0].id,'fish_god');
  assert.equal(searchGeneralGroups(groupGenerals(ids,replacements),'dOrO',names,{}).length,1);
});
test('the original god fish name also names its family and must not undo a switch', () => {
  const sameName = { ...names, fish_god: '蓝色大肥鱼' };
  assert.equal(searchGeneralGroups(groupGenerals(ids,replacements),'蓝色大肥鱼',sameName,{fish:'fish_qun'})[0].id,'fish_qun');
});
