import "./styles.css";
import { TravelCatalog } from "./engine/catalog";
import { TravelFeiyuApp } from "./ui/App";

async function bootstrap(): Promise<void> {
  const root = document.getElementById("app");
  if (!root) return;
  root.innerHTML = `<div style="padding:32px;text-align:center;color:#6e675e">正在打开旅行肥鱼手账…</div>`;
  try {
    const res = await fetch("./assets/travel/data/travel_catalog.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const catalog = (await res.json()) as TravelCatalog;
    new TravelFeiyuApp(root, catalog);
  } catch (err) {
    root.innerHTML = `<div style="padding:24px;color:#b94a48">加载旅行词库失败：${String(err)}</div>`;
  }
}

bootstrap();
