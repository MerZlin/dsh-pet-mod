/* GPL-3.0-only. Can also be installed as a separate noname extension. */
import { register } from './mode.js';
export const type = 'extension';
export default { name: '抚琴益州', editable: false, precontent: register,
  package: { author: '肥鱼版开发', version: '0.3.0', intro: '抚琴益州离线征程、武库、事件及五档关卡。' } };
