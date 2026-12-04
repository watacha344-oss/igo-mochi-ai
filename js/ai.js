/* もちご AI：モンテカルロ木探索（UCT＋RAVE）。端末内で動き、サーバー不要 */
(function (root) {
  'use strict';
  const Go = root.Go;
  const { EMPTY, BLACK, WHITE, PASS } = Go;

  // プレイアウトの1手
  function policyMove(b, col) {
    const lm = b.last, c = b.c, d = b.d;
    if (lm >= 0 && Math.random() < 0.9) {
      // 直前の手で相手連がアタリ → 取る / 自分の連がアタリ → 逃げる
      for (let i = 0; i < 4; i++) {
        const q = lm + d[i];
        if (c[q] === col && b.lib[b.hd[q]] <= 3) {
          const L = b.libCount(q, 2);
          if (L.length === 1 && b.legal(L[0], col) && Math.random() < 0.6 && b.libsAfter(L[0], col) >= 2) return L[0];
        }
      }
      if (c[lm] === 3 - col) {
        const L = b.libCount(lm, 2);
        if (L.length === 1 && b.legal(L[0], col)) return L[0];
      }
    }
    const E = b.empties, n = E.length;
    if (!n) return PASS;
    const s = (Math.random() * n) | 0;
    for (let i = 0; i < n; i++) {
      const p = E[(s + i) % n];
      if (b.eyeish(p, col) || !b.legal(p, col)) continue;
      // 大きな連の自殺アタリを避ける
      if (b.lib[p] === 0 && Math.random() < 0.8) {
        let big = false;
        for (let k = 0; k < 4; k++) { const q = p + d[k]; if (c[q] === col && b.sz[b.hd[q]] >= 2) big = true; }
        if (big && b.libsAfter(p, col) === 1) continue;
      }
      return p;
    }
    return PASS;
  }

  function playout(b, col, seq, maxMoves) {
    let passes = 0, mv = 0;
    while (passes < 2 && mv < maxMoves) {
      const p = policyMove(b, col);
      b.play(p, col); seq.push(p, col);
      passes = p === PASS ? passes + 1 : 0; col = 3 - col; mv++;
    }
  }
  // 面積計算（プレイアウト終局用）
  function areaOwner(b, out) {
    const n = b.n, c = b.c, d = b.d; let s = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const p = b.pt(x, y); let o = c[p];
      if (o === EMPTY) { let bb = 0, ww = 0; for (let i = 0; i < 4; i++) { const v = c[p + d[i]]; if (v === BLACK) bb++; else if (v === WHITE) ww++; } o = bb && !ww ? BLACK : ww && !bb ? WHITE : 0; }
      if (out) out[p] += o === BLACK ? 1 : o === WHITE ? -1 : 0;
      s += o === BLACK ? 1 : o === WHITE ? -1 : 0;
    }
    return s;
  }

  function Node(m, col) { this.m = m; this.col = col; this.n = 0; this.w = 0; this.rn = 0; this.rw = 0; this.kids = null; }

  class MCTS {
    constructor(board, toMove, komi) {
      this.b = board; this.col = toMove; this.komi = komi;
      this.root = new Node(PASS, 3 - toMove); this.own = new Float64Array(board.S); this.sims = 0;
      this.mark = new Uint8Array(board.S);
    }
    expand(node, b, col) {
      const kids = [], c = b.c, d = b.d, empties = b.empties, lm = b.last;
      for (const p of empties) {
        if (b.eyeish(p, col) || !b.legal(p, col)) continue;
        const k = new Node(p, col);
        let pw = 5, pn = 10;
        // 優先度：取る手・アタリから逃げる手・直前の手の近く／1線は低め
        for (let i = 0; i < 4; i++) { const q = p + d[i]; if (c[q] === 3 - col && b.libCount(q, 2).length === 1) { pw += 6; pn += 6; } if (c[q] === col && b.libCount(q, 2).length === 1) { pw += 3; pn += 4; } }
        const x = b.px(p), y = b.py(p), e = Math.min(x, y, b.n - 1 - x, b.n - 1 - y);
        if (e === 0 && b.n > 5) { pn += 6; }
        if (lm >= 0) { const dx = Math.abs(b.px(lm) - x), dy = Math.abs(b.py(lm) - y); if (dx + dy <= 2) { pw += 1; pn += 1; } }
        k.n = pn; k.w = pw; k.pn = pn; k.pw = pw;
        kids.push(k);
      }
      node.kids = kids;
    }
    select(node) {
      let best = null, bv = -1;
      const lnN = Math.log(node.n + 1);
      for (const k of node.kids) {
        const q = k.w / k.n, r = k.rn ? k.rw / k.rn : q;
        const beta = k.rn / (k.rn + k.n + k.rn * k.n / 3000 + 1e-9);
        const v = (1 - beta) * q + beta * r + 0.2 * Math.sqrt(lnN / k.n);
        if (v > bv) { bv = v; best = k; }
      }
      return best;
    }
    simulate() {
      const b = this.b.clone(); let node = this.root, col = this.col;
      const path = [node], seq = [];
      while (node.kids) {
        if (!node.kids.length) break;
        const k = this.select(node); b.play(k.m, col); seq.push(k.m, col); node = k; path.push(node); col = 3 - col;
      }
      if (!node.kids && node.n >= 2 - (node === this.root ? 2 : 0)) {
        this.expand(node, b, col);
        if (node.kids.length) { const k = this.select(node); b.play(k.m, col); seq.push(k.m, col); node = k; path.push(k); col = 3 - col; }
      }
      const start = seq.length;
      playout(b, col, seq, b.n * b.n * 3);
      void start;
      const score = areaOwner(b, this.own) - this.komi;
      const winner = score > 0 ? BLACK : WHITE;
      // 更新（RAVE：その局面以降に同じ色で最初に打たれた点）
      const mark = this.mark;
      for (let i = 0; i < path.length; i++) {
        const nd = path[i]; nd.n++; if (nd.col === winner) nd.w++;
        if (!nd.kids) continue;
        mark.fill(0);
        for (let j = i * 2; j < seq.length; j += 2) { const p = seq[j]; if (p >= 0 && !mark[p]) mark[p] = seq[j + 1]; }
        for (const k of nd.kids) if (mark[k.m] === k.col) { k.rn++; if (k.col === winner) k.rw++; }
      }
      this.sims++;
    }
    // 時間を分けて実行（画面を止めない）
    run(sims, onProgress) {
      return new Promise(res => {
        const step = () => {
          const t = performance.now();
          while (this.sims < sims && performance.now() - t < 14) this.simulate();
          if (onProgress) onProgress(this.sims / sims);
          if (this.sims >= sims) res(this); else setTimeout(step, 0);
        };
        step();
      });
    }
    ranked() {
      return (this.root.kids || []).map(k => ({ m: k.m, v: k.n - k.pn, wr: k.n > k.pn ? (k.w - k.pw) / (k.n - k.pn) : 0.5 })).sort((a, b) => b.v - a.v);
    }
    ownership() { const o = new Float64Array(this.b.S); for (let i = 0; i < o.length; i++) o[i] = this.own[i] / Math.max(1, this.sims); return o; }
    winrate() { const r = this.ranked(); return r.length ? r[0].wr : 0.5; }
  }

  // 強さ：探索回数・手の選び方のゆらぎ・うっかり率
  const LEVELS = [
    { id: 1, name: 'ひよこもち', rank: '25級くらい', sims: 120, temp: 1.6, slip: 0.35 },
    { id: 2, name: 'おだんご', rank: '20級くらい', sims: 400, temp: 1.0, slip: 0.18 },
    { id: 3, name: 'さくらもち', rank: '15級くらい', sims: 1500, temp: 0.5, slip: 0.07 },
    { id: 4, name: 'かしわもち', rank: '10級くらい', sims: 2500, temp: 0.2, slip: 0.02 },
    { id: 5, name: 'だいふく名人', rank: 'いちばん強い', sims: 6000, temp: 0, slip: 0 }
  ];

  async function think(board, col, opt) {
    const lv = LEVELS[(opt.level || 1) - 1], komi = col === BLACK ? opt.komi : opt.komi; // komi は常に白への加点
    const scale = board.n >= 13 ? 0.45 : board.n <= 7 ? 1.4 : 1;
    const t = new MCTS(board, col, komi);
    await t.run(Math.max(60, Math.round(lv.sims * scale)), opt.onProgress);
    const r = t.ranked(), own = t.ownership();
    const myWr = r.length ? (col === BLACK ? r[0].wr : r[0].wr) : 0.5;
    // パス判断：空点がすべて決着していたら
    const sgn = col === BLACK ? 1 : -1, c = board.c, d = board.d;
    const urgent = p => { for (let i = 0; i < 4; i++) { const q = p + d[i]; if ((c[q] === BLACK || c[q] === WHITE) && board.libCount(q, 2).length === 1) return true; } return false; };
    // 日本ルール：自分の地の中や、決着した相手の地に打つのは損なので打たない
    const useful = r.filter(x => { const o = own[x.m] * sgn; return (o < 0.8 && o > -0.85) || urgent(x.m); });
    const res = { move: PASS, wr: myWr, own, ranked: r, resign: false };
    if (!useful.length || board.moves > board.n * board.n * 2) return res;
    if (opt.lastPass && useful.every(x => Math.abs(own[x.m]) > 0.5 && !urgent(x.m))) return res;
    if (myWr < 0.04 && board.moves > board.n * board.n * 0.4 && t.sims >= 300) { res.resign = true; return res; }
    // 手を選ぶ
    let pick = useful[0];
    if (lv.temp > 0 && useful.length > 1) {
      const top = useful.slice(0, 8).filter(x => x.v > 0);
      if (!top.length) top.push(useful[0]);
      if (Math.random() < lv.slip && top.length > 2) pick = top[1 + ((Math.random() * (top.length - 1)) | 0)];
      else {
        const ws = top.map(x => Math.pow(x.v + 1, 1 / lv.temp)), sum = ws.reduce((a, b) => a + b, 0);
        let u = Math.random() * sum; for (let i = 0; i < top.length; i++) { u -= ws[i]; if (u <= 0) { pick = top[i]; break; } }
      }
    }
    res.move = pick.m;
    return res;
  }

  // 終局時の死石推定
  async function estimateDead(board, toMove, komi) {
    const t = new MCTS(board, toMove, komi);
    // 木は使わずプレイアウトだけ
    const N = board.n >= 13 ? 500 : 800;
    await new Promise(res => {
      let i = 0;
      const step = () => {
        const t0 = performance.now();
        while (i < N && performance.now() - t0 < 14) {
          const b = board.clone(); playout(b, (i % 2) ? toMove : 3 - toMove, [], board.n * board.n * 3); areaOwner(b, t.own); i++;
        }
        if (i >= N) res(); else setTimeout(step, 0);
      };
      step();
    });
    t.sims = N;
    const own = t.ownership(), dead = [];
    for (const g of board.groups()) {
      let s = 0; for (const p of g.stones) s += own[p];
      s /= g.stones.length;
      if ((g.color === BLACK && s < -0.3) || (g.color === WHITE && s > 0.3)) g.stones.forEach(p => dead.push(p));
    }
    return { dead, own };
  }

  // 学習用：取りあいっこ（先に取ったら勝ち）の簡単なAI
  function captureGameMove(b, col) {
    const moves = b.empties.filter(p => b.legal(p, col));
    if (!moves.length) return PASS;
    const opp = 3 - col, c = b.c, d = b.d;
    for (const p of moves) for (let i = 0; i < 4; i++) { const q = p + d[i]; if (c[q] === opp && b.libCount(q, 2).length === 1) return p; }
    for (const g of b.groups()) if (g.color === col && g.libs.length === 1) { const p = g.libs[0]; if (b.legal(p, col) && b.libsAfter(p, col) >= 2) return p; }
    const safe = moves.filter(p => b.libsAfter(p, col) >= 2);
    const pool = safe.length ? safe : moves;
    const atk = pool.filter(p => { for (let i = 0; i < 4; i++) { const q = p + d[i]; if (c[q] === opp && b.libCount(q, 3).length === 2) return true; } return false; });
    const pick = (atk.length && Math.random() < 0.55) ? atk : pool;
    return pick[(Math.random() * pick.length) | 0];
  }

  root.AI = { think, estimateDead, captureGameMove, LEVELS, MCTS };
})(typeof window !== 'undefined' ? window : globalThis);
