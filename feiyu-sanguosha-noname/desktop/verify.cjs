/* GPL-3.0-only. Smoke validation uses the retained real workshop general. */
exports.attach = async (win, output, profileRoot) => {
  process.env.FEIYU_VERIFY_CASE = 'match';
  process.env.FEIYU_VERIFY_GENERAL = 'feiyu_yjcm_weicaozhang';
  return require('./verify-roster.cjs').attach(win, output, profileRoot);
};
