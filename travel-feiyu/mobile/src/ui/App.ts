import {
  DestKind,
  FURNITURE_SLOTS,
  FurnitureSlot,
  TravelCatalog,
  bagItemById,
  destById,
  furnitureById,
  resolveAssetUrl,
  slotLabel,
  titleById,
  visitorById,
} from "../engine/catalog";
import {
  LOTTERY_COST,
  LOTTERY_GOLD_PITY,
  buyBagItem,
  buyFurniture,
  countGrownClovers,
  evaluateTitles,
  feedVisitor,
  harvestCloverSlots,
  spawnVisitor,
  spinLottery,
  syncCloverGarden,
  bagItemAvailable,
  bagItemCount,
} from "../engine/homeEngine";
import {
  AppState,
  countByKind,
  createInitialState,
  loadState,
  saveState,
} from "../engine/store";
import {
  Postcard,
  chooseDestination,
  computeTripRewards,
  renderOfflineLetter,
} from "../engine/travelEngine";
import { RoomCanvasController } from "./RoomCanvas";

type TabId = "home" | "depart" | "shop" | "postcards" | "album";

function esc(s: string): string {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0
    ? `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export class TravelFeiyuApp {
  private root: HTMLElement;
  private cat: TravelCatalog;
  private state: AppState;
  private tab: TabId = "home";
  private night = new Date().getHours() >= 19 || new Date().getHours() < 6;
  private decorateOpen = false;
  private decorateSlot: FurnitureSlot = "table_food";
  private wallPickerOpen = false;
  private settingsOpen = false;
  private selectedSnack = "fish_biscuits";
  private selectedCharm = "clover_bookmark";
  private destFilter: "random" | DestKind = "random";
  private selectedTargetId = "";
  private durationMin = 15;
  private shopSub: "furniture" | "bag" = "furniture";
  private postcardFilter: "all" | "favorite" | DestKind = "all";
  private albumSub: "stamps" | "pantry" | "titles" = "stamps";
  private lastLotteryText = "";
  private toastTimer = 0;

  private roomCtrl: RoomCanvasController | null = null;
  private tickInterval = 0;

  constructor(root: HTMLElement, cat: TravelCatalog) {
    this.root = root;
    this.cat = cat;
    const now = Date.now() / 1000;
    this.state = loadState(cat, now);
    this.durationMin = this.state.default_duration_min || 15;
    document.body.classList.toggle("dark", Boolean(this.state.dark));
    syncCloverGarden(this.state.home, now);
    saveState(this.state);

    this.render();
    this.tickInterval = window.setInterval(() => this.onMaintenanceTick(), 1000);
  }

  private nowSec(): number {
    return Date.now() / 1000;
  }

  private persist(): void {
    saveState(this.state);
  }

  private showToast(msg: string): void {
    let el = document.getElementById("feiyu-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "feiyu-toast";
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => el?.classList.remove("show"), 2600);
  }

  private onMaintenanceTick(): void {
    const now = this.nowSec();
    let changed = false;

    if (syncCloverGarden(this.state.home, now) > 0) {
      changed = true;
    }

    // Expire old visitor
    if (
      this.state.home.active_visitor &&
      now >= this.state.home.active_visitor.expires_at
    ) {
      this.state.home.active_visitor = null;
      changed = true;
    }

    // Auto-complete trip when ETA reached
    if (this.state.active_trip && now >= this.state.active_trip.eta_at) {
      this.completeActiveTrip();
      return;
    }

    // Update countdown label live without full re-render
    if (this.state.active_trip && this.tab === "depart") {
      const remEl = document.getElementById("trip-countdown");
      const barEl = document.getElementById("trip-progress-fill");
      if (remEl && barEl) {
        const trip = this.state.active_trip;
        const rem = Math.max(0, trip.eta_at - now);
        const total = Math.max(1, trip.eta_at - trip.departed_at);
        const pct = Math.min(100, Math.max(0, ((total - rem) / total) * 100));
        remEl.textContent = fmtTime(rem);
        barEl.style.width = `${pct.toFixed(1)}%`;
      }
    }

    if (changed) {
      this.persist();
      if (this.tab === "home") this.syncRoomCanvas();
    }
  }

  private completeActiveTrip(): void {
    const trip = this.state.active_trip;
    if (!trip) return;
    const dest = destById(this.cat, trip.dest_id) || this.cat.destinations[0];
    const snack = bagItemById(this.cat, trip.snack_id);
    const letter = renderOfflineLetter(dest, snack);
    const rewards = computeTripRewards(dest, trip.duration_min, trip.snack_id, trip.charm_id);

    const card: Postcard = {
      id: `pc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      dest_id: dest.id,
      dest_name: dest.name,
      place: dest.place,
      kind: dest.kind,
      image_rel: dest.image_rel,
      text: letter,
      souvenir_name: dest.souvenir.name,
      created_at: this.nowSec(),
      favorite: false,
    };

    this.state.active_trip = null;
    this.state.postcards.unshift(card);
    this.state.stamps[dest.id] = (this.state.stamps[dest.id] || 0) + 1;
    this.state.souvenirs[dest.souvenir.id] = (this.state.souvenirs[dest.souvenir.id] || 0) + 1;
    this.state.home.pantry[dest.souvenir.id] = (this.state.home.pantry[dest.souvenir.id] || 0) + 1;
    this.state.home.clovers += rewards.clovers;
    this.state.home.tickets += rewards.tickets;
    this.state.home.stats.trips_completed += 1;
    this.refreshTitles();
    this.persist();
    this.showToast(
      `小肥鱼从「${dest.place}」回来啦！带回「${dest.souvenir.name}」、${rewards.clovers} 🍀、${rewards.tickets} 🎟`
    );
    this.tab = "postcards";
    this.render();
  }

  private refreshTitles(): void {
    const byKind = countByKind(this.cat, this.state.stamps);
    const newly = evaluateTitles(
      this.cat,
      this.state.home,
      Object.keys(this.state.stamps).length,
      Object.keys(this.state.souvenirs).length,
      byKind.witness || 0,
      byKind.party || 0,
      byKind.anecdote || 0
    );
    if (newly.length) {
      this.showToast(`解锁新称号：${newly.join("、")}！`);
    }
  }

  private departTrip(): void {
    if (this.state.active_trip) return;
    const snack = bagItemById(this.cat, this.selectedSnack);
    const charm = this.selectedCharm ? bagItemById(this.cat, this.selectedCharm) : undefined;
    if (snack && !bagItemAvailable(this.state.home, snack)) {
      this.showToast("所选便当库存不足");
      return;
    }
    if (charm && !bagItemAvailable(this.state.home, charm)) {
      this.showToast("所选护身符库存不足");
      return;
    }

    if (snack && snack.consumable) {
      this.state.home.inventory[snack.id] = Math.max(0, (this.state.home.inventory[snack.id] || 0) - 1);
    }
    if (charm && charm.consumable) {
      this.state.home.inventory[charm.id] = Math.max(0, (this.state.home.inventory[charm.id] || 0) - 1);
    }

    const target = this.destFilter === "random" ? "" : this.selectedTargetId;
    const dest = chooseDestination(
      this.cat,
      this.state.home,
      this.state.stamps,
      this.selectedSnack,
      this.selectedCharm,
      target
    );
    const now = this.nowSec();
    const dur = Math.max(1, Math.min(1440, Math.round(this.durationMin)));
    this.state.default_duration_min = dur;
    this.state.active_trip = {
      trip_id: `trip_${Date.now()}`,
      dest_id: dest.id,
      snack_id: this.selectedSnack,
      charm_id: this.selectedCharm,
      departed_at: now,
      eta_at: now + dur * 60,
      duration_min: dur,
    };
    this.persist();
    this.showToast(`小肥鱼背上行囊出发啦！（预计 ${dur} 分钟后寄回明信片）`);
    this.render();
  }

  private syncRoomCanvas(): void {
    if (!this.roomCtrl) return;
    this.roomCtrl.syncState({
      home: this.state.home,
      postcards: this.state.postcards,
      isTraveling: Boolean(this.state.active_trip),
      dark: Boolean(this.state.dark),
      night: this.night,
      decorateMode: this.decorateOpen,
    });
  }

  private render(): void {
    if (this.roomCtrl) {
      this.roomCtrl.stop();
      this.roomCtrl = null;
    }

    const home = this.state.home;
    const titleObj = home.equipped_title ? titleById(this.cat, home.equipped_title) : undefined;

    this.root.innerHTML = `
      <header class="topbar">
        <div class="topbar-title">
          <span>🐳 旅行肥鱼</span>
          <span class="chip">🍀 ${home.clovers}</span>
          <span class="chip stamp">🎟 ${home.tickets}</span>
        </div>
        <button class="icon-btn" id="btn-theme">${this.state.dark ? "浅色" : "深色"}</button>
        <button class="icon-btn" id="btn-settings">设置</button>
      </header>
      <main class="main-scroll" id="main-scroll">
        ${this.settingsOpen ? this.renderSettingsCard() : ""}
        ${this.tab === "home" ? this.renderHomeTab(titleObj?.name || "") : ""}
        ${this.tab === "depart" ? this.renderDepartTab() : ""}
        ${this.tab === "shop" ? this.renderShopTab() : ""}
        ${this.tab === "postcards" ? this.renderPostcardsTab() : ""}
        ${this.tab === "album" ? this.renderAlbumTab() : ""}
      </main>
      <nav class="tabbar">
        ${this.tabBtn("home", "🏠", "小屋")}
        ${this.tabBtn("depart", "🎒", this.state.active_trip ? "旅途中" : "出发")}
        ${this.tabBtn("shop", "🛍️", "杂货")}
        ${this.tabBtn("postcards", "📮", `明信片`)}
        ${this.tabBtn("album", "📖", "图鉴")}
      </nav>
    `;

    this.bindHandlers();

    if (this.tab === "home") {
      const canvas = document.getElementById("room-canvas") as HTMLCanvasElement | null;
      if (canvas) {
        this.roomCtrl = new RoomCanvasController(canvas, this.cat, {
          onHarvestSlots: (slots) => {
            const res = harvestCloverSlots(this.cat, this.state.home, slots, this.nowSec());
            if (res.cloversGained > 0) {
              for (const s of res.harvestedSlots) {
                this.roomCtrl?.spawnParticlesAtSlot(
                  s,
                  res.fourLeafGained > 0 ? "+4 🍀" : "+1 🍀",
                  res.fourLeafGained > 0 ? "#e6a700" : "#2d7c62"
                );
              }
              this.refreshTitles();
              this.persist();
              this.syncRoomCanvas();
              const chip = this.root.querySelector(".topbar .chip");
              if (chip) chip.textContent = `🍀 ${this.state.home.clovers}`;
              const btn = document.getElementById("btn-harvest-all");
              if (btn) {
                const c = countGrownClovers(this.state.home);
                btn.textContent =
                  c.grown > 0
                    ? `一键收草 (${c.grown}${c.fourLeaf ? `含${c.fourLeaf}金` : ""})`
                    : "三叶草生长中…";
              }
              if (res.fourLeafGained > 0) {
                this.showToast(`采到稀有金四叶草 ×${res.fourLeafGained}！已放入护身符行囊`);
              }
            }
          },
          onTapVisitor: () => {
            const vEl = document.getElementById("visitor-card");
            vEl?.scrollIntoView({ behavior: "smooth", block: "nearest" });
          },
          onTapWallFrame: () => {
            this.wallPickerOpen = !this.wallPickerOpen;
            this.decorateOpen = false;
            this.render();
          },
          onTapSlotDecorate: (slot) => {
            this.decorateSlot = slot;
            this.render();
          },
          onPetPoke: () => {},
        });
        this.syncRoomCanvas();
        this.roomCtrl.start();
      }
    }
  }

  private tabBtn(id: TabId, ico: string, label: string): string {
    return `<button class="tab-btn ${this.tab === id ? "active" : ""}" data-tab="${id}">
      <span class="tab-ico">${ico}</span><span>${label}</span>
    </button>`;
  }

  private renderSettingsCard(): string {
    return `
      <section class="card">
        <div class="card-title">
          <span>⚙️ 独立版存档与偏好</span>
          <button class="icon-btn" id="btn-close-settings">收起</button>
        </div>
        <p class="muted">存档保存在本机浏览器 / App 本地空间（零联网也能完整游玩）。可随时导出 JSON 备份。</p>
        <div class="row">
          <button class="btn secondary" id="btn-export-save">导出存档 JSON</button>
          <button class="btn" id="btn-import-save">导入备份</button>
          <button class="btn danger" id="btn-reset-save">清空重开</button>
        </div>
      </section>
    `;
  }

  private renderHomeTab(titleName: string): string {
    const home = this.state.home;
    const clovers = countGrownClovers(home);
    const visitor = home.active_visitor;
    const vProfile = visitor ? visitorById(this.cat, visitor.friend_id) : undefined;
    const pantryItems = Object.entries(home.pantry)
      .filter(([, n]) => n > 0)
      .map(([sid, count]) => {
        const dest = this.cat.destinations.find((d) => d.souvenir.id === sid);
        return dest ? { sid, name: dest.souvenir.name, count } : null;
      })
      .filter((x): x is { sid: string; name: string; count: number } => Boolean(x));

    return `
      <section class="card">
        <div class="row" style="justify-content:space-between">
          <span class="muted">${titleName ? `🏷️ 称号：${esc(titleName)}` : "🏷️ 去图鉴佩戴称号"}</span>
          <div class="row">
            <button class="icon-btn" id="btn-day-night">${this.night ? "🌙 夜景" : "☀️ 日景"}</button>
            <button class="btn secondary" id="btn-harvest-all" style="padding:5px 10px;font-size:12px">
              ${clovers.grown > 0 ? `一键收草 (${clovers.grown}${clovers.fourLeaf ? `含${clovers.fourLeaf}金` : ""})` : "三叶草生长中…"}
            </button>
          </div>
        </div>
        <div class="room-stage-wrap">
          <canvas id="room-canvas"></canvas>
        </div>
        <div class="grid-2">
          <button class="btn ${this.decorateOpen ? "active" : ""}" id="btn-toggle-decorate">🪑 布置小屋</button>
          <button class="btn" id="btn-jump-bento">${home.table_bento.enabled ? "🍱 桌边已留粮 ✓" : "🍱 桌边留粮"}</button>
          <button class="btn" id="btn-summon-visitor">🔔 摇铃请客</button>
          <button class="btn ${this.wallPickerOpen ? "active" : ""}" id="btn-toggle-wall">🖼️ 墙面挂画</button>
        </div>
        <div class="muted">提示：手指划过窗台花槽即可连收三叶草；戳小肥鱼或已摆家具美食会触发真实动画！</div>
      </section>

      ${
        visitor && vProfile
          ? `<section class="card" id="visitor-card">
              <div class="card-title">
                <span>🏡 ${esc(vProfile.name)}正在小屋做客</span>
                <span class="chip stamp">好感 ♥ ${home.visitor_affinity[vProfile.id] || 0}</span>
              </div>
              <div class="row" style="align-items:flex-start">
                <img class="thumb" src="${resolveAssetUrl(vProfile.sprite_rel)}" alt="${esc(vProfile.name)}" />
                <div style="flex:1">
                  <div>“${esc(visitor.line)}”</div>
                  <div class="muted" style="margin-top:4px">${visitor.fed ? "今天已经款待过啦～" : "挑选旅途特产招待她，会回赠三叶草与抽奖券！"}</div>
                </div>
              </div>
              ${
                !visitor.fed
                  ? pantryItems.length
                    ? `<div class="row">${pantryItems
                        .slice(0, 8)
                        .map(
                          (p) =>
                            `<button class="btn secondary" data-feed="${esc(p.sid)}" style="font-size:12px;padding:6px 9px">${esc(p.name)} ×${p.count}</button>`
                        )
                        .join("")}</div>`
                    : `<div class="muted">特产柜暂时空空的，先派小肥鱼出门带回特产吧～</div>`
                  : ""
              }
            </section>`
          : ""
      }

      ${this.decorateOpen ? this.renderDecorateDrawer() : ""}
      ${this.wallPickerOpen ? this.renderWallPickerDrawer() : ""}
    `;
  }

  private renderDecorateDrawer(): string {
    const home = this.state.home;
    const owned = new Set(home.owned_furniture);
    const items = this.cat.furniture_items.filter(
      (f) => f.slot === this.decorateSlot && owned.has(f.id)
    );
    const currentId = home.placed_furniture[this.decorateSlot] || "";

    return `
      <section class="card">
        <div class="card-title">
          <span>🪑 布置小屋 · ${slotLabel(this.decorateSlot)}</span>
          <button class="icon-btn" id="btn-close-decorate">完成</button>
        </div>
        <div class="row">
          ${FURNITURE_SLOTS.map(
            ([slot, lbl]) =>
              `<button class="btn ${slot === this.decorateSlot ? "active" : ""}" data-dslot="${slot}" style="padding:5px 8px;font-size:12px">${lbl}</button>`
          ).join("")}
        </div>
        <div class="grid-2">
          ${items
            .map(
              (it) => `
              <button class="btn ${it.id === currentId ? "active" : ""}" data-equip="${esc(it.id)}" style="justify-content:flex-start;padding:6px 8px">
                ${it.image_rel ? `<img class="item-ico" src="${resolveAssetUrl(it.image_rel)}" alt="" />` : "🖼️"}
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(it.name)}</span>
              </button>`
            )
            .join("")}
          <button class="btn" data-equip="" style="font-size:12px">收起此槽位</button>
        </div>
      </section>
    `;
  }

  private renderWallPickerDrawer(): string {
    return `
      <section class="card">
        <div class="card-title">
          <span>🖼️ 选择挂上墙面的明信片</span>
          <button class="icon-btn" id="btn-close-wall">关闭</button>
        </div>
        ${
          this.state.postcards.length === 0
            ? `<div class="muted">还没有明信片，先去「出发」寄回第一张吧！</div>`
            : `<div class="grid-2">${this.state.postcards
                .slice(0, 12)
                .map(
                  (p) => `
                  <button class="dest-tile ${this.state.home.wall_postcard_id === p.id ? "selected" : ""}" data-wall-pc="${esc(p.id)}">
                    <img src="${resolveAssetUrl(p.image_rel)}" alt="" />
                    <div style="font-size:12px;font-weight:600">${esc(p.dest_name)}</div>
                  </button>`
                )
                .join("")}</div>`
        }
      </section>
    `;
  }

  private renderDepartTab(): string {
    const trip = this.state.active_trip;
    if (trip) {
      const dest = destById(this.cat, trip.dest_id);
      const now = this.nowSec();
      const rem = Math.max(0, trip.eta_at - now);
      const total = Math.max(1, trip.eta_at - trip.departed_at);
      const pct = Math.min(100, Math.max(0, ((total - rem) / total) * 100));
      return `
        <section class="card">
          <div class="card-title"><span>🎒 小肥鱼正在旅途中</span><span class="chip">${trip.duration_min} 分钟</span></div>
          ${dest ? `<img class="postcard-img" src="${resolveAssetUrl(dest.image_rel)}" alt="" />` : ""}
          <div style="text-align:center;font-size:28px;font-weight:800;color:var(--accent)" id="trip-countdown">${fmtTime(rem)}</div>
          <div class="progress-bar"><div class="progress-fill" id="trip-progress-fill" style="width:${pct.toFixed(1)}%"></div></div>
          <p class="muted" style="text-align:center">正在前往神秘奇遇地点写明信片，关闭页面也不会中断计时。</p>
          <button class="btn primary" id="btn-return-now">立即归来并收明信片</button>
        </section>
      `;
    }

    const home = this.state.home;
    const alwaysShow = new Set(["starry_omurice", "deluxe_crab_bento"]);
    const snacks = this.cat.bag_items.filter((x) => {
      if (x.slot_type !== "snack") return false;
      const c = bagItemCount(home, x);
      return x.free_default || alwaysShow.has(x.id) || (c || 0) > 0 || x.id === this.selectedSnack;
    });
    const charms = this.cat.bag_items.filter((x) => x.slot_type === "charm");
    const curSnack = bagItemById(this.cat, this.selectedSnack);
    const curCharm = this.selectedCharm ? bagItemById(this.cat, this.selectedCharm) : undefined;
    const filteredDests =
      this.destFilter === "random"
        ? []
        : this.cat.destinations.filter((d) => d.kind === this.destFilter);

    return `
      <section class="card">
        <div class="card-title">
          <span>① 准备行囊</span>
          <button class="icon-btn" id="btn-jump-shop-bag">买特色便当 →</button>
        </div>
        <div class="muted">便携零食与便当</div>
        <div class="grid-2">
          ${snacks
            .map((it) => {
              const cnt = bagItemCount(home, it);
              const avail = bagItemAvailable(home, it);
              return `<button class="btn ${it.id === this.selectedSnack ? "active" : ""}" data-snack="${esc(it.id)}" ${avail ? "" : "disabled"} style="justify-content:flex-start;font-size:12px">
                ${it.image_rel ? `<img class="item-ico" src="${resolveAssetUrl(it.image_rel)}" alt="" />` : ""}
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(it.name)}${cnt === null ? "" : ` ×${cnt}`}</span>
              </button>`;
            })
            .join("")}
        </div>
        <div class="muted" style="margin-top:4px">护身符 / 定向车票</div>
        <div class="grid-2">
          ${charms
            .map((it) => {
              const cnt = bagItemCount(home, it);
              const avail = bagItemAvailable(home, it);
              return `<button class="btn ${it.id === this.selectedCharm ? "active" : ""}" data-charm="${esc(it.id)}" ${avail ? "" : "disabled"} style="font-size:12px">
                ${esc(it.name)}${cnt === null ? "" : ` ×${cnt}`}
              </button>`;
            })
            .join("")}
          <button class="btn ${this.selectedCharm === "" ? "active" : ""}" data-charm="" style="font-size:12px">轻装不带</button>
        </div>
        <div class="muted">${curSnack ? `${esc(curSnack.name)}：${esc(curSnack.hint)}` : ""}${curCharm ? `<br/>${esc(curCharm.name)}：${esc(curCharm.hint)}` : ""}</div>
      </section>

      <section class="card">
        <div class="card-title"><span>② 选择去向</span></div>
        <button class="btn ${this.destFilter === "random" ? "active" : ""}" data-dfilter="random">随缘出发（推荐 · ${this.cat.destinations.length} 种奇遇）</button>
        <div class="grid-2">
          <button class="btn ${this.destFilter === "visit" ? "active" : ""}" data-dfilter="visit">单人串门 (10)</button>
          <button class="btn ${this.destFilter === "party" ? "active" : ""}" data-dfilter="party">聚会组合 (7)</button>
          <button class="btn ${this.destFilter === "anecdote" ? "active" : ""}" data-dfilter="anecdote">圈内趣事 (5)</button>
          <button class="btn ${this.destFilter === "witness" ? "active" : ""}" data-dfilter="witness">方舟见证 (8)</button>
        </div>
        ${
          filteredDests.length
            ? `<div class="grid-2">${filteredDests
                .map(
                  (d) => `
                  <button class="dest-tile ${this.selectedTargetId === d.id ? "selected" : ""}" data-target="${esc(d.id)}">
                    <img src="${resolveAssetUrl(d.image_rel)}" alt="" />
                    <div style="font-size:12px;font-weight:700">${esc(d.name)}</div>
                    <div class="muted" style="font-size:11px">${esc(d.place)}</div>
                  </button>`
                )
                .join("")}</div>`
            : ""
        }
      </section>

      <section class="card">
        <div class="card-title"><span>③ 设时长并出发</span><span class="chip">${this.durationMin} 分钟</span></div>
        <div class="grid-2">
          ${[5, 15, 30, 60]
            .map(
              (m) =>
                `<button class="btn ${this.durationMin === m ? "active" : ""}" data-dur="${m}">${m === 60 ? "1 小时" : `${m} 分钟`}</button>`
            )
            .join("")}
        </div>
        <button class="btn primary" id="btn-depart-now" style="padding:11px;font-size:15px">背上行囊，出发！</button>
      </section>

      <section class="card">
        <div class="card-title"><span>④ 桌边留粮（小屋实物摆桌）</span></div>
        <div class="muted">${
          home.table_bento.enabled
            ? `当前桌边留粮：${esc(bagItemById(this.cat, home.table_bento.snack_id)?.name || "点心")}（回小屋就能在木桌上看到！）`
            : "把当前选中的便当摆上小屋木桌，回小屋即可直观展示留粮实物。"
        }</div>
        <div class="grid-2">
          <button class="btn secondary" id="btn-save-bento">摆上小屋餐桌</button>
          <button class="btn" id="btn-clear-bento">清空餐桌</button>
        </div>
      </section>
    `;
  }

  private renderShopTab(): string {
    const home = this.state.home;
    const owned = new Set(home.owned_furniture);
    const remainPity = Math.max(1, LOTTERY_GOLD_PITY - home.lottery_pity);
    const furnItems = this.cat.furniture_items.filter((f) => f.source !== "starter");
    const bagItems = this.cat.bag_items.filter((b) => b.price > 0 && !b.lottery_only);

    return `
      <section class="card">
        <div class="card-title">
          <span>🎰 复古福引摇奖机</span>
          <span class="chip stamp">🎟 ${home.tickets}</span>
        </div>
        <div class="muted">白球补给 · 蓝球定向车票 · 绿球金四叶草 · 金球传说家具（再摇 ${remainPity} 次必出金球保底）</div>
        <button class="btn primary" id="btn-spin-lottery" ${home.tickets < LOTTERY_COST ? "disabled" : ""}>
          摇一次福引（消耗 ${LOTTERY_COST} 🎟）
        </button>
        ${this.lastLotteryText ? `<div class="chip" style="justify-content:center;padding:6px 10px">${esc(this.lastLotteryText)}</div>` : ""}
      </section>

      <div class="grid-2">
        <button class="btn ${this.shopSub === "furniture" ? "primary" : ""}" data-shopsub="furniture">家具与餐桌美食 (${furnItems.length})</button>
        <button class="btn ${this.shopSub === "bag" ? "primary" : ""}" data-shopsub="bag">特供便当与车票 (${bagItems.length})</button>
      </div>

      <div class="grid-2">
        ${
          this.shopSub === "furniture"
            ? furnItems
                .map((it) => {
                  const has = owned.has(it.id);
                  return `<div class="card">
                    <div class="row">
                      ${it.image_rel ? `<img class="thumb" src="${resolveAssetUrl(it.image_rel)}" alt="" />` : `<div class="thumb" style="display:flex;align-items:center;justify-content:center">🖼️</div>`}
                      <div style="flex:1;min-width:0">
                        <div style="font-weight:700;font-size:13px">${esc(it.name)}</div>
                        <span class="chip ${it.source === "lottery" ? "stamp" : ""}" style="font-size:11px;margin-top:3px">
                          ${slotLabel(it.slot)} · ${it.source === "lottery" ? "金球限定" : `${it.price} 🍀`}
                        </span>
                      </div>
                    </div>
                    <div class="muted">${esc(it.description)}</div>
                    ${
                      has
                        ? `<button class="btn secondary" data-jump-dec="${it.slot}">已拥有 · 去摆放</button>`
                        : it.source === "lottery"
                          ? `<button class="btn" disabled>摇奖机金球限定</button>`
                          : `<button class="btn primary" data-buy-furn="${esc(it.id)}" ${home.clovers < it.price ? "disabled" : ""}>购买 (${it.price} 🍀)</button>`
                    }
                  </div>`;
                })
                .join("")
            : bagItems
                .map((it) => {
                  const cnt = home.inventory[it.id] || 0;
                  return `<div class="card">
                    <div class="row">
                      ${it.image_rel ? `<img class="thumb" src="${resolveAssetUrl(it.image_rel)}" alt="" />` : `<div class="thumb" style="display:flex;align-items:center;justify-content:center">🎫</div>`}
                      <div style="flex:1;min-width:0">
                        <div style="font-weight:700;font-size:13px">${esc(it.name)}</div>
                        <span class="chip" style="font-size:11px;margin-top:3px">库存 ×${cnt}</span>
                      </div>
                    </div>
                    <div class="muted">${esc(it.hint)}</div>
                    <button class="btn primary" data-buy-bag="${esc(it.id)}" ${home.clovers < it.price ? "disabled" : ""}>购买 ×1 (${it.price} 🍀)</button>
                  </div>`;
                })
                .join("")
        }
      </div>
    `;
  }

  private renderPostcardsTab(): string {
    const cards = this.state.postcards.filter((p) => {
      if (this.postcardFilter === "all") return true;
      if (this.postcardFilter === "favorite") return p.favorite;
      return p.kind === this.postcardFilter;
    });

    return `
      <div class="row">
        ${(
          [
            ["all", `全部 (${this.state.postcards.length})`],
            ["favorite", "收藏"],
            ["visit", "串门"],
            ["party", "聚会"],
            ["anecdote", "趣事"],
            ["witness", "方舟"],
          ] as const
        )
          .map(
            ([k, lbl]) =>
              `<button class="btn ${this.postcardFilter === k ? "active" : ""}" data-pfilter="${k}" style="padding:5px 9px;font-size:12px">${lbl}</button>`
          )
          .join("")}
      </div>
      ${
        cards.length === 0
          ? `<section class="card"><div class="muted" style="text-align:center;padding:24px 0">这里还没有明信片，快去「出发」派小肥鱼去串门或见证名场面吧！</div></section>`
          : cards
              .map(
                (p) => `
              <section class="card">
                <img class="postcard-img" src="${resolveAssetUrl(p.image_rel)}" alt="${esc(p.dest_name)}" />
                <div class="card-title">
                  <span>${esc(p.dest_name)} · ${esc(p.place)}</span>
                  <span class="chip stamp">🎁 ${esc(p.souvenir_name)}</span>
                </div>
                <div style="line-height:1.55">${esc(p.text)}</div>
                <div class="row" style="justify-content:space-between">
                  <span class="muted">${new Date(p.created_at * 1000).toLocaleString()}</span>
                  <div class="row">
                    <button class="icon-btn" data-pc-fav="${esc(p.id)}">${p.favorite ? "★ 已收藏" : "☆ 收藏"}</button>
                    <button class="icon-btn" data-pc-wall="${esc(p.id)}">挂上墙</button>
                    <button class="icon-btn" data-pc-del="${esc(p.id)}">删除</button>
                  </div>
                </div>
              </section>`
              )
              .join("")
      }
    `;
  }

  private renderAlbumTab(): string {
    const home = this.state.home;
    const unlockedCount = Object.values(this.state.stamps).filter((n) => n > 0).length;

    return `
      <section class="card">
        <div class="card-title">
          <span>📖 旅途收藏进度</span>
          <span class="chip">${unlockedCount} / ${this.cat.destinations.length} 邮戳</span>
        </div>
        <div class="grid-3">
          <button class="btn ${this.albumSub === "stamps" ? "primary" : ""}" data-asub="stamps" style="font-size:12px">邮戳图鉴</button>
          <button class="btn ${this.albumSub === "pantry" ? "primary" : ""}" data-asub="pantry" style="font-size:12px">特产柜</button>
          <button class="btn ${this.albumSub === "titles" ? "primary" : ""}" data-asub="titles" style="font-size:12px">称号 (${home.unlocked_titles.length}/${this.cat.titles.length})</button>
        </div>
      </section>

      ${
        this.albumSub === "stamps"
          ? `<div class="grid-2">${this.cat.destinations
              .map((d) => {
                const cnt = this.state.stamps[d.id] || 0;
                const isVisitor = Boolean(visitorById(this.cat, d.id));
                return `<div class="card" style="opacity:${cnt > 0 ? 1 : 0.62}">
                  <img class="postcard-img" src="${resolveAssetUrl(d.image_rel)}" alt="" style="filter:${cnt > 0 ? "none" : "grayscale(85%)"}" />
                  <div style="font-weight:700;font-size:13px">${esc(d.name)}</div>
                  <div class="muted">${cnt > 0 ? `已打卡 ${cnt} 次 · ${esc(d.souvenir.name)}` : "未解锁奇遇"}</div>
                  ${isVisitor ? `<button class="btn secondary" data-invite="${esc(d.id)}" style="font-size:12px;padding:5px 8px">邀进屋做客</button>` : ""}
                </div>`;
              })
              .join("")}</div>`
          : this.albumSub === "pantry"
            ? `<div class="grid-2">${this.cat.destinations
                .filter((d) => (this.state.souvenirs[d.souvenir.id] || 0) > 0)
                .map((d) => {
                  const inv = home.pantry[d.souvenir.id] || 0;
                  return `<div class="card">
                    <div style="font-weight:700">${esc(d.souvenir.name)}</div>
                    <div class="muted">来自「${esc(d.name)}」· 现存可投喂 ×${inv}</div>
                    <div class="muted">${esc(d.souvenir.note)}</div>
                  </div>`;
                })
                .join("") || `<div class="card" style="grid-column:1/-1"><div class="muted">还没有收集到特产，出发一次就能带回哦～</div></div>`}</div>`
            : `<div class="grid-2">${this.cat.titles
                .map((t) => {
                  const unlocked = home.unlocked_titles.includes(t.id);
                  const equipped = home.equipped_title === t.id;
                  return `<div class="card" style="opacity:${unlocked ? 1 : 0.58}">
                    <div style="font-weight:700">${esc(t.name)}</div>
                    <div class="muted">${esc(t.desc)}</div>
                    ${t.bonus_hint ? `<span class="chip" style="font-size:11px">${esc(t.bonus_hint)}</span>` : ""}
                    <button class="btn ${equipped ? "primary" : "secondary"}" data-title="${esc(t.id)}" ${unlocked ? "" : "disabled"} style="font-size:12px">
                      ${equipped ? "佩戴中 ✓" : unlocked ? "佩戴称号" : "未解锁"}
                    </button>
                  </div>`;
                })
                .join("")}</div>`
      }
    `;
  }

  private bindHandlers(): void {
    this.root.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((btn) => {
      btn.onclick = () => {
        this.tab = btn.dataset.tab as TabId;
        this.render();
      };
    });

    const themeBtn = document.getElementById("btn-theme");
    if (themeBtn) {
      themeBtn.onclick = () => {
        this.state.dark = !this.state.dark;
        document.body.classList.toggle("dark", this.state.dark);
        this.persist();
        this.render();
      };
    }

    const setBtn = document.getElementById("btn-settings");
    if (setBtn) {
      setBtn.onclick = () => {
        this.settingsOpen = !this.settingsOpen;
        this.render();
      };
    }

    const closeSet = document.getElementById("btn-close-settings");
    if (closeSet) {
      closeSet.onclick = () => {
        this.settingsOpen = false;
        this.render();
      };
    }

    const expBtn = document.getElementById("btn-export-save");
    if (expBtn) {
      expBtn.onclick = () => {
        const blob = new Blob([JSON.stringify(this.state, null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `travel-feiyu-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        this.showToast("已导出 JSON 存档备份！");
      };
    }

    const impBtn = document.getElementById("btn-import-save");
    if (impBtn) {
      impBtn.onclick = () => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = ".json,application/json";
        input.onchange = async () => {
          const f = input.files?.[0];
          if (!f) return;
          try {
            const parsed = JSON.parse(await f.text()) as AppState;
            if (parsed && parsed.home) {
              this.state = parsed;
              this.persist();
              this.showToast("存档导入成功！");
              this.render();
            }
          } catch {
            this.showToast("存档文件格式无效");
          }
        };
        input.click();
      };
    }

    const resetBtn = document.getElementById("btn-reset-save");
    if (resetBtn) {
      resetBtn.onclick = () => {
        if (!window.confirm("确定清空本地存档并重新开始吗？")) return;
        this.state = createInitialState(this.cat, this.nowSec());
        this.persist();
        this.settingsOpen = false;
        this.showToast("已重置存档");
        this.render();
      };
    }

    // Home handlers
    const dnBtn = document.getElementById("btn-day-night");
    if (dnBtn) {
      dnBtn.onclick = () => {
        this.night = !this.night;
        this.render();
      };
    }

    const harvBtn = document.getElementById("btn-harvest-all");
    if (harvBtn) {
      harvBtn.onclick = () => {
        const res = harvestCloverSlots(this.cat, this.state.home, null, this.nowSec());
        if (res.cloversGained <= 0) {
          this.showToast("三叶草还在悄悄长新芽，稍等几分钟吧～");
          return;
        }
        this.refreshTitles();
        this.persist();
        this.showToast(
          `收获 ${res.cloversGained} 🍀${res.fourLeafGained ? `（含 ${res.fourLeafGained} 株金四叶草！）` : ""}`
        );
        this.render();
      };
    }

    const decBtn = document.getElementById("btn-toggle-decorate");
    if (decBtn) {
      decBtn.onclick = () => {
        this.decorateOpen = !this.decorateOpen;
        this.wallPickerOpen = false;
        this.render();
      };
    }
    const closeDec = document.getElementById("btn-close-decorate");
    if (closeDec) closeDec.onclick = () => { this.decorateOpen = false; this.render(); };

    const wallBtn = document.getElementById("btn-toggle-wall");
    if (wallBtn) {
      wallBtn.onclick = () => {
        this.wallPickerOpen = !this.wallPickerOpen;
        this.decorateOpen = false;
        this.render();
      };
    }
    const closeWall = document.getElementById("btn-close-wall");
    if (closeWall) closeWall.onclick = () => { this.wallPickerOpen = false; this.render(); };

    const jumpBento = document.getElementById("btn-jump-bento");
    if (jumpBento) jumpBento.onclick = () => { this.tab = "depart"; this.render(); };

    const summonBtn = document.getElementById("btn-summon-visitor");
    if (summonBtn) {
      summonBtn.onclick = () => {
        const r = spawnVisitor(this.cat, this.state.home, null, this.nowSec());
        this.persist();
        this.showToast(r.msg);
        this.render();
      };
    }

    this.root.querySelectorAll<HTMLButtonElement>("[data-feed]").forEach((btn) => {
      btn.onclick = () => {
        const r = feedVisitor(this.cat, this.state.home, btn.dataset.feed || "");
        this.refreshTitles();
        this.persist();
        this.showToast(r.msg);
        this.render();
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>("[data-dslot]").forEach((btn) => {
      btn.onclick = () => {
        this.decorateSlot = btn.dataset.dslot as FurnitureSlot;
        this.render();
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>("[data-equip]").forEach((btn) => {
      btn.onclick = () => {
        const fid = btn.dataset.equip || "";
        if (!fid) {
          delete this.state.home.placed_furniture[this.decorateSlot];
          this.showToast(`已收起「${slotLabel(this.decorateSlot)}」`);
        } else {
          this.state.home.placed_furniture[this.decorateSlot] = fid;
          const item = furnitureById(this.cat, fid);
          this.showToast(`已摆好「${item?.name || fid}」！`);
        }
        this.persist();
        this.render();
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>("[data-wall-pc]").forEach((btn) => {
      btn.onclick = () => {
        this.state.home.wall_postcard_id = btn.dataset.wallPc || "";
        this.wallPickerOpen = false;
        this.persist();
        this.showToast("已更换墙面明信片！");
        this.render();
      };
    });

    // Depart handlers
    const jumpShopBag = document.getElementById("btn-jump-shop-bag");
    if (jumpShopBag) {
      jumpShopBag.onclick = () => {
        this.shopSub = "bag";
        this.tab = "shop";
        this.render();
      };
    }

    this.root.querySelectorAll<HTMLButtonElement>("[data-snack]").forEach((btn) => {
      btn.onclick = () => { this.selectedSnack = btn.dataset.snack || "fish_biscuits"; this.render(); };
    });
    this.root.querySelectorAll<HTMLButtonElement>("[data-charm]").forEach((btn) => {
      btn.onclick = () => { this.selectedCharm = btn.dataset.charm || ""; this.render(); };
    });
    this.root.querySelectorAll<HTMLButtonElement>("[data-dfilter]").forEach((btn) => {
      btn.onclick = () => {
        this.destFilter = btn.dataset.dfilter as "random" | DestKind;
        if (this.destFilter !== "random") {
          const first = this.cat.destinations.find((d) => d.kind === this.destFilter);
          this.selectedTargetId = first ? first.id : "";
        } else {
          this.selectedTargetId = "";
        }
        this.render();
      };
    });
    this.root.querySelectorAll<HTMLButtonElement>("[data-target]").forEach((btn) => {
      btn.onclick = () => { this.selectedTargetId = btn.dataset.target || ""; this.render(); };
    });
    this.root.querySelectorAll<HTMLButtonElement>("[data-dur]").forEach((btn) => {
      btn.onclick = () => { this.durationMin = Number(btn.dataset.dur || 15); this.render(); };
    });

    const departNow = document.getElementById("btn-depart-now");
    if (departNow) departNow.onclick = () => this.departTrip();

    const returnNow = document.getElementById("btn-return-now");
    if (returnNow) returnNow.onclick = () => this.completeActiveTrip();

    const saveBento = document.getElementById("btn-save-bento");
    if (saveBento) {
      saveBento.onclick = () => {
        this.state.home.table_bento = {
          enabled: true,
          snack_id: this.selectedSnack,
          charm_id: this.selectedCharm,
          duration_min: this.durationMin,
        };
        this.persist();
        this.showToast("已将当前便当摆上小屋木桌！");
        this.render();
      };
    }

    const clearBento = document.getElementById("btn-clear-bento");
    if (clearBento) {
      clearBento.onclick = () => {
        this.state.home.table_bento.enabled = false;
        this.persist();
        this.showToast("已清空桌边留粮");
        this.render();
      };
    }

    // Shop handlers
    const spinBtn = document.getElementById("btn-spin-lottery");
    if (spinBtn) {
      spinBtn.onclick = () => {
        const r = spinLottery(this.cat, this.state.home);
        this.lastLotteryText = r.msg;
        this.refreshTitles();
        this.persist();
        this.showToast(r.msg);
        this.render();
      };
    }
    this.root.querySelectorAll<HTMLButtonElement>("[data-shopsub]").forEach((btn) => {
      btn.onclick = () => { this.shopSub = btn.dataset.shopsub as "furniture" | "bag"; this.render(); };
    });
    this.root.querySelectorAll<HTMLButtonElement>("[data-buy-furn]").forEach((btn) => {
      btn.onclick = () => {
        const r = buyFurniture(this.cat, this.state.home, btn.dataset.buyFurn || "");
        this.refreshTitles();
        this.persist();
        this.showToast(r.msg);
        this.render();
      };
    });
    this.root.querySelectorAll<HTMLButtonElement>("[data-buy-bag]").forEach((btn) => {
      btn.onclick = () => {
        const r = buyBagItem(this.cat, this.state.home, btn.dataset.buyBag || "");
        this.persist();
        this.showToast(r.msg);
        this.render();
      };
    });
    this.root.querySelectorAll<HTMLButtonElement>("[data-jump-dec]").forEach((btn) => {
      btn.onclick = () => {
        this.decorateSlot = btn.dataset.jumpDec as FurnitureSlot;
        this.decorateOpen = true;
        this.tab = "home";
        this.render();
      };
    });

    // Postcard handlers
    this.root.querySelectorAll<HTMLButtonElement>("[data-pfilter]").forEach((btn) => {
      btn.onclick = () => {
        this.postcardFilter = btn.dataset.pfilter as "all" | "favorite" | DestKind;
        this.render();
      };
    });
    this.root.querySelectorAll<HTMLButtonElement>("[data-pc-fav]").forEach((btn) => {
      btn.onclick = () => {
        const card = this.state.postcards.find((p) => p.id === btn.dataset.pcFav);
        if (card) {
          card.favorite = !card.favorite;
          this.persist();
          this.render();
        }
      };
    });
    this.root.querySelectorAll<HTMLButtonElement>("[data-pc-wall]").forEach((btn) => {
      btn.onclick = () => {
        this.state.home.wall_postcard_id = btn.dataset.pcWall || "";
        this.persist();
        this.showToast("已将这张明信片挂上小屋墙面！");
        this.tab = "home";
        this.render();
      };
    });
    this.root.querySelectorAll<HTMLButtonElement>("[data-pc-del]").forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.pcDel || "";
        this.state.postcards = this.state.postcards.filter((p) => p.id !== id);
        this.persist();
        this.render();
      };
    });

    // Album handlers
    this.root.querySelectorAll<HTMLButtonElement>("[data-asub]").forEach((btn) => {
      btn.onclick = () => { this.albumSub = btn.dataset.asub as "stamps" | "pantry" | "titles"; this.render(); };
    });
    this.root.querySelectorAll<HTMLButtonElement>("[data-invite]").forEach((btn) => {
      btn.onclick = () => {
        const r = spawnVisitor(this.cat, this.state.home, btn.dataset.invite || null, this.nowSec());
        this.persist();
        this.showToast(r.msg);
        this.tab = "home";
        this.render();
      };
    });
    this.root.querySelectorAll<HTMLButtonElement>("[data-title]").forEach((btn) => {
      btn.onclick = () => {
        const tid = btn.dataset.title || "";
        this.state.home.equipped_title = this.state.home.equipped_title === tid ? "" : tid;
        this.persist();
        this.showToast(this.state.home.equipped_title ? "已佩戴新称号！" : "已卸下称号");
        this.render();
      };
    });
  }
}
