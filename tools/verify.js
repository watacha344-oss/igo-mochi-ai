// 詰碁の正解を全探索で確認する： node tools/verify.js
const Go = require('../js/engine.js');
const { PROBLEMS } = require('../js/problems.js');
let bad = 0;
for (const pr of PROBLEMS) {
  const t = Date.now();
  let res;
  try { res = Go.correctMoves(pr); } catch (e) { res = 'ERR ' + e.message; }
  const ok = Array.isArray(res) && res.length >= 1;
  if (!ok) bad++;
  console.log(pr.id.padEnd(4), pr.title.padEnd(14), JSON.stringify(res), (Date.now() - t) + 'ms');
}
console.log(bad ? `NG ${bad}` : 'all problems have a solution');
