/* GPL-3.0-only. Read-only projection onto the original city layouts. */
import { mapStages } from './endgame.mjs';
export function cityModels(config, run, region) {
  const map=config.FuQinYiZhouMapConf.find(m=>m.ConfID===region);
  return (map?.Citys||[]).map(id=>{
    const city=config.FuQinYiZhouCityConf.find(c=>c.ConfID===id);
    const stages=mapStages(config,run).filter(s=>s.CityID===city.CityID&&s.RegionID===region);
    if(run.challenge&&!stages.length)return null;
    const available=stages.find(s=>run.unlocked.includes(s.StageID)&&!run.completed.includes(s.StageID));
    const finished=stages.filter(s=>run.completed.includes(s.StageID)).at(-1);
    return {...city,stage:available||finished||stages[0],state:available?'available':finished||!stages.length?'complete':'locked'};
  }).filter(Boolean);
}
export function journeyDate(month) {
  const names=['正','二','三','四','五','六','七','八','九','十','十一','十二'];
  return `第${1+Math.floor(month/12)}年 ${names[month%12]}月`;
}
