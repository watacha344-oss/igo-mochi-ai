/* もちご 盤面の描画（SVG）：もちの合体・表情・取られる演出・陣地・息のあわ */
(function (root) {
  'use strict';
  const { BLACK, WHITE, EMPTY } = root.Go;
  const C = 40; // 1マスの大きさ（viewBox 単位）
  const KAN = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三'];
  const f = v => Math.round(v * 10) / 10;

  function face(cx, cy, col, mood, r) {
    const ink = col === BLACK ? '#fff7ef' : '#4a2f2a', k = r / (C * 0.46);
    const ex = 0.17 * C * k, ey = cy - 0.02 * C * k, s = 0.05 * C * k, out = [];
    const cheek = col === BLACK ? '#c76a7f' : '#f6a5b6';
    out.push(`<ellipse cx="${f(cx - 0.28 * C * k)}" cy="${f(cy + 0.1 * C * k)}" rx="${f(0.08 * C * k)}" ry="${f(0.05 * C * k)}" fill="${cheek}" opacity=".75"/>`);
    out.push(`<ellipse cx="${f(cx + 0.28 * C * k)}" cy="${f(cy + 0.1 * C * k)}" rx="${f(0.08 * C * k)}" ry="${f(0.05 * C * k)}" fill="${cheek}" opacity=".75"/>`);
    const st = `stroke="${ink}" stroke-width="${f(0.045 * C * k)}" stroke-linecap="round" fill="none"`;
    if (mood === 'atari') {
      out.push(`<path d="M${f(cx - ex - s)} ${f(ey - s)}l${f(s * 1.4)} ${f(s)}l${f(-s * 1.4)} ${f(s)}M${f(cx + ex + s)} ${f(ey - s)}l${f(-s * 1.4)} ${f(s)}l${f(s * 1.4)} ${f(s)}" ${st}/>`);
      out.push(`<path d="M${f(cx - 0.09 * C * k)} ${f(cy + 0.16 * C * k)}q${f(0.045 * C * k)} ${f(-0.05 * C * k)} ${f(0.09 * C * k)} 0t${f(0.09 * C * k)} 0" ${st}/>`);
      out.push(`<path d="M${f(cx + 0.32 * C * k)} ${f(cy - 0.34 * C * k)}q${f(0.07 * C * k)} ${f(0.1 * C * k)} 0 ${f(0.15 * C * k)}q${f(-0.07 * C * k)} ${f(-0.05 * C * k)} 0 ${f(-0.15 * C * k)}z" fill="#8fd3f4" stroke="#4a9fca" stroke-width="${f(0.02 * C * k)}"/>`);
    } else if (mood === 'dead') {
      out.push(`<path d="M${f(cx - ex - s)} ${f(ey - s)}l${f(2 * s)} ${f(2 * s)}m0 ${f(-2 * s)}l${f(-2 * s)} ${f(2 * s)}M${f(cx + ex - s)} ${f(ey - s)}l${f(2 * s)} ${f(2 * s)}m0 ${f(-2 * s)}l${f(-2 * s)} ${f(2 * s)}" ${st}/>`);
      out.push(`<path d="M${f(cx - 0.07 * C * k)} ${f(cy + 0.17 * C * k)}h${f(0.14 * C * k)}" ${st}/>`);
    } else if (mood === 'bye') {
      out.push(`<path d="M${f(cx - ex - s)} ${f(ey + s * 0.4)}q${f(s)} ${f(-s * 1.6)} ${f(2 * s)} 0M${f(cx + ex - s)} ${f(ey + s * 0.4)}q${f(s)} ${f(-s * 1.6)} ${f(2 * s)} 0" ${st}/>`);
      out.push(`<ellipse cx="${f(cx)}" cy="${f(cy + 0.15 * C * k)}" rx="${f(0.05 * C * k)}" ry="${f(0.06 * C * k)}" fill="${ink}"/>`);
    } else {
      out.push(`<circle cx="${f(cx - ex)}" cy="${f(ey)}" r="${f(s)}" fill="${ink}"/><circle cx="${f(cx + ex)}" cy="${f(ey)}" r="${f(s)}" fill="${ink}"/>`);
      if (mood === 'happy') out.push(`<path d="M${f(cx - 0.1 * C * k)} ${f(cy + 0.12 * C * k)}q${f(0.05 * C * k)} ${f(0.08 * C * k)} ${f(0.1 * C * k)} 0q${f(0.05 * C * k)} ${f(0.08 * C * k)} ${f(0.1 * C * k)} 0" ${st}/>`);
      else out.push(`<path d="M${f(cx - 0.06 * C * k)} ${f(cy + 0.15 * C * k)}q${f(0.06 * C * k)} ${f(0.04 * C * k)} ${f(0.12 * C * k)} 0" ${st}/>`);
    }
    return out.join('');
  }
  const R = 0.44 * C, RY = R * 0.9; // もちの半径（となりの別の石とは少しすき間が空く大きさ）
  // 連の形：もち（楕円）＋くびれた「のび」＋L字の内側を丸める「水かき」＋2×2の中央
  function groupShapes(b, stones, inView, X, Y, dy) {
    const set = new Set(stones), has = p => set.has(p) && inView(p), out = [];
    const nk = 0.62, st = 0.35, e = 0.92; // くびれの太さ・のびの始まり位置・はじの太さ
    for (const p of stones) {
      if (!inView(p)) continue;
      const cx = X(b.px(p)), cy = Y(b.py(p)) + dy;
      out.push(`<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(R)}" ry="${f(RY)}"/>`);
      if (has(p + 1)) { // 右へのび
        const a = cx + st * R, z = cx + C - st * R, m = cx + C / 2;
        out.push(`<path d="M${f(a)} ${f(cy - e * RY)}Q${f(m)} ${f(cy - nk * RY)} ${f(z)} ${f(cy - e * RY)}L${f(z)} ${f(cy + e * RY)}Q${f(m)} ${f(cy + nk * RY)} ${f(a)} ${f(cy + e * RY)}Z"/>`);
      }
      if (has(p + b.W)) { // 下へのび
        const a = cy + st * RY, z = cy + C - st * RY, m = cy + C / 2;
        out.push(`<path d="M${f(cx - e * R)} ${f(a)}Q${f(cx - nk * R)} ${f(m)} ${f(cx - e * R)} ${f(z)}L${f(cx + e * R)} ${f(z)}Q${f(cx + nk * R)} ${f(m)} ${f(cx + e * R)} ${f(a)}Z"/>`);
      }
      if (has(p + 1) && has(p + b.W) && has(p + b.W + 1)) out.push(`<rect x="${f(cx)}" y="${f(cy)}" width="${f(C)}" height="${f(C)}"/>`);
      // L字の内側：横どなりとたてどなりが両方なかまで、ななめが空いているとき
      for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        if (!has(p + sx) || !has(p + sy * b.W) || has(p + sx + sy * b.W)) continue;
        const P = (u, v) => `${f(cx + sx * u)} ${f(cy + sy * v)}`;
        out.push(`<path d="M${P(0, 0)}L${P(0.66 * C, 0.74 * RY)}Q${P(0.84 * R, 0.84 * RY)} ${P(0.74 * R, 0.66 * C)}Z"/>`);
      }
    }
    return out.join('');
  }
  // もち1個（単体・取られる演出・ゴースト用）
  function mochi(cx, cy, col, mood, extra) {
    const r = R;
    return `<g ${extra || ''}><ellipse cx="${f(cx)}" cy="${f(cy + 0.03 * C)}" rx="${f(r)}" ry="${f(r * 0.9)}" class="mo-o"/>` +
      `<ellipse cx="${f(cx)}" cy="${f(cy + 0.03 * C)}" rx="${f(r)}" ry="${f(r * 0.9)}" class="${col === BLACK ? 'mo-b' : 'mo-w'}"/>` +
      `<ellipse cx="${f(cx - 0.15 * C)}" cy="${f(cy - 0.2 * C)}" rx="${f(0.13 * C)}" ry="${f(0.07 * C)}" class="mo-hl" transform="rotate(-20 ${f(cx - 0.15 * C)} ${f(cy - 0.2 * C)})"/>` +
      face(cx, cy + 0.03 * C, col, mood, r) + '</g>';
  }

  function create(el, opt) {
    opt = opt || {};
    let geo = null, last = null;
    el.classList.add('bv');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('role', 'img');
    el.appendChild(svg);
    const toPt = ev => {
      if (!geo) return null;
      const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
      const m = svg.getScreenCTM(); if (!m) return null;
      const q = pt.matrixTransform(m.inverse());
      const x = Math.round((q.x - geo.ox) / C) + geo.x0, y = Math.round((q.y - geo.oy) / C) + geo.y0;
      if (x < geo.x0 || y < geo.y0 || x > geo.x1 || y > geo.y1) return null;
      return [x, y];
    };
    svg.addEventListener('pointerup', ev => { const p = toPt(ev); if (p && opt.onTap) opt.onTap(p[0], p[1]); });
    svg.addEventListener('pointermove', ev => { if (ev.pointerType !== 'mouse') return; const p = toPt(ev); if (opt.onHover) opt.onHover(p); });
    svg.addEventListener('pointerleave', () => opt.onHover && opt.onHover(null));

    function render(st) {
      last = st;
      const b = st.b, n = b.n, v = st.view || [0, 0, n - 1, n - 1];
      const [x0, y0, x1, y1] = v, coords = st.coords !== false && !st.view;
      const pad = coords ? 0.95 * C : 0.62 * C, pr = 0.62 * C;
      const ox = pad, oy = pad, w = (x1 - x0) * C + pad + pr, h = (y1 - y0) * C + pad + pr;
      geo = { x0, y0, x1, y1, ox, oy };
      const X = x => ox + (x - x0) * C, Y = y => oy + (y - y0) * C;
      const o = [];
      svg.setAttribute('viewBox', `0 0 ${f(w)} ${f(h)}`);
      svg.setAttribute('aria-label', st.label || '碁盤');
      o.push(`<rect x="2" y="2" width="${f(w - 4)}" height="${f(h - 4)}" rx="${f(C * 0.45)}" class="wood"/>`);
      o.push(`<rect x="2" y="2" width="${f(w - 4)}" height="${f(h - 4)}" rx="${f(C * 0.45)}" class="wood-edge"/>`);
      // 線（切り取り表示では外へ少しのばす）
      const ext = (a, isMin) => (isMin ? (a > 0 ? -0.45 * C : 0) : (a < n - 1 ? 0.45 * C : 0));
      let lines = '';
      for (let x = x0; x <= x1; x++) lines += `M${f(X(x))} ${f(Y(y0) + ext(y0, true))}V${f(Y(y1) + ext(y1, false))}`;
      for (let y = y0; y <= y1; y++) lines += `M${f(X(x0) + ext(x0, true))} ${f(Y(y))}H${f(X(x1) + ext(x1, false))}`;
      o.push(`<path d="${lines}" class="grid"/>`);
      const stars = n === 9 ? [[2, 2], [6, 2], [4, 4], [2, 6], [6, 6]] : n === 13 ? [[3, 3], [9, 3], [6, 6], [3, 9], [9, 9]] : n === 7 ? [[3, 3]] : [];
      for (const [sx, sy] of stars) if (sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1) o.push(`<circle cx="${f(X(sx))}" cy="${f(Y(sy))}" r="${f(C * 0.08)}" class="star"/>`);
      if (coords) {
        for (let x = x0; x <= x1; x++) o.push(`<text x="${f(X(x))}" y="${f(oy - 0.55 * C)}" class="coord">${x + 1}</text>`);
        for (let y = y0; y <= y1; y++) o.push(`<text x="${f(ox - 0.58 * C)}" y="${f(Y(y) + 5)}" class="coord">${KAN[y]}</text>`);
      }
      const inView = p => { const x = b.px(p), y = b.py(p); return x >= x0 && x <= x1 && y >= y0 && y <= y1; };
      const dead = st.dead || new Set();
      // 陣地
      if (st.own) {
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const p = b.pt(x, y), ow = st.own[p];
          if (!ow || (b.c[p] !== EMPTY && !dead.has(p))) continue;
          const s = C * 0.3;
          o.push(`<rect x="${f(X(x) - s / 2)}" y="${f(Y(y) - s / 2)}" width="${f(s)}" height="${f(s)}" rx="${f(s * 0.35)}" class="${ow === BLACK ? 'tb' : 'tw'}"/>`);
        }
      }
      // 息のあわ
      if (st.libsOf) {
        const seen = new Set();
        for (const [lx, ly] of st.libsOf) {
          const p = b.pt(lx, ly); if (!b.isStone(p)) continue;
          for (const l of b.group(p).libs) if (!seen.has(l) && inView(l)) {
            seen.add(l);
            o.push(`<g class="bub"><circle cx="${f(X(b.px(l)))}" cy="${f(Y(b.py(l)))}" r="${f(C * 0.2)}"/><circle cx="${f(X(b.px(l)) - C * 0.06)}" cy="${f(Y(b.py(l)) - C * 0.07)}" r="${f(C * 0.05)}" class="bub-hl"/></g>`);
          }
        }
      }
      // もち（連ごとに合体して描く）
      const r = R, dy = 0.03 * C;
      for (const g of b.groups()) {
        const vis = g.stones.filter(inView);
        if (!vis.length) continue;
        const col = g.color, isDead = vis.some(p => dead.has(p));
        const mood = isDead ? 'dead' : g.libs.length === 1 ? 'atari' : g.libs.length === 2 ? 'calm' : 'happy';
        const set = new Set(g.stones);
        // 顔は重心にいちばん近い石に1つ
        let mx = 0, my = 0; vis.forEach(p => { mx += b.px(p); my += b.py(p); }); mx /= vis.length; my /= vis.length;
        let fp = vis[0], bd = 1e9; for (const p of vis) { const d = (b.px(p) - mx) ** 2 + (b.py(p) - my) ** 2; if (d < bd) { bd = d; fp = p; } }
        const isNew = st.newStone != null && set.has(st.newStone);
        const tx = isNew ? X(b.px(st.newStone)) : 0, ty = isNew ? Y(b.py(st.newStone)) : 0;
        const cls = ['grp', mood === 'atari' && !isDead ? 'shake' : '', isNew ? 'drop' : '', isDead ? 'deadg' : ''].join(' ');
        const sh = groupShapes(b, g.stones, inView, X, Y, dy);
        let hl = '';
        for (const p of vis) { const cx = X(b.px(p)), cy = Y(b.py(p)) + dy; hl += `<ellipse cx="${f(cx - 0.15 * C)}" cy="${f(cy - 0.22 * C)}" rx="${f(0.13 * C)}" ry="${f(0.07 * C)}" class="mo-hl" transform="rotate(-20 ${f(cx - 0.15 * C)} ${f(cy - 0.22 * C)})"/>`; }
        o.push(`<g class="${cls}" style="transform-origin:${f(tx)}px ${f(ty)}px"><g class="mo-o">${sh}</g><g class="${col === BLACK ? 'mo-b' : 'mo-w'}">${sh}</g>${hl}${face(X(b.px(fp)), Y(b.py(fp)) + dy, col, mood, r)}</g>`);
      }
      // 最後の手
      if (st.last != null && st.last >= 0 && b.isStone(st.last) && inView(st.last)) o.push(`<circle cx="${f(X(b.px(st.last)))}" cy="${f(Y(b.py(st.last)) - 0.33 * C)}" r="${f(C * 0.07)}" class="lastm"/>`);
      // 印
      for (const m of st.marks || []) {
        const cx = X(m[0]), cy = Y(m[1]);
        if (m[2] === 'x') o.push(`<path d="M${f(cx - 9)} ${f(cy - 9)}l18 18m0 -18l-18 18" class="mk-x"/>`);
        else if (m[2] === 'star') o.push(`<path d="M${f(cx)} ${f(cy - 11)}l3.2 6.6 7.2 1-5.2 5 1.3 7.2-6.5-3.4-6.5 3.4 1.3-7.2-5.2-5 7.2-1z" class="mk-star"/>`);
        else if (m[2] === 'eye') o.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(C * 0.22)}" class="mk-eye"/>`);
        else if (m[2] === 'hint') o.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(C * 0.36)}" class="mk-hint"/>${m[3] ? `<text x="${f(cx)}" y="${f(cy + 5)}" class="mk-hint-t">${m[3]}</text>` : ''}`);
        else if (m[2] === 'ok') o.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(C * 0.3)}" class="mk-ok"/>`);
        else if (m[2] === 'ng') o.push(`<path d="M${f(cx - 9)} ${f(cy - 9)}l18 18m0 -18l-18 18" class="mk-x"/>`);
      }
      // 取られたもち（ばいばい）
      for (const c of st.captured || []) {
        const cx = X(c.x), cy = Y(c.y);
        if (c.x < x0 || c.x > x1 || c.y < y0 || c.y > y1) continue;
        o.push(mochi(cx, cy, c.col, 'bye', `class="bye" style="transform-origin:${f(cx)}px ${f(cy)}px"`));
      }
      // ゴースト（置く前のプレビュー）
      if (st.ghost) {
        const [gx, gy, gc, pending] = st.ghost;
        o.push(mochi(X(gx), Y(gy), gc, 'happy', `class="ghost${pending ? ' pending' : ''}"`));
      }
      if (st.refuse) { const [rx, ry2] = st.refuse; o.push(mochi(X(rx), Y(ry2), BLACK, 'atari', `class="refuse" style="transform-origin:${f(X(rx))}px ${f(Y(ry2))}px"`)); }
      svg.innerHTML = o.join('');
    }
    return { render, rerender: () => last && render(last), el, svg };
  }
  root.BoardView = { create, mochi, face, C };
})(window);
