/* もちご ルールエンジン：盤・取り・コウ・着手禁止・日本ルール整地・詰碁ソルバー */
(function (root) {
  'use strict';
  const EMPTY = 0, BLACK = 1, WHITE = 2, EDGE = 3, PASS = -1;

  // Zobrist（局面ハッシュ）
  const ZT = {};
  function ztable(S) {
    if (ZT[S]) return ZT[S];
    let s = 2463534242;
    const a = new Uint32Array(S * 3);
    for (let i = 0; i < a.length; i++) { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; a[i] = s; }
    return (ZT[S] = a);
  }

  class Board {
    constructor(n) {
      this.n = n; const W = n + 2; this.W = W; this.S = W * W;
      const S = this.S;
      this.c = new Uint8Array(S); this.nx = new Int32Array(S); this.hd = new Int32Array(S);
      this.lib = new Int32Array(S); this.sz = new Int32Array(S);
      this.d = [1, -1, W, -W]; this.dg = [W + 1, W - 1, -W + 1, -W - 1];
      for (let i = 0; i < S; i++) { const x = i % W, y = (i / W) | 0; if (x === 0 || y === 0 || x === W - 1 || y === W - 1) this.c[i] = EDGE; }
      this.ko = -1; this.cap = [0, 0, 0]; this.hash = 0; this.z = ztable(S);
      this.empties = []; this.eidx = new Int32Array(S).fill(-1);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const p = this.pt(x, y); this.eidx[p] = this.empties.length; this.empties.push(p); }
      this.last = PASS; this.last2 = PASS; this.moves = 0;
    }
    pt(x, y) { return (y + 1) * this.W + x + 1; }
    px(p) { return p % this.W - 1; }
    py(p) { return ((p / this.W) | 0) - 1; }
    on(x, y) { return x >= 0 && y >= 0 && x < this.n && y < this.n; }
    clone() {
      const b = Object.create(Board.prototype);
      b.n = this.n; b.W = this.W; b.S = this.S; b.d = this.d; b.dg = this.dg; b.z = this.z;
      b.c = this.c.slice(); b.nx = this.nx.slice(); b.hd = this.hd.slice(); b.lib = this.lib.slice(); b.sz = this.sz.slice();
      b.empties = this.empties.slice(); b.eidx = this.eidx.slice();
      b.ko = this.ko; b.cap = this.cap.slice(); b.hash = this.hash; b.last = this.last; b.last2 = this.last2; b.moves = this.moves;
      return b;
    }
    _rmE(p) { const i = this.eidx[p], l = this.empties.pop(); if (l !== p) { this.empties[i] = l; this.eidx[l] = i; } this.eidx[p] = -1; }
    _addE(p) { this.eidx[p] = this.empties.length; this.empties.push(p); }
    isStone(p) { const v = this.c[p]; return v === BLACK || v === WHITE; }

    // 合法手か（コウ・自殺手を考慮）
    legal(p, col) {
      if (p === PASS) return true;
      const c = this.c, d = this.d, hd = this.hd, o = 3 - col;
      if (c[p] !== EMPTY || p === this.ko) return false;
      for (let i = 0; i < 4; i++) if (c[p + d[i]] === EMPTY) return true;
      for (let i = 0; i < 4; i++) {
        const q = p + d[i], cq = c[q];
        if (cq !== col && cq !== o) continue;
        const h = hd[q]; let k = 0;
        for (let j = 0; j < 4; j++) { const r = p + d[j]; if ((c[r] === col || c[r] === o) && hd[r] === h) k++; }
        if (cq === col) { if (this.lib[h] > k) return true; } else if (this.lib[h] === k) return true;
      }
      return false;
    }
    // 打つ（合法前提）。取った石の数を返す
    play(p, col) {
      this.last2 = this.last; this.last = p; this.moves++;
      if (p === PASS) { this.ko = -1; return 0; }
      const c = this.c, d = this.d, hd = this.hd, lib = this.lib, o = 3 - col;
      c[p] = col; hd[p] = p; this.nx[p] = p; this.sz[p] = 1; this._rmE(p); this.hash ^= this.z[p * 3 + col];
      let l = 0;
      for (let i = 0; i < 4; i++) { const q = p + d[i], cq = c[q]; if (cq === EMPTY) l++; else if (cq === BLACK || cq === WHITE) lib[hd[q]]--; }
      lib[p] = l;
      for (let i = 0; i < 4; i++) { const q = p + d[i]; if (c[q] === col && hd[q] !== hd[p]) this._merge(hd[p], hd[q]); }
      let captured = 0, capPt = -1;
      for (let i = 0; i < 4; i++) { const q = p + d[i]; if (c[q] === o && lib[hd[q]] === 0) { captured += this.sz[hd[q]]; capPt = q; this._remove(hd[q]); } }
      this.cap[col] += captured;
      const h = hd[p];
      this.ko = (captured === 1 && this.sz[h] === 1 && lib[h] === 1) ? capPt : -1;
      return captured;
    }
    _merge(a, b) {
      if (this.sz[a] < this.sz[b]) { const t = a; a = b; b = t; }
      const nx = this.nx, hd = this.hd; let s = b;
      do { hd[s] = a; s = nx[s]; } while (s !== b);
      const t = nx[a]; nx[a] = nx[b]; nx[b] = t;
      this.sz[a] += this.sz[b]; this.lib[a] += this.lib[b];
    }
    _remove(h) {
      const c = this.c, nx = this.nx, d = this.d, col = c[h]; let s = h;
      do { c[s] = EMPTY; this.hash ^= this.z[s * 3 + col]; this._addE(s); s = nx[s]; } while (s !== h);
      s = h;
      do { for (let i = 0; i < 4; i++) { const q = s + d[i]; if (c[q] === BLACK || c[q] === WHITE) this.lib[this.hd[q]]++; } s = nx[s]; } while (s !== h);
    }
    // 連の石と呼吸点（正確な値）
    group(p) {
      const h = this.hd[p], stones = [], libs = new Set(); let s = h;
      do { stones.push(s); for (let i = 0; i < 4; i++) { const q = s + this.d[i]; if (this.c[q] === EMPTY) libs.add(q); } s = this.nx[s]; } while (s !== h);
      return { stones, libs: [...libs], color: this.c[h] };
    }
    libCount(p, max) {
      const h = this.hd[p], d = this.d, c = this.c, seen = []; let s = h;
      do { for (let i = 0; i < 4; i++) { const q = s + d[i]; if (c[q] === EMPTY && seen.indexOf(q) < 0) { seen.push(q); if (seen.length >= max) return seen; } } s = this.nx[s]; } while (s !== h);
      return seen;
    }
    groups() {
      const seen = new Uint8Array(this.S), out = [];
      for (let y = 0; y < this.n; y++) for (let x = 0; x < this.n; x++) {
        const p = this.pt(x, y);
        if (!this.isStone(p) || seen[this.hd[p]]) continue;
        seen[this.hd[p]] = 1; out.push(this.group(p));
      }
      return out;
    }
    // 自分の目っぽい点（プレイアウトで埋めない）
    eyeish(p, col) {
      const c = this.c, d = this.d, dg = this.dg;
      for (let i = 0; i < 4; i++) { const v = c[p + d[i]]; if (v !== col && v !== EDGE) return false; }
      let bad = 0, edge = 0;
      for (let i = 0; i < 4; i++) { const v = c[p + dg[i]]; if (v === EDGE) edge = 1; else if (v === 3 - col) bad++; }
      return edge ? bad === 0 : bad < 2;
    }
    // 打った後の自分の連の呼吸点数（シミュレーション）
    libsAfter(p, col) { const b = this.clone(); b.play(p, col); return b.libCount(p, 3).length; }
    static from(rows) {
      const n = rows.length, b = new Board(n);
      rows.forEach((r, y) => { [...r.replace(/\s/g, '')].forEach((ch, x) => { if (ch === 'X') b.play(b.pt(x, y), BLACK); else if (ch === 'O') b.play(b.pt(x, y), WHITE); }); });
      b.cap = [0, 0, 0]; b.ko = -1; b.last = PASS; b.last2 = PASS; b.moves = 0;
      return b;
    }
    // 小さい図を n 路盤の左上に置く
    static fromPart(rows, n) {
      const pad = rows.map(r => r.replace(/\s/g, '').padEnd(n, '.'));
      while (pad.length < n) pad.push('.'.repeat(n));
      return Board.from(pad);
    }
  }

  // 日本ルールの整地：dead は死石の点の集合
  function scoreJP(b, dead, komi) {
    const n = b.n, c = b.c.slice(), pris = [0, b.cap[1], b.cap[2]];
    for (const p of dead || []) { if (c[p] === BLACK || c[p] === WHITE) { pris[3 - c[p]]++; c[p] = EMPTY; } }
    const own = new Int8Array(b.S), seen = new Uint8Array(b.S), terr = [0, 0, 0];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const p = b.pt(x, y);
      if (c[p] !== EMPTY || seen[p]) continue;
      const reg = [p], stack = [p]; seen[p] = 1; let border = 0;
      while (stack.length) {
        const q = stack.pop();
        for (const dd of b.d) {
          const r = q + dd, v = c[r];
          if (v === EMPTY && !seen[r]) { seen[r] = 1; reg.push(r); stack.push(r); }
          else if (v === BLACK) border |= 1; else if (v === WHITE) border |= 2;
        }
      }
      if (border === 1 || border === 2) { for (const q of reg) own[q] = border; terr[border] += reg.length; }
    }
    for (const p of dead || []) if (own[p] === 0 && b.isStone(p)) own[p] = 3 - b.c[p];
    const bt = terr[1] + pris[1], wt = terr[2] + pris[2] + komi;
    return { own, terr, pris, black: bt, white: wt, diff: bt - wt, komi };
  }

  // ===== 詰碁ソルバー =====
  // attacker が target の連を depth 手以内に取れるか（αβ・置換表）
  class Solver {
    constructor(opt) {
      this.att = opt.attacker; this.def = 3 - opt.attacker; this.targets = [].concat(opt.target); this.target = this.targets[0];
      this.mode = opt.mode || 'full'; this.ladder = !!opt.ladder; this.region = opt.region; this.maxNodes = opt.maxNodes || 400000;
      this.tt = new Map(); this.nodes = 0;
    }
    captured(b) { for (const t of this.targets) if (b.c[t] !== this.def) return true; return false; }
    minLibs(b) { let m = 99; for (const t of this.targets) if (b.c[t] === this.def) m = Math.min(m, b.libCount(t, 4).length); return m; }
    tgroups(b) { const st = [], lb = new Set(); for (const t of this.targets) { if (b.c[t] !== this.def) continue; const g = b.group(t); g.stones.forEach(s => st.push(s)); g.libs.forEach(l => lb.add(l)); } return { stones: st, libs: [...lb] }; }
    gen(b, col) {
      const out = [], R = this.region, c = b.c;
      if (this.mode === 'tactical') {
        const g = this.tgroups(b), near = new Set();
        for (const s of g.stones) {
          const sx = b.px(s), sy = b.py(s);
          for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
            if (Math.abs(dx) + Math.abs(dy) > 2 || !b.on(sx + dx, sy + dy)) continue;
            const q = b.pt(sx + dx, sy + dy); if (c[q] === EMPTY && R.has(q)) near.add(q);
          }
          for (const dd of b.d) { const q = s + dd; if (c[q] === this.att) { const L = b.libCount(q, 3); if (L.length <= 2) L.forEach(l => R.has(l) && near.add(l)); } }
        }
        const libs = new Set(g.libs);
        if (this.ladder) {
          const keep = new Set(g.libs.filter(l => R.has(l)));
          if (col === this.def) for (const q of near) for (const dd of b.d) { const r = q + dd; if (b.c[r] === this.att && b.libCount(r, 2).length === 1) keep.add(q); }
          near.clear(); keep.forEach(q => near.add(q));
        }
        for (const q of near) if (b.legal(q, col)) out.push([q, libs.has(q) ? 10 : 0]);
      } else {
        for (const q of R) if (c[q] === EMPTY && b.legal(q, col)) out.push([q, 0]);
        const libs = new Set(this.tgroups(b).libs);
        for (const m of out) if (libs.has(m[0])) m[1] += 10;
      }
      for (const m of out) { // 取れる手を優先
        for (const dd of b.d) { const q = m[0] + dd; if (c[q] === 3 - col && b.lib[b.hd[q]] <= 4 && b.libCount(q, 2).length === 1) { m[1] += 20; break; } }
      }
      out.sort((a, b2) => b2[1] - a[1]);
      const mv = out.map(m => m[0]);
      if (this.mode !== 'tactical' || (col === this.def && !this.ladder)) mv.push(PASS);
      return mv;
    }
    // 返り値：attacker が勝つなら true
    win(b, col, depth, passes) {
      if (this.captured(b)) return true;
      if (depth <= 0 || passes >= 2) return false;
      if (++this.nodes > this.maxNodes) throw new Error('budget');
      if (this.mode === 'tactical' && col === this.att && this.minLibs(b) > (this.ladder ? 2 : 3)) return false;
      const key = b.hash + ':' + b.ko + ':' + col + ':' + passes;
      const e = this.tt.get(key);
      if (e) { if (e.aw <= depth) return true; if (e.dl >= depth) return false; }
      const moves = this.gen(b, col);
      let res;
      if (col === this.att) {
        res = false;
        for (const m of moves) { const nb = b.clone(); nb.play(m, col); if (this.win(nb, this.def, depth - 1, m === PASS ? passes + 1 : 0)) { res = true; break; } }
      } else {
        res = true;
        for (const m of moves) { const nb = b.clone(); nb.play(m, col); if (!this.win(nb, this.att, depth - 1, m === PASS ? passes + 1 : 0)) { res = false; break; } }
      }
      const ent = e || { aw: 1e9, dl: -1 };
      if (res) ent.aw = Math.min(ent.aw, depth); else ent.dl = Math.max(ent.dl, depth);
      this.tt.set(key, ent);
      return res;
    }
    // 最短で取れる手数（取れなければ Infinity）
    minDepth(b, col, maxD) {
      for (let d = 1; d <= maxD; d++) if (this.win(b, col, d, 0)) return d;
      return Infinity;
    }
  }

  // 問題の盤・ソルバーの用意
  function problemSetup(pr) {
    const b = Board.fromPart(pr.rows, pr.size || 9);
    const region = new Set();
    if (pr.pts) pr.pts.forEach(q => region.add(b.pt(q[0], q[1])));
    else { const R = pr.region || [0, 0, pr.rows[0].replace(/\s/g, '').length - 1, pr.rows.length - 1];
      for (let y = R[1]; y <= R[3]; y++) for (let x = R[0]; x <= R[2]; x++) region.add(b.pt(x, y)); }
    const user = BLACK;
    const attacker = (pr.goal === 'capture' || pr.goal === 'kill') ? user : 3 - user;
    const tg = Array.isArray(pr.target[0]) ? pr.target : [pr.target];
    const solver = new Solver({ attacker, target: tg.map(t => b.pt(t[0], t[1])), region, mode: pr.mode || 'full', ladder: pr.ladder, maxNodes: pr.maxNodes });
    return { b, region, solver, user, attacker };
  }
  // ユーザー（黒）が手を打ったあと、黒が勝ちのままか
  function userWins(env, b, depth) {
    const s = env.solver, opp = 3 - env.user;
    if (env.attacker === env.user) return s.win(b, opp, depth, 0);
    return !s.win(b, opp, depth, 0);
  }
  // 正解の初手を全部求める（検証用）
  function correctMoves(pr) {
    const env = problemSetup(pr), out = [];
    for (const p of env.region) {
      if (!env.b.legal(p, env.user)) continue;
      env.solver.nodes = 0;
      const nb = env.b.clone(); nb.play(p, env.user);
      let ok = false; try { ok = userWins(env, nb, pr.depth - 1); } catch (e) { ok = false; }
      if (ok) out.push([env.b.px(p), env.b.py(p)]);
    }
    return out;
  }
  // 相手（白）の応手を選ぶ
  function opponentReply(env, b, depth) {
    const s = env.solver, opp = 3 - env.user, u = env.user;
    const moves = s.gen(b, opp).filter(m => m !== PASS);
    if (!moves.length) return PASS;
    if (env.attacker === u) { // 白は守る側：いちばん長く粘る手（失敗手なら逃げ切る手）
      let best = moves[0], bestD = -1;
      for (const m of moves) {
        const nb = b.clone(); nb.play(m, opp);
        if (s.captured(nb)) continue;
        const d = s.minDepth(nb, u, depth);
        if (d > bestD) { bestD = d; best = m; }
        if (d === Infinity) break;
      }
      return best;
    }
    // 白は攻める側：最短で取れる手。なければ黒の正解が少ない（厳しい）手
    let best = null, bestD = Infinity;
    for (const m of moves) {
      const nb = b.clone(); nb.play(m, opp);
      if (s.captured(nb)) return m;
    }
    for (const m of moves) {
      const nb = b.clone(); nb.play(m, opp);
      for (let d = 1; d < depth && d < bestD; d++) if (s.win(nb, u, d, 0)) { if (d < bestD) { bestD = d; best = m; } break; }
    }
    if (best !== null) return best;
    let tough = moves[0], fewest = 1e9;
    for (const m of moves) {
      const nb = b.clone(); nb.play(m, opp);
      let ok = 0;
      for (const r of s.gen(nb, u)) { const nb2 = nb.clone(); nb2.play(r, u); if (!s.win(nb2, opp, depth - 2, r === PASS ? 1 : 0)) ok++; }
      if (ok > 0 && ok < fewest) { fewest = ok; tough = m; }
    }
    return tough;
  }

  root.Go = { EMPTY, BLACK, WHITE, EDGE, PASS, Board, scoreJP, Solver, problemSetup, userWins, correctMoves, opponentReply };
  if (typeof module !== 'undefined') module.exports = root.Go;
})(typeof window !== 'undefined' ? window : globalThis);
