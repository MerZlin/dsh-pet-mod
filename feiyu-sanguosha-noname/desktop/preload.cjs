/* GPL-3.0-only. Stable paths for the upstream desktop file/extension APIs. */
const path = require('node:path');
const { createRequire } = require('node:module');
const appRoot = path.resolve(__dirname, '..');
window.__dirname = appRoot;
window.require = createRequire(path.join(appRoot, 'package.json'));
window.process = process;
if (process.argv.includes('--feiyu-verify')) {
  // Full-pack startup exceeds Chromium's default resource timing buffer.
  if (['audit', 'chibi-audit', 'fuqin-ui'].includes(process.env.FEIYU_VERIFY_CASE)) performance.setResourceTimingBufferSize(10000);
  // Only the separate automated verification profile acknowledges these startup notices.
  window.confirm = message => String(message).includes('GPLv3');
  window.alert = message => console.error('[FEIYU_DIALOG] ' + message);
}
