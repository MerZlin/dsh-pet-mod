/* GPL-3.0-only. Compatibility catalog from installed native skill definitions. */
const forbidden=/\bgame\.(?:over|reload|switchMode|changeMode|addPlayer|removePlayer|replacePlayer|swapPlayer|swapControl|phaseLoop|createServer)\s*\(|\b(?:showCharacter|hideCharacter)\s*\(|\bui\.chess\b|\bgetTopCards\s*=/;
function definition(id,skills){
  if(skills[id])return skills[id];
  for(let cut=id.lastIndexOf('_');cut>0;cut=id.lastIndexOf('_',cut-1)){const root=skills[id.slice(0,cut)],suffix=id.slice(cut+1);if(root?.subSkill?.[suffix])return root.subSkill[suffix];}
  return null;
}
function sourceOf(value,seen=new Set()){
  if(typeof value==='function')return String(value);
  if(!value||typeof value!=='object'||seen.has(value))return '';
  seen.add(value);return Object.values(value).map(x=>sourceOf(x,seen)).join('\n');
}
export function auditSkill(id,skills,seen=new Set(),original=false,mode='feiyu_baizhan'){
  if(seen.has(id))return null;seen.add(id);const s=definition(id,skills);if(!s)return '缺少技能定义：'+id;
  if(!original&&(s.zhuSkill||s.hiddenSkill||s.charlotte||s.unique&&!s.gainable))return '保留在原武将上，不进入借用池';
  if(s.mode&&!s.mode.includes(mode)||s.forbid?.includes(mode))return '模式限定';
  if(forbidden.test(sourceOf(s)))return '依赖身份、换将、专属牌堆或其他模式流程';
  if(s.inherit){const reason=auditSkill(s.inherit,skills,seen,original,mode);if(reason)return reason;}
  for(const group of [s.group].flat().filter(Boolean)){
    const child=definition(group,skills);if(!child)return '缺少关联技能：'+group;
    if(forbidden.test(sourceOf(child)))return '关联技能依赖其他模式';
    // Preserve the existing Baizhan catalog; new modes audit nested mode restrictions too.
    if(mode!=='feiyu_baizhan'){const reason=auditSkill(group,skills,seen,true,mode);if(reason)return reason;}
  }
  return null;
}
export function skillTags(text){
  const result=[];for(const [tag,rx] of Object.entries({attack:/杀|伤害|攻击/,draw:/摸.{0,5}牌|获得.{0,8}牌|手牌/,heal:/回复|恢复|桃|濒死/,defense:/闪|防止|无效|防御|不能成为/,hurt:/受到伤害|受伤|失去体力/,trick:/锦囊/,equip:/装备/,judge:/判定|点数|拼点/,team:/其他角色|交给|分配/}))if(rx.test(text))result.push(tag);
  return result;
}
export function buildCatalog(lib,mode='feiyu_baizhan'){
  const all=new Map(),excluded=[],generals=[],skillNames={};
  // Character packs arrive asynchronously; seeded rewards must not depend on load order.
  for(const [id,c] of Object.entries(lib.character).sort(([a],[b])=>a<b?-1:a>b?1:0)){
    const roots=c.skills||[],baseHp=Number(c.maxHp||c.hp);if(!roots.length||!Number.isFinite(baseHp)||baseHp<1||c.isUnseen||c.isBoss||c.isHiddenBoss)continue;
    let compatible=true;
    for(const skill of roots){
      skillNames[skill]=String(lib.translate[skill]||skill);
      const reason=auditSkill(skill,lib.skill,new Set(),true,mode),text=String(lib.translate[skill+'_info']||'');
      if(reason||!text){compatible=false;excluded.push({id:skill,general:id,reason:reason||'缺少技能说明'});continue;}
      const rewardReason=auditSkill(skill,lib.skill,new Set(),false,mode);if(rewardReason){excluded.push({id:skill,general:id,reason:rewardReason,scope:'reward'});continue;}
      if(!all.has(skill))all.set(skill,{id:skill,name:String(lib.translate[skill]||skill),text,tags:skillTags(text),tier:lib.skill[skill].limited||lib.skill[skill].juexingji?3:lib.skill[skill].locked||lib.skill[skill].forced?2:1,source:id,adapted:/牌堆|观星|判定/.test(text)});
    }
    if(compatible)generals.push({id,name:String(lib.translate[id]||id),hp:Math.floor(baseHp),skills:roots.slice()});
  }
  return {skills:[...all.values()],generals,excluded,skillNames};
}
