import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const mobileRoot = path.resolve(here, "..");
const travelRoot = path.join(mobileRoot, "public", "assets", "travel");
const spritesRoot = path.join(mobileRoot, "public", "assets", "sprites");

test("travel_catalog.json v2.2.0 and all WebP assets exist after sync", () => {
  const catPath = path.join(travelRoot, "data", "travel_catalog.json");
  assert.ok(fs.existsSync(catPath), "travel_catalog.json must exist");
  const cat = JSON.parse(fs.readFileSync(catPath, "utf-8"));
  assert.equal(cat.schema, 2);
  assert.equal(cat.destinations.length, 30);
  assert.equal(cat.furniture_items.length, 37);
  assert.equal(cat.visitors.length, 10);
  assert.equal(cat.titles.length, 12);

  const rels = new Set([
    "images/market/awning.webp", "images/market/pack.webp", "images/market/shelf.webp",
    "images/room/room_day.webp",
    "images/room/room_night.webp",
  ]);
  for (const d of cat.destinations) rels.add(d.image_rel);
  for (const f of cat.furniture_items) if (f.image_rel) rels.add(f.image_rel);
  for (const v of cat.visitors) if (v.sprite_rel) rels.add(v.sprite_rel);
  for (const b of cat.bag_items) { assert.ok(b.image_rel, b.id); rels.add(b.image_rel); }

  assert.ok(rels.size >= 75, `expected >=75 unique WebP refs, got ${rels.size}`);
  for (const rel of rels) {
    const full = path.join(travelRoot, rel);
    assert.ok(fs.existsSync(full), `missing image asset: ${rel}`);
    assert.ok(fs.statSync(full).size > 200, `empty image asset: ${rel}`);
  }
});

test("mobile spritesheet manifest and all WebP sheets exist", () => {
  const mPath = path.join(spritesRoot, "manifest.json");
  assert.ok(fs.existsSync(mPath), "sprites/manifest.json must exist");
  const manifest = JSON.parse(fs.readFileSync(mPath, "utf-8"));
  assert.ok(Array.isArray(manifest.clips) && manifest.clips.length >= 18);
  for (const clip of manifest.clips) {
    const sp = path.join(spritesRoot, clip.file);
    assert.ok(fs.existsSync(sp), `missing spritesheet: ${clip.file}`);
    assert.ok(fs.statSync(sp).size > 10_000, `spritesheet too small: ${clip.file}`);
  }
});
