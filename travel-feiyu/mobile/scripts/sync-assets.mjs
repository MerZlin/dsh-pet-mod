import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const mobileRoot = path.resolve(here, "..");
const modRes = path.resolve(mobileRoot, "..", "mod", "fun.travel", "resources");
const targetRoot = path.join(mobileRoot, "public", "assets", "travel");

if (!fs.existsSync(modRes)) {
  console.error(`Missing fun.travel resources at: ${modRes}`);
  process.exit(1);
}

fs.rmSync(targetRoot, { recursive: true, force: true });
fs.mkdirSync(targetRoot, { recursive: true });

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copyDir(s, d);
    } else if (entry.isFile()) {
      fs.copyFileSync(s, d);
    }
  }
}

copyDir(path.join(modRes, "data"), path.join(targetRoot, "data"));
copyDir(path.join(modRes, "images"), path.join(targetRoot, "images"));

let count = 0;
let bytes = 0;
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.isFile()) {
      count += 1;
      bytes += fs.statSync(p).size;
    }
  }
}
walk(targetRoot);
console.log(`Synced travel assets: ${count} files (${(bytes / 1024 / 1024).toFixed(2)} MiB)`);
