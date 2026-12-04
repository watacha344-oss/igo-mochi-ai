global.window = globalThis;
require('../js/engine.js'); require('../js/ai.js');
const { Board, BLACK, WHITE, PASS } = Go;
(async () => {
  for (const n of [9, 13]) {
    const b = new Board(n); let col = BLACK, t0 = Date.now(), passes = 0, mv = 0;
    const lvl = n === 9 ? 4 : 2;
    while (passes < 2 && mv < 200) {
      const r = await AI.think(b, col, { level: lvl, komi: 6.5, lastPass: passes > 0 });
      if (r.resign) { console.log('resign', col); break; }
      b.play(r.move, col); passes = r.move === PASS ? passes + 1 : 0; col = 3 - col; mv++;
    }
    const sims = AI.LEVELS[lvl - 1].sims;
    console.log(`${n}路 level${lvl}: ${mv}手 ${(Date.now() - t0) / mv | 0}ms/手`);
    for (let y = 0; y < n; y++) { let r = ''; for (let x = 0; x < n; x++) { const v = b.c[b.pt(x, y)]; r += v == 1 ? 'X' : v == 2 ? 'O' : '.'; } console.log(r); }
    const ed = await AI.estimateDead(b, col, 6.5);
    const s = Go.scoreJP(b, ed.dead, 6.5);
    console.log('dead', ed.dead.length, 'B', s.black, 'W', s.white, 'terr', s.terr, 'pris', s.pris);
  }
  // 速度
  const b = new Board(9); const t = new AI.MCTS(b, BLACK, 6.5); const t1 = Date.now(); await t.run(3000); console.log('9路 10000回', Date.now() - t1, 'ms', t.ranked().slice(0, 3).map(r => [b.px(r.m), b.py(r.m), r.v, r.wr.toFixed(2)]));
})();
