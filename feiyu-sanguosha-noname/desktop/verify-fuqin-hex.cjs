/* GPL-3.0-only. Real Electron UI and Noname battle verification for Hex Fuqin-Yizhou. */
const fs = require('node:fs/promises');
const path = require('node:path');
const { app } = require('electron');

exports.attach = async (win, output) => {
  await fs.mkdir(output, { recursive: true });
  const mode = process.env.FEIYU_VERIFY_CASE || 'fuqin-hex-ui';
  const started = Date.now(), errors = [], checks = [];
  const evaluate = code => win.webContents.executeJavaScript(`(async()=>{${code}})()`, true);
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const until = async (fn, budget = 90000) => {
    const end = Date.now() + budget;
    while (Date.now() < end) {
      const value = await fn();
      if (value) return value;
      await new Promise(r => setTimeout(r, 100));
    }
    throw new Error(`Timeout (${mode})`);
  };
  const clickPoint = async point => {
    win.webContents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point });
    await evaluate('await new Promise(r=>requestAnimationFrame(r));');
    win.webContents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point });
  };
  const click = async selector => {
    let last, stable = 0;
    const point = await until(async () => {
      const p = await evaluate(`const n=document.querySelector(${JSON.stringify(selector)});if(!n||n.disabled)return null;n.scrollIntoView({block:'nearest'});const r=n.getBoundingClientRect(),x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);return n.contains(document.elementFromPoint(x,y))?{x,y}:null;`);
      stable = p && last && p.x === last.x && p.y === last.y ? stable + 1 : 0;
      last = p;
      return stable > 1 && p;
    });
    await clickPoint(point);
  };
  const capture = async name => {
    await evaluate(`const nodes=[...document.querySelectorAll('.fq-shell,.fq-shell *')],urls=new Set(nodes.flatMap(n=>[...getComputedStyle(n).backgroundImage.matchAll(/url\\(["']?([^"')]+)["']?\\)/g)].map(m=>m[1])));await Promise.all([...nodes.filter(n=>n.tagName==='IMG').map(n=>n.decode()),...Array.from(urls,src=>{const im=new Image();im.src=src;return im.decode();})]);await document.fonts.ready;`);
    let prior, stable = 0;
    const png = await until(async () => {
      const bytes = (await win.webContents.capturePage()).toPNG();
      stable = prior?.equals(bytes) ? stable + 1 : 0;
      prior = bytes;
      return stable >= 2 && bytes;
    }, 12000);
    await fs.writeFile(path.join(output, `${name}.png`), png);
  };

  const timer = setTimeout(() => app.exit(2), 600000);
  timer.unref();
  win.webContents.on('console-message', e => {
    if (e.level === 3 || e.level === 'error') errors.push(e.message);
  });

  win.webContents.once('did-finish-load', async () => {
    try {
      win.showInactive();
      await until(() => evaluate('return !!document.querySelector("[data-action=new]");'));

      if (mode === 'fuqin-hex-ui') {
        assert(await evaluate('return !!document.querySelector(".fq-shell.fq-hex-mode") && document.querySelector(".fq-shell").dataset.originalUi === "fuqin-hex" && !!document.querySelector("[data-action=hex-pool]");'), 'Hex setup renders scoped shell and compendium button');
        await capture('hex-setup');
        checks.push('hex-setup');

        await click('[data-action=difficulty]');
        await until(() => evaluate('return !!document.querySelector(".fq-hex-diff-banner");'));
        await capture('hex-difficulty');
        await click('[data-action=close-preview]');
        await until(() => evaluate('return !document.querySelector(".fq-modal");'));
        checks.push('hex-difficulty');

        await click('[data-action=hex-pool]');
        await until(() => evaluate('return document.querySelectorAll(".fq-hex-item").length === 24;'));
        assert(await evaluate('const r=document.querySelector(".fq-hex-rules").getBoundingClientRect(),g=document.querySelector(".fq-hex-grid").getBoundingClientRect();return r.bottom <= g.top + 1;'), 'Compendium rules stay cleanly above grid');
        await capture('hex-compendium');
        for (const [f, count] of [['1', 8], ['2', 8], ['3', 8], ['all', 24]]) {
          await click(`[data-action=hex-filter-${f}]`);
          await until(() => evaluate(`return document.querySelectorAll(".fq-hex-item").length === ${count};`));
        }
        await click('[data-action=close-preview]');
        await until(() => evaluate('return !document.querySelector(".fq-modal");'));
        checks.push('hex-compendium-24-and-filters');

        await click('[data-action=new]');
        await until(() => evaluate('return document.querySelector(".fq-shell")?.dataset.phase === "map" && !!document.querySelector("[data-action=stage-1]");'));
        assert(await evaluate('const s=JSON.parse(localStorage.getItem("feiyu.fuqin.hex.v1"));return s?.hexMode===true && localStorage.getItem("feiyu.fuqin.v1")===null;'), 'Hex save isolated from vanilla fuqin save');
        checks.push('hex-save-isolation');

        await evaluate(`const {game}=await import('/noname.js'),c=await import('/extension/抚琴益州/campaign.mjs');const r=c.createCampaign(game.fuqinData.config,{general:'feiyu_blue_fish',difficulty:1,baseHp:4,seed:202611,hexMode:true});Object.assign(r,{completed:[1,2],unlocked:[3],currentStage:2,phase:'map'});localStorage.setItem('feiyu.fuqin.hex.v1',c.serialize(r));`);
        win.reload();
        await until(() => evaluate('return document.querySelector(".fq-shell")?.dataset.phase === "map" && !!document.querySelector("[data-action=stage-3]");'));
        await click('[data-action=stage-3]');
        await until(() => evaluate('return !!document.querySelector(".fq-hex-milestone-token");'));
        assert(await evaluate('return document.querySelector(".fq-hex-milestone-token").textContent.includes("白银海克斯") && document.querySelector(".fq-stage-story").textContent.includes("【海克斯难度】");'), 'Layer 1 pre-boss preview displays milestone and scaling note');
        await capture('hex-milestone-preview');
        await click('[data-action=close-preview]');
        await until(() => evaluate('return !document.querySelector(".fq-modal");'));
        checks.push('hex-milestone-preview');

        await evaluate(`const {game}=await import('/noname.js'),c=await import('/extension/抚琴益州/campaign.mjs');const r=c.createCampaign(game.fuqinData.config,{general:'feiyu_blue_fish',difficulty:1,baseHp:4,seed:202611,hexMode:true});Object.assign(r,{completed:[1,2],unlocked:[3],currentStage:2,phase:'map'});c.beginBattle(game.fuqinData.config,r,3);c.completeBattle(game.fuqinData.config,r,{battleId:r.battleId,won:true,hp:4,defeatedEnemies:2});localStorage.setItem('feiyu.fuqin.hex.v1',c.serialize(r));`);
        win.reload();
        await until(() => evaluate('return document.querySelector(".fq-shell")?.dataset.phase === "hex" && !!document.querySelector("[data-action=hex-pick-0]");'));
        assert(await evaluate(`const cards=[...document.querySelectorAll(".fq-hex-card")].map(n=>n.getBoundingClientRect()),acts=document.querySelector(".fq-hex-offer-actions").getBoundingClientRect(),bar=document.querySelector(".fq-owned-bar").getBoundingClientRect();return document.querySelector(".fq-hex-heading").textContent.includes("白银") && cards.length===3 && Math.max(...cards.map(r=>r.bottom)) <= acts.top+1 && acts.bottom <= bar.top+1;`), 'Silver Hex offer cards clear actions and owned bar');
        await capture('hex-offer-silver');

        const initialIds = await evaluate('return [...document.querySelectorAll(".fq-hex-card")].map(n=>n.dataset.hexId);');
        await click('[data-action=reroll-hex]');
        await until(() => evaluate('return document.querySelector("[data-action=reroll-hex]")?.disabled === true;'));
        const rerolledIds = await evaluate('return [...document.querySelectorAll(".fq-hex-card")].map(n=>n.dataset.hexId);');
        assert(rerolledIds.length === 3 && new Set(rerolledIds).size === 3 && rerolledIds.every(id => !initialIds.includes(id)), 'Reroll offers 3 distinct unseen Silver Hexes and consumes reroll');
        await click('[data-action=hex-pick-0]');
        await until(() => evaluate('return document.querySelector(".fq-shell")?.dataset.phase === "reward";'));
        assert(await evaluate('return JSON.parse(localStorage.getItem("feiyu.fuqin.hex.v1")).hexes.length === 1;'), 'Picked Hex persisted to save');
        await click('[data-action=owned-hexes]');
        await until(() => evaluate('return document.querySelectorAll(".fq-hex-item.is-owned").length === 1;'));
        assert(await evaluate('return document.querySelector(".fq-hex-owned-tag")?.textContent.includes("已获得");'), 'Owned compendium marks obtained Hex');
        await capture('hex-owned-compendium');
        await click('[data-action=close-preview]');
        await until(() => evaluate('return !document.querySelector(".fq-modal");'));
        checks.push('hex-silver-offer-reroll-pick-owned');

        await evaluate(`const {game}=await import('/noname.js'),c=await import('/extension/抚琴益州/campaign.mjs');const r=c.createCampaign(game.fuqinData.config,{general:'feiyu_blue_fish',difficulty:1,baseHp:4,seed:202611,hexMode:true});Object.assign(r,{completed:[1,2],unlocked:[3],currentStage:2,phase:'map'});c.beginBattle(game.fuqinData.config,r,3);c.completeBattle(game.fuqinData.config,r,{battleId:r.battleId,won:true,hp:4,defeatedEnemies:2});c.chooseHex(game.fuqinData.config,r,0);Object.assign(r,{rewards:[],rewardQueue:[],phase:'map',unlocked:[8]});c.beginBattle(game.fuqinData.config,r,8);c.completeBattle(game.fuqinData.config,r,{battleId:r.battleId,won:true,hp:4,defeatedEnemies:3});localStorage.setItem('feiyu.fuqin.hex.v1',c.serialize(r));`);
        win.reload();
        await until(() => evaluate('return document.querySelector(".fq-shell")?.dataset.phase === "hex" && document.querySelector(".fq-hex-heading")?.textContent.includes("黄金");'));
        await capture('hex-offer-gold');
        checks.push('hex-offer-gold');

        await evaluate(`const {game}=await import('/noname.js'),c=await import('/extension/抚琴益州/campaign.mjs');const r=c.createCampaign(game.fuqinData.config,{general:'feiyu_blue_fish',difficulty:1,baseHp:4,seed:202611,hexMode:true});Object.assign(r,{completed:[1,2],unlocked:[3],currentStage:2,phase:'map'});c.beginBattle(game.fuqinData.config,r,3);c.completeBattle(game.fuqinData.config,r,{battleId:r.battleId,won:true,hp:4,defeatedEnemies:2});c.chooseHex(game.fuqinData.config,r,0);Object.assign(r,{rewards:[],rewardQueue:[],phase:'map',unlocked:[8]});c.beginBattle(game.fuqinData.config,r,8);c.completeBattle(game.fuqinData.config,r,{battleId:r.battleId,won:true,hp:4,defeatedEnemies:3});c.chooseHex(game.fuqinData.config,r,0);Object.assign(r,{rewards:[],rewardQueue:[],phase:'map',unlocked:[12]});c.beginBattle(game.fuqinData.config,r,12);c.completeBattle(game.fuqinData.config,r,{battleId:r.battleId,won:true,hp:4,defeatedEnemies:3});localStorage.setItem('feiyu.fuqin.hex.v1',c.serialize(r));`);
        win.reload();
        await until(() => evaluate('return document.querySelector(".fq-shell")?.dataset.phase === "hex" && document.querySelector(".fq-hex-heading")?.textContent.includes("棱彩");'));
        await capture('hex-offer-prismatic');
        checks.push('hex-offer-prismatic');

        await evaluate(`const {game}=await import('/noname.js'),c=await import('/extension/抚琴益州/campaign.mjs');const r=c.createCampaign(game.fuqinData.config,{general:'feiyu_blue_fish',difficulty:1,baseHp:4,seed:202611,originalSkills:['feiyu_baifan','feiyu_deepthink'],hexMode:true});Object.assign(r,{hexes:['hx_s_armor','hx_g_slotmaster','hx_p_phoenix'],hexMilestones:[1,2,3],skillSlots:5,skills:game.fuqinData.config.FuQinYiZhouSkillConf.slice(0,5).map(x=>x.ConfID),hp:7,completed:[1,2,3],unlocked:[4],phase:'map'});localStorage.setItem('feiyu.fuqin.hex.v1',c.serialize(r));`);
        win.reload();
        await until(() => evaluate('return document.querySelector(".fq-shell")?.dataset.phase === "map" && document.querySelectorAll(".fq-map-skills.fq-five-slots .fq-skill-slot").length === 5;'));
        assert(await evaluate(`const overlap=(a,b)=>!(a.right<=b.left+1||b.right<=a.left+1||a.bottom<=b.top+1||b.bottom<=a.top+1);const s=document.querySelector(".fq-map-skills").getBoundingClientRect(),b=document.querySelector(".fq-map-battles").getBoundingClientRect(),i=document.querySelector(".fq-innate-skills").getBoundingClientRect();return !overlap(s,b)&&!overlap(s,i);`), '5-slot skill bar clears battle tokens and innate bar');
        await capture('hex-map-5slots');
        checks.push('hex-map-5slots');

        await click('[data-action=stage-4]');
        await until(() => evaluate('return !!document.querySelector(".fq-stage-preview");'));
        assert(await evaluate(`const {game}=await import('/noname.js'),e=await import('/extension/抚琴益州/endgame.mjs');const run=JSON.parse(localStorage.getItem('feiyu.fuqin.hex.v1'));const plan=e.battlePlan(game.fuqinData,run,4);const texts=[...document.querySelectorAll(".fq-enemy small")].map(n=>n.textContent);return document.querySelector(".fq-stage-story").textContent.includes("【海克斯难度】已持 3 个海克斯") && texts.length===plan.profiles.length && plan.profiles.every((p,i)=>texts[i]===\`体力 \${p.maxHp}\${p.armor?' 甲'+p.armor:''}\`);`), 'Scaled enemy preview matches battlePlan profiles');
        await capture('hex-scaled-preview');
        await click('[data-action=close-preview]');
        await until(() => evaluate('return !document.querySelector(".fq-modal");'));
        checks.push('hex-scaled-preview');

        win.setSize(1024, 720);
        await until(() => evaluate('const r=document.querySelector(".fq-scene").getBoundingClientRect();return window.innerWidth <= 1040 && r.left>=-1 && r.top>=-1 && r.right<=window.innerWidth+1 && r.bottom<=window.innerHeight+1;'));
        await capture('hex-small-window');
        win.setSize(1440, 900);
        checks.push('hex-small-window');

        const unexpectedErrors = errors.filter(e => !e.includes('video/vnd.dlna.mpeg-tts') && !e.includes('加载你知道吗提示失败') && !e.includes('playSpine:'));
        const result = { passed: unexpectedErrors.length === 0, mode, checks, elapsedMs: Date.now() - started, errors, unexpectedErrors };
        await fs.writeFile(path.join(output, 'result.json'), JSON.stringify(result, null, 2));
        assert(result.passed, `Unexpected console errors observed: ${JSON.stringify(unexpectedErrors)}`);
        console.log('FEIYU_FUQIN_HEX_UI ' + JSON.stringify(result));
        app.exit(0);
      } else if (mode === 'fuqin-hex-scenarios') {
        await evaluate(`const {game}=await import('/noname.js'),c=await import('/extension/抚琴益州/campaign.mjs');const r=c.createCampaign(game.fuqinData.config,{general:'feiyu_blue_fish',difficulty:1,baseHp:4,seed:202611,hexMode:true});Object.assign(r,{hexes:['hx_s_armor','hx_g_chainfire','hx_p_bloodpact'],hexMilestones:[1,2,3],copper:900,completed:[1,2,3],unlocked:[4],phase:'map'});localStorage.setItem('feiyu.fuqin.hex.v1',c.serialize(r));`);
        win.reload();
        await until(() => evaluate('return !!document.querySelector("[data-action=stage-4]");'));
        await evaluate("window.__fuqinHexInstallScenarios=async()=>{const m=await import('/app/fuqin-hex-scenarios.mjs');m.install();};");
        await click('[data-action=stage-4]');
        await until(() => evaluate('return !!document.querySelector("[data-action=challenge]");'));
        await click('[data-action=challenge]');
        await until(() => evaluate('const {ui}=await import("/noname.js");const group=[...ui.dialog?.querySelectorAll(".button")||[]].find(n=>Array.isArray(n.link)&&n.link.includes("group_wu"));if(group)group.dataset.hexFaction="wu";return window.__fuqinHexScenarios?.ready || !!group;'));
        if (await evaluate('return !!document.querySelector("[data-hex-faction]");')) {
          await click('[data-hex-faction]');
          await evaluate('const n=[...document.querySelectorAll(".control")].find(n=>n.textContent==="确定");if(n)n.dataset.hexConfirm="yes";');
          if (await evaluate('return !!document.querySelector("[data-hex-confirm]");')) await click('[data-hex-confirm]');
        }
        await until(() => evaluate('return window.__fuqinHexScenarios?.ready === true;'));

        const actual = await evaluate(`const {game}=await import('/noname.js'),e=await import('/extension/抚琴益州/endgame.mjs');const plan=e.battlePlan(game.fuqinData,game.fuqinRun);return {plan,hero:{hp:game.me.hp,maxHp:game.me.maxHp,armor:game.me.hujia,hand:game.me.countCards('h'),fireSha:game.me.getCards('h').some(c=>c.name==='sha'&&c.nature==='fire'&&c.fuqinRewardCard===true)},enemies:game.players.filter(p=>!p.side).map(p=>({id:p.name,hp:p.hp,maxHp:p.maxHp,armor:p.hujia,hand:p.countCards('h'),linked:p.isLinked(),difficulty:p.storage.fuqinDifficulty,skills:p.getSkills()}))};`);
        assert(actual.enemies.length === actual.plan.profiles.length, 'Native battle enemy count matches plan');
        actual.enemies.forEach((p, i) => {
          const exp = actual.plan.profiles[i];
          assert(p.maxHp === exp.maxHp && p.hp === exp.hp && p.armor === exp.armor && p.hand === exp.initialHand, `Enemy ${i} stats match post-Hex scaled preview`);
          assert(p.skills.includes('feiyu_fq_enemy') && p.linked === true, `Enemy ${i} has feiyu_fq_enemy and starts linked`);
        });
        assert(actual.hero.armor === 6 && actual.hero.hp === actual.hero.maxHp - 1 && actual.hero.fireSha && actual.hero.hand === 9, `Opening startHexes applied cleanly: ${JSON.stringify(actual.hero)}`);
        checks.push('battle-scaling-and-opening-hexes');

        await fs.writeFile(path.join(output, 'hex-battle.png'), (await win.webContents.capturePage()).toPNG());
        await click('[data-action=battle-hex-pool]');
        const dialogText = await until(() => evaluate('const d=document.querySelector("[data-hex-compendium=\\"1\\"]");return d ? d.textContent : "";'));
        assert(dialogText.includes('海克斯图鉴') && dialogText.includes('淬锋饮血') && dialogText.includes('无双战神') && dialogText.includes('【已获得】'), 'Battle compendium dialog lists all Hexes and marks obtained ones');
        await fs.writeFile(path.join(output, 'hex-battle-compendium.png'), (await win.webContents.capturePage()).toPNG());
        const closePt = await evaluate('const b=[...document.querySelectorAll(".control")].find(n=>n.textContent==="关闭图鉴");const r=b.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};');
        await clickPoint(closePt);
        await until(() => evaluate('return ![...document.querySelectorAll(".control")].some(n=>n.textContent==="关闭图鉴");'));
        checks.push('battle-hex-compendium');

        await evaluate('const { _status } = await import("/noname.js"); _status.auto = true; window.__fuqinHexGo = true;');
        const summary = await until(() => evaluate('return window.__fuqinHexScenarios?.done ? window.__fuqinHexScenarios : null;'), 120000);
        await fs.writeFile(path.join(output, 'hex-scenarios.png'), (await win.webContents.capturePage()).toPNG());
        const unexpectedErrors = errors.filter(e => !e.includes('video/vnd.dlna.mpeg-tts') && !e.includes('加载你知道吗提示失败') && !e.includes('playSpine:'));
        assert(summary.passed && unexpectedErrors.length === 0, `Scenario failure: ${JSON.stringify({ summary, unexpectedErrors })}`);
        const result = { passed: true, mode, checks, battleSetup: actual, scenarios: summary.results, elapsedMs: Date.now() - started, errors, unexpectedErrors };
        await fs.writeFile(path.join(output, 'result.json'), JSON.stringify(result, null, 2));
        console.log('FEIYU_FUQIN_HEX_SCENARIOS ' + JSON.stringify({ passed: true, scenarios: summary.results.length, elapsedMs: result.elapsedMs }));
        app.exit(0);
      } else {
        throw new Error(`Unknown verification mode: ${mode}`);
      }
    } catch (e) {
      await fs.writeFile(path.join(output, 'failure.json'), JSON.stringify({ error: String(e.stack), mode, checks, errors }, null, 2));
      try {
        await fs.writeFile(path.join(output, 'failure.png'), (await win.webContents.capturePage()).toPNG());
      } catch {}
      console.error(e);
      app.exit(1);
    }
  });
};
