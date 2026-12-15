/* GPL-3.0-only. Complete a real three-chapter run through native UI and AI combat. */
exports.run=async({win,evalJS,action,capture,until,save,reload,assert,record})=>{
  const battles=[];
  for(let guard=0;guard<220;guard++){
    const r=await save();
    if(['won','lost'].includes(r.phase)){await capture('full-'+r.phase);return {passed:r.phase==='won',phase:r.phase,battles,final:r};}
    if(r.phase==='map'){
      const choices=r.map[r.chapter].rows[r.row].filter(n=>r.row===0||r.row===8||r.lane===null||Math.abs(n.lane-r.lane)<=1);
      const preference=['rest','battle','boss','shop','event','recruit','elite'];choices.sort((a,b)=>preference.indexOf(a.type)-preference.indexOf(b.type));
      await action('node-'+choices[0].id);await action('travel');
    }else if(r.phase==='preview'){
      const id=r.node.id;await action('challenge');
      await until(()=>evalJS("const {game,ui}=await import('/noname.js');return game.baizhanDecks&&(game.me?.countCards('h')>0||Array.from(ui.dialog?.querySelectorAll('.button')||[]).some(n=>Array.isArray(n.link)&&n.link.includes('group_wu')));"));
      const group=await evalJS("const {ui}=await import('/noname.js');const b=Array.from(ui.dialog?.querySelectorAll('.button')||[]).find(n=>Array.isArray(n.link)&&n.link.includes('group_wu'));if(b){b.dataset.action='verify-group';return true;}return false;");
      if(group){await action('verify-group');await until(()=>evalJS("const b=Array.from(document.querySelectorAll('.control')).find(n=>n.textContent.trim()==='确定'&&n.getClientRects().length);if(b){b.dataset.action='verify-confirm';return true;}return false;"));await action('verify-confirm');}
      await until(()=>evalJS("const {game}=await import('/noname.js');return game.me?.countCards('h')>0;"));
      if(r.node.type==='boss')await capture(`chapter-${r.chapter+1}-boss-start`);
      await evalJS("const {_status,ui}=await import('/noname.js');if(!_status.auto)ui.click.auto();");
      const end=await until(()=>evalJS("const {game,_status}=await import('/noname.js');return _status.over?{node:game.baizhanRun.node?.id,phase:game.phaseNumber,outcome:game.baizhanRun.phase,dead:game.dead.length,players:[...game.players,...game.dead].map(p=>({name:p.name,side:p.side,hp:p.hp,skills:p.getSkills()})),guard:game.baizhanGuard.metrics}:null;"),240000);
      assert(end.phase>0&&end.dead>0,'Native combat must reach an actual death');battles.push(end);record('campaign-battle',{id,turns:end.phase,outcome:end.outcome});
      if(r.node.type==='boss')await capture(`chapter-${r.chapter+1}-boss-end`);await reload();
    }else if(r.phase==='reward')await action('pick-0');
    else if(r.phase==='augment'){
      if(r.pending.tier===3&&!r.augments.includes('diaobing')&&!r.pending.options.includes('diaobing')&&r.pending.rerolls){await action('reroll');continue;}
      const idx=r.pending.options.indexOf('diaobing');await action('pick-'+(idx>=0?idx:0));
    }else if(r.phase==='recruit')await action('pick-0');
    else if(r.phase==='rest')await action('heal');
    else if(r.phase==='event')await action(r.node.event==='supply'?'aid':'leave');
    else if(r.phase==='shop')await action('leave');
    else throw new Error('Unexpected campaign state '+r.phase);
    // Wait for an observable transaction, not a guessed duration.
    await until(async()=>JSON.stringify(await save())!==JSON.stringify(r));
  }
  throw new Error('Full campaign exceeded transaction budget');
};
