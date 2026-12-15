/* GPL-3.0-only. Natural AI battles from a fresh town; no injected XP, gold, damage or wins. */
const fs=require('node:fs/promises');const path=require('node:path');
exports.run=async function({win,evalJS,action,click,save,reload,capture,until,record,assert,output,continuation=null}){
  const battles=continuation?.battles?.slice()||[],expeditions=continuation?.expeditions?.slice()||[],started=Date.now();let missionCount=continuation?.missionCount||0;
  const openHero=async uid=>{if(!await evalJS(`return !!document.querySelector('[data-action="hero-${uid}"]');`))await action('all-roster');await action('hero-'+uid);};
  const townAction=async(uid,which)=>{await openHero(uid);await action(which+'-'+uid);await action('close');};
  const search=async(label,value)=>{await click(`[aria-label="${label}"]`);win.webContents.insertText(value);};
  const preferred=['shen_zhugeliang','feiyu_blue_fish','guanyu','huatuo','zhangfei','liubei','zhaoyun','guojia'];
  const order=id=>preferred.includes(id)?preferred.indexOf(id):99;
  while(!(await save()).won&&missionCount<200){let s=await save();
    if(s.phase==='report'){expeditions.push(s.report);record('natural-expedition',s.report);await action('report-continue');s=await save();}
    if(s.phase==='town'){
      // Claim only earned offers, then budget actual training, medicine and provisions.
      if(s.pendingTraits.length){
        await action('traits');
        while((s=await save()).pendingTraits.length){const offer=s.pendingTraits[0],h=s.roster.find(h=>h.uid===offer.uid);
          const ranks=h.general==='huatuo'?['veteran','kind','steady']:['veteran','steady','kind'];
          if(!offer.positive||h.positive.includes(offer.id))await action('skip-trait-0');
          else if(h.positive.length<2)await action('trait-0');
          else{const worst=h.positive.reduce((a,id,i)=>ranks.indexOf(id)>ranks.indexOf(h.positive[a])?i:a,0);if(ranks.indexOf(offer.id)<ranks.indexOf(h.positive[worst]))await action('trait-0-'+worst);else await action('skip-trait-0');}
        }
        await action('close');record('natural-earned-traits-claimed');
      }
      for(const id of ['shen_zhugeliang','feiyu_blue_fish']){
        s=await save();if(s.progress[2].boss&&!s.roster.some(h=>h.general===id)&&s.roster.length<8&&(s.gold>=60||s.roster.filter(h=>!h.restWeeks&&h.hp>0).length<4)){
          await action('recruit');await search('搜索武将',id);await action('pick-'+id);record('natural-recruit',{general:id});
        }
      }
      s=await save();let available=s.roster.filter(h=>!h.restWeeks).sort((a,b)=>order(a.general)-order(b.general)).slice(0,4);
      let desiredMission='0:scout';for(let region=0;region<4;region++){const progress=s.progress[region];if(progress.boss)continue;desiredMission=region===3?'3:boss':!progress.contracts.includes('scout')?`${region}:scout`:!progress.contracts.includes('salvage')?`${region}:salvage`:`${region}:boss`;break;}
      const training=desiredMission==='3:boss'&&available.some(h=>h.xp<120);
      const planFor=h=>h.general==='guanyu'||h.general==='feiyu_blue_fish'?['paoxiao','yingzi']:h.general==='zhangfei'?['wusheng','yingzi']:h.general==='shen_zhugeliang'?['yingzi','rende']:['yingzi','jizhi'];
      const desiredGear=h=>h.general==='huatuo'?['hujun','yaonang']:h.general==='shen_zhugeliang'?['anshen','bingshu']:['anshen','junci'];
      const prices={anshen:75,hujun:80,bingshu:90,yaonang:75,huozhe:70,junci:85};
      const needed={};for(const h of available)for(const id of desiredGear(h))needed[id]=(needed[id]||0)+1;
      const owned=[...s.inventory,...s.roster.flatMap(h=>h.trinkets.filter(Boolean))];
      const gearCost=Object.entries(needed).reduce((sum,[id,n])=>sum+Math.max(0,n-owned.filter(x=>x===id).length)*prices[id],0);
      const medical=limit=>available.reduce((sum,h)=>sum+((h.hp<h.maxHp||h.injuries.length)?10*Math.max(1,h.maxHp-h.hp):0)+Math.ceil(Math.max(0,h.stress-limit)/60)*25,0);
      const teaching=available.reduce((sum,h)=>sum+planFor(h).slice(0,h.xp>=120?2:h.xp>=25?1:0).filter(id=>![...h.originalSkills,...h.skills].includes(id)).length*60,0);
      let mission=training?'0:scout':desiredMission,calmTo=20;
      if(mission==='3:boss'&&s.gold<medical(20)+teaching+gearCost+68){mission='0:scout';calmTo=40;}
      const recovering=s.progress[2].boss&&preferred.slice(0,4).some(id=>s.roster.some(h=>h.general===id&&h.restWeeks>0));
      if(available.length<4||recovering||s.gold<medical(calmTo)+68)mission='patrol';
      if(mission!=='patrol'){
        for(const h of available){if(h.hp<h.maxHp||h.injuries.length)await townAction(h.uid,'heal');while((await save()).roster.find(x=>x.uid===h.uid).stress>calmTo)await townAction(h.uid,'calm');}
        for(const h of available){
          s=await save();const current=s.roster.find(x=>x.uid===h.uid),count=current.xp>=120?2:current.xp>=25?1:0,plan=planFor(current);
          for(let slot=0;slot<count;slot++){s=await save();const actual=s.roster.find(x=>x.uid===h.uid),id=plan[slot];if(actual.skills[slot]!==id&&!actual.originalSkills.includes(id)&&!actual.skills.includes(id)&&s.gold>=128){await openHero(h.uid);await action('learn-'+slot);await search('搜索技能',id);await action('pick-'+id);record('natural-training',{uid:h.uid,id,slot});}}
        }
        if(mission==='3:boss'){
          for(const [id,n]of Object.entries(needed)){
            s=await save();const all=[...s.inventory,...s.roster.flatMap(h=>h.trinkets.filter(Boolean))];const deficit=Math.max(0,n-all.filter(x=>x===id).length);
            if(deficit){await action('shop');for(let i=0;i<deficit;i++)await action('buy-'+id);await action('close');}
          }
          // Return the selected team's gear to the warehouse, then allocate by role through the UI.
          for(const h of (await save()).roster){for(let slot=0;slot<2;slot++){if((await save()).roster.find(x=>x.uid===h.uid).trinkets[slot]){await openHero(h.uid);await action('equip-'+slot);await action('unequip');}}}
          for(const h of available)for(let slot=0;slot<2;slot++){await openHero(h.uid);await action('equip-'+slot);await action('equip-'+desiredGear(h)[slot]);}
          record('natural-role-equipment-complete');
        }else{
          for(const h of available){s=await save();const active=s.roster.find(x=>x.uid===h.uid);for(let slot=0;slot<2;slot++){const id=s.inventory.find(id=>!active.trinkets.includes(id));if(!active.trinkets[slot]&&id){await openHero(h.uid);await action('equip-'+slot);await action('equip-'+id);s=await save();Object.assign(active,s.roster.find(x=>x.uid===h.uid));}}}
        }
      }
      await action('mission-'+mission);
      if(mission!=='patrol'){
        s=await save();available=s.roster.filter(h=>!h.restWeeks&&h.hp>0).sort((a,b)=>order(a.general)-order(b.general)).slice(0,4);
        const selected=await evalJS("return [...document.querySelectorAll('.ln-selected')].map(n=>n.dataset.uid);");for(const uid of selected)await action('hero-'+uid);for(const h of available)await action('hero-'+h.uid);
      }
      await action('depart');s=await save();assert(s.expedition,'UI departure succeeded');missionCount=s.sorties;record('natural-depart',{mission,missionCount,party:s.expedition.party});
    }
    if(s.phase==='map'){const e=s.expedition;if(e.light<35&&e.supplies.torch>0)await action('torch');const danger=n=>(n.encounter?.generals||[]).reduce((sum,id)=>sum+(['re_zhangjiao','xiahoudun'].includes(id)?3:1),0);const lane=e.route[e.row].length>1&&danger(e.route[e.row][1])<danger(e.route[e.row][0])?1:0;await action(`room-${e.row}:${lane}`);await action('travel');s=await save();}
    if(s.phase==='room'){const explore=s.expedition.room.type==='event'&&s.roster.filter(h=>s.expedition.party.includes(h.uid)&&!s.expedition.fallen.includes(h.uid)).every(h=>h.stress<50);await action(explore?'resolve-search':'resolve-safe');continue;}
    if(s.phase==='camp'){
      if(s.expedition.campActions===null&&s.expedition.supplies.food>=2)await action('start-camp');
      for(let i=0;i<2;i++){s=await save();if(!s.expedition?.campActions)break;const alive=s.roster.filter(h=>s.expedition.party.includes(h.uid)&&!s.expedition.fallen.includes(h.uid)&&h.hp>0);const wound=alive.find(h=>h.injuries.length),weak=alive.slice().sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];
        if(wound&&s.expedition.supplies.medicine)await action('camp-medicine-'+wound.uid);else if(weak&&weak.hp<=weak.maxHp-2)await action('camp-heal-'+weak.uid);else await action('camp-calm');}
      await action('leave-camp');continue;
    }
    if(s.phase==='preview'){
      const id=s.expedition.id+':'+s.expedition.room.id,mission=s.expedition.missionId,room=s.expedition.row;await action('challenge');
      await evalJS("const {_status,ui}=await import('/noname.js');if(!_status.auto)ui.click.auto('forced');");
      await until(()=>evalJS("const {game,_status,ui}=await import('/noname.js');if(!_status.auto)ui.click.auto('forced');return game.longnight&&game.players.some(p=>p.countCards('h')>0);"));
      if(room===0&&battles.length===0)await capture('natural-first-battle');
      await evalJS("const {_status,ui}=await import('/noname.js');if(!_status.auto)ui.click.auto();");
      const outcome=await until(()=>evalJS("const {game,_status}=await import('/noname.js');return _status.over?{phase:game.phaseNumber,round:game.roundNumber,dead:game.dead.map(p=>({name:p.name,uid:p.lnUid})),state:structuredClone(game.longnight)}:null;"),420000);
      assert(outcome.phase>0&&outcome.dead.length>0,'Every natural battle reached actual deaths');battles.push({id,mission,room,phase:outcome.phase,round:outcome.round,dead:outcome.dead,status:outcome.state.phase,report:outcome.state.report});
      record('natural-battle',{id,mission,room,round:outcome.round,status:outcome.state.phase});await fs.writeFile(path.join(output,'natural-progress.json'),JSON.stringify({battles,expeditions,missionCount,lastState:outcome.state,continuedFrom:process.env.FEIYU_LONGNIGHT_RESUME||null},null,2));
      if(outcome.state.phase==='report'&&mission.endsWith(':boss'))await capture('natural-boss-'+mission[0]+'-'+missionCount);await reload();
    }
  }
  const final=await save();if(final.won){await capture('natural-campaign-ending');record('natural-campaign-complete',{battles:battles.length,missionCount,week:final.week});}
  return {passed:final.won,battles,expeditions,missionCount,final,elapsedMs:Date.now()-started,continuedFrom:process.env.FEIYU_LONGNIGHT_RESUME||null,method:'Fresh town (or its recorded natural checkpoint); UI management and native AI combat, no resource/damage/victory injections.'};
};
