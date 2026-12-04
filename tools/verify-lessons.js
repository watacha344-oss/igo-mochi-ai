const Go = require('../js/engine.js'); const { LESSONS } = require('../js/lessons.js');
const { Board, BLACK, WHITE } = Go;
const sc = (rows, dead, komi) => { const b = Board.from(rows); const d = (dead || []).map(q => b.pt(q[0], q[1])); const s = Go.scoreJP(b, d, komi || 0); return `B terr ${s.terr[1]} pris ${s.pris[1]} | W terr ${s.terr[2]} pris ${s.pris[2]} | B ${s.black} W ${s.white}`; };
const chk = (rows) => { const b = Board.from(rows); let n = 0; rows.forEach(r => n += (r.match(/[XO]/g) || []).length); let m = 0; for (const p of b.empties) m++; return b.n * b.n - m === n ? 'ok' : 'CAPTURED DURING SETUP'; };
for (const l of LESSONS) {
  let rows = null;
  l.steps.forEach((s, i) => {
    if (s.rows) { rows = s.rows; console.log(l.id, i, 'setup', chk(rows)); }
    const b = Board.from(rows);
    if (s.t === 'play' && Array.isArray(s.ans)) {
      for (const [x, y] of s.ans) { const p = b.pt(x, y); console.log(l.id, i, 'play', [x, y], 'legal', b.legal(p, BLACK), s.illegal ? '(expect illegal)' : '', b.legal(p, BLACK) ? 'cap ' + b.clone().play(p, BLACK) : ''); }
      if (!s.illegal) { const [x, y] = s.ans[0]; const nb = b.clone(); nb.play(nb.pt(x, y), BLACK); rows = [...Array(nb.n)].map((_, yy) => [...Array(nb.n)].map((_, xx) => { const v = nb.c[nb.pt(xx, yy)]; return v === 1 ? 'X' : v === 2 ? 'O' : '.'; }).join('')); if (s.terr) console.log('   after:', sc(rows)); 
        if (l.id === 'l10') { const p = nb.pt(1, 1); console.log('   ko: white retake legal?', nb.legal(p, WHITE)); } }
    }
    if (s.t === 'quiz' || (s.t === 'say' && s.terr)) console.log(l.id, i, s.t, sc(rows, s.dead, 0), s.choices ? s.choices[s.ans] : '');
    if (s.t === 'prob') console.log(l.id, i, 'prob', JSON.stringify(Go.correctMoves(s.prob)));
  });
}
