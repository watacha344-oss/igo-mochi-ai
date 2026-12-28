/* もちご アプリ本体：画面遷移・対局・もんだい・レッスン */
{
  'use strict';
  const { Board, BLACK, WHITE, EMPTY, PASS, scoreJP } = Go;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // ===== 保存（この端末だけ） =====
  const KEY = 'mochigo-v1';
  const DEF = { lessons: [], solved: [], weak: [], wins: {}, confirm: matchMedia('(pointer:coarse)').matches, sound: true };
  let S;
  // localStorage は壊れていたり型が違うことがある。配列・オブジェクト・真偽値を
  // 強制して、起動時に includes/filter などで例外→画面が真っ白になるのを防ぐ。
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    const p = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    const strArr = v => (Array.isArray(v) ? v.filter(x => typeof x === 'string') : []);
    S = {
      ...DEF, ...p,
      lessons: strArr(p.lessons),
      solved: strArr(p.solved),
      weak: strArr(p.weak),
      wins: (p.wins && typeof p.wins === 'object' && !Array.isArray(p.wins)) ? p.wins : {},
      confirm: typeof p.confirm === 'boolean' ? p.confirm : DEF.confirm,
      sound: typeof p.sound === 'boolean' ? p.sound : DEF.sound,
    };
  } catch (e) { S = Object.assign({}, DEF); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 保存できない環境でも動く */ } };

  // ===== 効果音（WebAudio で合成） =====
  let ac = null;
  function snd(kind) {
    if (!S.sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const t = ac.currentTime;
      const tone = (f0, f1, dur, type, vol, at) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = type; o.frequency.setValueAtTime(f0, t + at); o.frequency.exponentialRampToValueAtTime(f1, t + at + dur);
        g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(vol, t + at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
        o.connect(g).connect(ac.destination); o.start(t + at); o.stop(t + at + dur + 0.02);
      };
      if (kind === 'puni') tone(620, 260, 0.14, 'sine', 0.25, 0);
      if (kind === 'pon') { tone(500, 1100, 0.09, 'triangle', 0.22, 0); tone(700, 1500, 0.09, 'triangle', 0.18, 0.08); }
      if (kind === 'ok') { [660, 880, 1320].forEach((f, i) => tone(f, f * 1.01, 0.16, 'sine', 0.2, i * 0.09)); }
      if (kind === 'ng') { tone(260, 180, 0.22, 'triangle', 0.2, 0); }
      if (kind === 'win') { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.2, 'sine', 0.2, i * 0.11)); }
    } catch (e) { /* 音が出ない環境 */ }
  }

  // ===== アイコン類（もちのSVG） =====
  const mochiSVG = (col, mood, extra) => `<svg viewBox="-24 -24 48 48" aria-hidden="true">${BoardView.mochi(0, 0, col, mood || 'happy', extra)}</svg>`;
  function teacherSVG() { // きなこもち先生
    return `<svg viewBox="-26 -28 52 54" aria-hidden="true"><ellipse cx="0" cy="3" rx="21" ry="19" fill="#4a2f2a"/><ellipse cx="0" cy="3" rx="18.5" ry="16.6" fill="#f1cf8a"/>
      <circle cx="-8" cy="-2" r="1" fill="#c99a45"/><circle cx="7" cy="8" r="1" fill="#c99a45"/><circle cx="10" cy="-6" r="1" fill="#c99a45"/><circle cx="-11" cy="9" r="1" fill="#c99a45"/>
      <path d="M-3 -16q3 -10 10 -9q-3 6 -10 9z" fill="#6f9a4a" stroke="#4a2f2a" stroke-width="1.6"/>
      <circle cx="-7" cy="1" r="2" fill="#4a2f2a"/><circle cx="7" cy="1" r="2" fill="#4a2f2a"/><path d="M-4 7q2 3 4 0q2 3 4 0" fill="none" stroke="#4a2f2a" stroke-width="1.8" stroke-linecap="round"/>
      <ellipse cx="-12" cy="6" rx="3" ry="2" fill="#f6a5b6"/><ellipse cx="12" cy="6" rx="3" ry="2" fill="#f6a5b6"/></svg>`;
  }
  // 対局のあいて：5種類の和菓子（ひよこ・おだんご・さくらもち・かしわもち・だいふく）
  const OL = '#4a2f2a';
  function wagashiSVG(id, mood) {
    const F = (cx, cy, r, m) => BoardView.face(cx, cy, WHITE, m || mood || 'happy', r);
    const body = (cx, cy, rx, ry, fill) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${OL}" stroke-width="2.4"/>`;
    let g = '';
    if (id === 1) g = `<path d="M-3 -15q2 -6 6 -5q-3 2 -2 5" fill="#f2d49b" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/>` + body(0, 2, 17, 15, '#f6dca6') +
      `<path d="M9 9q5 -1 6 -6" fill="none" stroke="#c99a45" stroke-width="1.8" stroke-linecap="round"/>` + F(0, 1, 14);
    if (id === 2) g = `<path d="M-20 20L18 -18" stroke="#b88a5a" stroke-width="3" stroke-linecap="round"/>` +
      body(-10, 10, 9, 8.5, '#b9d38f') + body(10, -10, 9, 8.5, '#f6c1cb') + body(0, 0, 9.5, 9, '#fffdf8') + F(0, 0, 8.5);
    if (id === 3) g = body(0, 1, 18, 15, '#f7c6d0') +
      `<path d="M-19 4q2 15 19 15q15 0 19 -12q-10 6 -20 4q-10 -2 -18 -7z" fill="#7fa65a" stroke="${OL}" stroke-width="2.2" stroke-linejoin="round"/>` +
      `<path d="M-14 9q12 6 28 0" fill="none" stroke="#5d8240" stroke-width="1.4" stroke-linecap="round"/>` + F(0, -3, 13);
    if (id === 4) g = `<path d="M-21 6q-2 -14 8 -20q4 4 9 0q6 -4 10 1q5 -4 10 1q7 6 4 18q-4 -2 -6 2q-12 10 -29 2q-4 -6 -6 -4z" fill="#6f9a4a" stroke="${OL}" stroke-width="2.2" stroke-linejoin="round"/>` +
      `<path d="M-16 12q0 -22 16 -22q16 0 16 22z" fill="#fffdf8" stroke="${OL}" stroke-width="2.4" stroke-linejoin="round"/>` + F(0, 3, 13, mood || 'calm');
    if (id === 5) g = body(0, 2, 19, 16, '#fffdf8') +
      `<path d="M-18 -6q18 -6 36 0" fill="none" stroke="#c8364d" stroke-width="4" stroke-linecap="round"/><path d="M14 -6l6 -4M14 -6l7 1" stroke="#c8364d" stroke-width="2.4" stroke-linecap="round"/>` +
      [[-10, 12], [-3, 15], [6, 14], [12, 9], [-14, 5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".9" fill="#d9cfc6"/>`).join('') + F(0, 3, 14, mood || 'calm');
    return `<svg viewBox="-24 -24 48 48" aria-hidden="true">${g}</svg>`;
  }
  const ICONS = {
    vs: `<svg viewBox="0 0 76 76" aria-hidden="true"><g transform="translate(26 40) scale(.95)">${BoardView.mochi(0, 0, BLACK, 'happy')}</g><g transform="translate(51 36) scale(.95)">${BoardView.mochi(0, 0, WHITE, 'calm')}</g></svg>`,
    q: `<svg viewBox="0 0 76 76" aria-hidden="true"><g transform="translate(36 42)">${BoardView.mochi(0, 0, WHITE, 'atari')}</g><text x="60" y="27" font-size="24" font-weight="700" style="fill:var(--accent-ink)" text-anchor="middle">?</text></svg>`,
    learn: `<svg viewBox="0 0 76 76" aria-hidden="true"><g transform="translate(38 40) scale(1.25)">${teacherSVG().replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g></svg>`
  };
  document.querySelectorAll('[data-ic]').forEach(e => { e.innerHTML = ICONS[e.dataset.ic]; });
  $('tAv').innerHTML = teacherSVG();

  // ===== 画面切りかえ =====
  const TITLES = { home: '', setup: 'AIと対局', game: '対局', plist: 'もんだい', prob: 'もんだい', learn: 'まなぶ', lesson: 'まなぶ' };
  let view = 'home', backTo = null;
  function show(v, back) {
    view = v; backTo = back || 'home';
    document.querySelectorAll('.view').forEach(s => { s.hidden = s.id !== 'v-' + v; });
    $('back').hidden = v === 'home';
    $('brand').hidden = true;
    $('vtitle').textContent = TITLES[v] || '';
    window.scrollTo(0, 0);
    if (v === 'home') renderHome();
    if (v === 'plist') renderPlist();
    if (v === 'learn') renderMap();
  }
  $('back').onclick = () => {
    if (view === 'game' && game && !game.over && game.b.moves > 0) {
      modal(`<h2>対局をやめる？</h2><p>この対局はとちゅうで終わります。</p><div class="ctrls"><button class="btn" data-x="no">つづける</button><button class="btn c-ichigo" data-x="yes">やめる</button></div>`, x => { if (x === 'yes') { game.over = true; show('home'); } });
      return;
    }
    if (game && view === 'game') game.over = true;
    show(backTo);
  };
  $('snd').onclick = () => { S.sound = !S.sound; save(); $('snd').setAttribute('aria-pressed', String(S.sound)); };
  $('snd').setAttribute('aria-pressed', String(S.sound));
  document.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => show(b.dataset.go); });
  $('optConfirm').checked = !!S.confirm;
  $('optConfirm').onchange = e => { S.confirm = e.target.checked; save(); };
  $('resetAll').onclick = () => modal(`<h2>リセットする？</h2><p>レッスンともんだいの記録を消します。</p><div class="ctrls"><button class="btn" data-x="no">やめる</button><button class="btn c-ichigo" data-x="yes">リセット</button></div>`, x => { if (x === 'yes') { S.lessons = []; S.solved = []; S.weak = []; S.wins = {}; save(); renderHome(); } });

  function modal(html, cb) {
    $('mbox').innerHTML = html; $('modal').hidden = false;
    $('mbox').querySelectorAll('[data-x]').forEach(b => { b.onclick = () => { $('modal').hidden = true; cb && cb(b.dataset.x); }; });
    const f = $('mbox').querySelector('[data-x]'); if (f) f.focus();
  }

  // ===== ホーム =====
  const homeBV = BoardView.create($('homeBoard'), { onTap: () => {} });
  function renderHome() {
    const b = Board.from(['.......', '.XX..O.', '..X.OXO', '....O..', '.O.....', '..X..X.', '.......']);
    homeBV.render({ b, coords: false, label: 'もちが合体したり、アタリであせったりしている盤' });
    const nx = LESSONS.findIndex(l => !S.lessons.includes(l.id));
    $('subLearn').textContent = nx < 0 ? `全${LESSONS.length}レッスン クリア` : S.lessons.length ? `つづき：レッスン${nx + 1}「${LESSONS[nx].title}」` : `まずはここから・全${LESSONS.length}レッスン`;
    $('subProb').textContent = `せいかい ${S.solved.length} / ${PROBLEMS.length}`;
    const w = Object.values(S.wins).reduce((a, b) => a + b, 0);
    $('subPlay').textContent = w ? `9路・13路　これまで ${w} 勝` : '9路・13路　5人のあいて';
  }

  // ===== 対局の設定 =====
  const setup = { size: 9, level: 1, color: BLACK, handi: 0 };
  $('sLevel').innerHTML = AI.LEVELS.map(l => `<button class="lv${l.id === 1 ? ' on' : ''}" data-v="${l.id}">${wagashiSVG(l.id)}<span>${esc(l.name)}</span><small>${esc(l.rank)}</small></button>`).join('');
  const seg = (id, key) => $(id).querySelectorAll('button').forEach(b => { b.onclick = () => { $(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); setup[key] = +b.dataset.v; $('komiNote').textContent = setup.handi ? `置き石${setup.handi}子・コミなし（日本ルール）` : 'コミ6目半（日本ルール）'; }; });
  seg('sSize', 'size'); seg('sLevel', 'level'); seg('sColor', 'color'); seg('sHandi', 'handi');
  $('startGame').onclick = () => startGame({ size: setup.size, level: setup.level, color: setup.color, handi: setup.handi, assist: { atari: $('aAtari').checked, undo: $('aUndo').checked, hint: $('aHint').checked, bar: $('aBar').checked } });

  // ===== 対局 =====
  let game = null;
  const gBV = BoardView.create($('gBoard'), { onTap: (x, y) => gameTap(x, y), onHover: p => { if (game && !S.confirm) { game.hover = p; drawGame(); } } });
  const HANDI = { 9: [[6, 2], [2, 6], [6, 6], [2, 2], [4, 4]], 13: [[9, 3], [3, 9], [9, 9], [3, 3], [6, 6]] };
  function startGame(o, record) {
    const b = new Board(o.size);
    if (o.handi) { for (const [x, y] of HANDI[o.size].slice(0, o.handi)) b.play(b.pt(x, y), BLACK); b.moves = 0; b.last = PASS; }
    game = { o, b, user: o.color, ai: 3 - o.color, komi: o.handi ? 0.5 : 6.5, turn: o.handi ? WHITE : BLACK, hist: [], record: [], passes: 0, over: false, phase: 'play', wr: 0.5, marks: [], dead: new Set(), captured: [], newStone: null, pending: null, hover: null };
    const lv = AI.LEVELS[o.level - 1];
    const nm = (col) => col === game.user ? 'あなた' : esc(lv.name);
    $('plB').querySelector('.pn').innerHTML = `${nm(BLACK)}<small>黒</small>`;
    $('plW').querySelector('.pn').innerHTML = `${nm(WHITE)}<small>白${o.handi ? '' : '・コミ6目半'}</small>`;
    const av = col => col === game.user ? mochiSVG(col) : wagashiSVG(o.level);
    $('plB').querySelector('.pav').innerHTML = av(BLACK); $('plW').querySelector('.pav').innerHTML = av(WHITE);
    $('gBar').hidden = !o.assist.bar; $('gUndo').hidden = !o.assist.undo; $('gHint').hidden = !o.assist.hint;
    $('gCtrls').hidden = false; $('gScore').hidden = true;
    TITLES.game = `${o.size}路・${lv.name}`;
    show('game', 'setup');
    if (record) for (const m of record) { game.hist.push(game.b.clone()); game.b.play(m, game.turn); game.record.push(m); game.turn = 3 - game.turn; }
    gmsg(o.grad ? '卒業対局。ここまでのルールで、さいごまで打ってみよう。' : game.turn === game.user ? 'あなたの番。' : '');
    drawGame();
    if (game.turn === game.ai) aiTurn();
  }
  function gmsg(t, cls) { const m = $('gMsg'); m.textContent = t; m.className = 'msg' + (cls ? ' ' + cls : ''); }
  function drawGame() {
    if (!game) return;
    const g = game, b = g.b;
    let own = null;
    if (g.phase === 'score') own = scoreJP(b, [...g.dead], g.komi).own;
    const ghost = g.pending ? [g.pending[0], g.pending[1], g.user, true] : (g.hover && g.phase === 'play' && g.turn === g.user && !g.thinking && b.c[b.pt(g.hover[0], g.hover[1])] === EMPTY ? [g.hover[0], g.hover[1], g.user, false] : null);
    gBV.render({ b, last: b.last, newStone: g.newStone, captured: g.captured, marks: g.marks, own, dead: g.dead, ghost, refuse: g.refuse, label: `${b.n}路盤の対局` });
    g.captured = []; g.newStone = null; g.refuse = null;
    $('plB').classList.toggle('turn', g.turn === BLACK && g.phase === 'play' && !g.over);
    $('plW').classList.toggle('turn', g.turn === WHITE && g.phase === 'play' && !g.over);
    $('plB').querySelector('b').textContent = b.cap[BLACK];
    $('plW').querySelector('b').textContent = b.cap[WHITE];
    const bw = g.user === BLACK ? 1 - g.wr : g.wr; // 黒の勝率
    $('gBar').querySelector('.bar-b').style.width = Math.round(bw * 100) + '%';
    $('gBar').querySelector('.bar-t').innerHTML = `<span>黒 ${Math.round(bw * 100)}%</span><span>白 ${100 - Math.round(bw * 100)}%</span>`;
    const busy = g.turn !== g.user || g.thinking || g.over;
    $('gPass').disabled = busy; $('gHint').disabled = busy; $('gResign').disabled = g.over;
    $('gUndo').disabled = g.thinking || g.over || g.phase !== 'play' || g.hist.length < 2;
  }
  function capturedList(before, after) {
    const out = [];
    for (let y = 0; y < before.n; y++) for (let x = 0; x < before.n; x++) { const p = before.pt(x, y); if (before.isStone(p) && after.c[p] === EMPTY) out.push({ x, y, col: before.c[p] }); }
    return out;
  }
  function doMove(p, col) {
    const g = game, before = g.b.clone();
    g.hist.push(before);
    const cap = g.b.play(p, col);
    g.record.push(p); g.turn = 3 - col; g.passes = p === PASS ? g.passes + 1 : 0; g.marks = []; g.pending = null;
    if (p !== PASS) { g.newStone = p; g.captured = cap ? capturedList(before, g.b) : []; snd(cap ? 'pon' : 'puni'); }
    return cap;
  }
  function gameTap(x, y) {
    const g = game; if (!g) return;
    const b = g.b, p = b.pt(x, y);
    if (g.phase === 'score') { // 死に石の切りかえ
      if (!b.isStone(p)) return;
      const st = b.group(p).stones, on = !g.dead.has(p);
      st.forEach(q => on ? g.dead.add(q) : g.dead.delete(q));
      showScoreMsg(); drawGame(); return;
    }
    if (g.over || g.turn !== g.user || g.thinking) return;
    if (!b.legal(p, g.user)) {
      if (b.c[p] !== EMPTY) return;
      g.refuse = [x, y]; snd('ng');
      gmsg(p === b.ko ? 'コウだよ。取られた直後は、すぐには取り返せない。ほかの場所に1回打ってから。' : 'そこは置いたとたんに息がなくなる「着手禁止点」です。', 'bad');
      drawGame(); return;
    }
    if (S.confirm && !(g.pending && g.pending[0] === x && g.pending[1] === y)) { g.pending = [x, y]; gmsg('もう一度タップすると置きます。'); drawGame(); return; }
    const cap = doMove(p, g.user);
    gmsg(cap ? `${cap}個取ったよ。` : '');
    drawGame();
    aiTurn();
  }
  async function aiTurn() {
    const g = game; if (g.over || g.phase !== 'play') return;
    g.thinking = true; drawGame();
    const th = $('gThink'); th.hidden = false; th.firstElementChild.style.width = '0%';
    await sleep(120);
    const r = await AI.think(g.b, g.ai, { level: g.o.level, komi: g.komi, lastPass: g.passes > 0, onProgress: f => { th.firstElementChild.style.width = Math.round(f * 100) + '%'; } });
    th.hidden = true; g.thinking = false;
    if (g !== game || g.over) return;
    g.wr = r.wr;
    if (r.resign) { finish({ resign: g.ai }); return; }
    const cap = doMove(r.move, g.ai);
    if (r.move === PASS) {
      if (g.passes >= 2) { gmsg('2人つづけてパス。対局終了です。'); drawGame(); startScoring(); return; }
      gmsg(`${AI.LEVELS[g.o.level - 1].name}はパスしました。打つところがなければ、あなたもパスで終局です。`);
    } else {
      // アタリのおしえ
      let msg = cap ? `${cap}個取られました。` : '';
      if (g.o.assist.atari) {
        const mine = g.b.groups().filter(gr => gr.color === g.user && gr.libs.length === 1);
        if (mine.length) { msg += ' アタリ。あせっているもちを助けられるかな？'; }
        const theirs = g.b.groups().filter(gr => gr.color === g.ai && gr.libs.length === 1);
        if (!mine.length && theirs.length) msg += ' 相手のもちがアタリになっています。';
      }
      gmsg(msg || 'あなたの番。', msg.includes('アタリ。') ? 'bad' : '');
    }
    drawGame();
  }
  $('gPass').onclick = () => {
    const g = game; if (g.turn !== g.user || g.thinking) return;
    doMove(PASS, g.user);
    if (g.passes >= 2) { gmsg('2人つづけてパス。対局終了です。'); drawGame(); startScoring(); return; }
    gmsg('パスしました。'); drawGame(); aiTurn();
  };
  $('gUndo').onclick = () => {
    const g = game; if (g.thinking || !g.hist.length) return;
    do { g.b = g.hist.pop(); g.record.pop(); g.turn = 3 - g.turn; } while (g.turn !== g.user && g.hist.length);
    if (g.turn !== g.user) { aiTurn(); }
    g.passes = 0; g.marks = []; g.pending = null; gmsg('1手もどしたよ。もう一度考えてみよう。'); drawGame();
  };
  $('gHint').onclick = async () => {
    const g = game; if (g.turn !== g.user || g.thinking) return;
    g.thinking = true; gmsg('ヒントを考え中…'); drawGame();
    const t = new AI.MCTS(g.b, g.user, g.komi); await t.run(g.b.n >= 13 ? 700 : 1200);
    g.thinking = false;
    const top = t.ranked().slice(0, 3);
    g.marks = top.map((r, i) => [g.b.px(r.m), g.b.py(r.m), 'hint', String(i + 1)]);
    gmsg(top.length ? '青い丸がおすすめ。数字が小さいほどおすすめです。' : '打つところがありません。パスしましょう。');
    drawGame();
  };
  $('gResign').onclick = () => modal(`<h2>投了する？</h2><p>負けをみとめて対局を終わります。</p><div class="ctrls"><button class="btn" data-x="no">つづける</button><button class="btn c-ichigo" data-x="yes">投了する</button></div>`, x => { if (x === 'yes') finish({ resign: game.user }); });

  async function startScoring() {
    const g = game; g.phase = 'score'; g.marks = [];
    $('gCtrls').hidden = true; $('gScore').hidden = false;
    gmsg('死に石をしらべています…');
    const r = await AI.estimateDead(g.b, g.turn, g.komi);
    g.dead = new Set(r.dead);
    showScoreMsg(); drawGame();
  }
  function showScoreMsg() {
    const s = scoreJP(game.b, [...game.dead], game.komi);
    gmsg(`×の目のもちは「死に石」と判定しました。ちがっていたら、もちをタップして切りかえてね。（いまの計算：黒 ${s.black}・白 ${s.white}）`);
  }
  $('gResume').onclick = () => { const g = game; g.phase = 'play'; g.dead = new Set(); g.passes = 0; $('gCtrls').hidden = false; $('gScore').hidden = true; gmsg('対局にもどりました。あなたの番です。'); g.turn = g.user; drawGame(); };
  $('gDone').onclick = () => finish({ score: scoreJP(game.b, [...game.dead], game.komi) });

  function finish(r) {
    const g = game; g.over = true; drawGame();
    const lv = AI.LEVELS[g.o.level - 1];
    let win, head, body = '';
    if (r.resign) { win = r.resign !== g.user; head = win ? `${lv.name}が投了。あなたの勝ち` : '投了しました'; }
    else {
      const s = r.score, bWin = s.diff > 0, diff = Math.abs(s.diff);
      win = (bWin ? BLACK : WHITE) === g.user;
      head = `${bWin ? '黒' : '白'}の${diff % 1 ? (Math.floor(diff) ? Math.floor(diff) + '目半' : '半目') : diff + '目'}勝ち`;
      body = `<table class="score"><thead><tr><th></th><th>黒</th><th>白</th></tr></thead><tbody>
        <tr><td>陣地</td><td>${s.terr[1]}</td><td>${s.terr[2]}</td></tr>
        <tr><td>アゲハマ（死に石をふくむ）</td><td>${s.pris[1]}</td><td>${s.pris[2]}</td></tr>
        <tr><td>コミ</td><td>—</td><td>${g.komi}</td></tr>
        <tr><td>合計</td><td>${s.black}</td><td>${s.white}</td></tr></tbody></table>`;
    }
    if (win) { S.wins[g.o.level] = (S.wins[g.o.level] || 0) + 1; snd('win'); }
    if (g.o.grad && !S.lessons.includes('l15')) S.lessons.push('l15');
    save();
    const extra = g.o.grad ? '<p><b>卒業おめでとう。</b>これでもう囲碁が打てるよ。もんだいで腕をみがこう。</p>' : (win && g.o.level < 5 ? `<p>つぎは「${esc(AI.LEVELS[g.o.level].name)}」に挑戦してみよう。</p>` : '');
    modal(`<div class="mface">${mochiSVG(g.user, win ? 'happy' : 'calm')}</div><h2>${win ? 'あなたの勝ち' : 'おしかった'}</h2><p class="lead">${esc(head)}</p>${body}${extra}
      <div class="ctrls"><button class="btn" data-x="board">盤を見る</button><button class="btn c-ichigo" data-x="again">もう一局</button><button class="btn wide" data-x="home">ホームへ</button></div>`,
    x => { if (x === 'again') startGame(g.o); if (x === 'home') show('home'); if (x === 'board') { gmsg(head); } });
  }

  // ===== もんだい（詰碁） =====
  function probView(pr) {
    const w = pr.rows[0].replace(/\s/g, '').length, h = pr.rows.length, n = pr.size || 9;
    return [0, 0, Math.min(n - 1, w), Math.min(n - 1, h)];
  }
  // 詰碁を1問すすめる係（もんだい画面とレッスンで共用）
  function ProbPlay(pr, bv, ui) {
    const env = Go.problemSetup(pr), view = probView(pr);
    let b = env.b.clone(), ply = 0, userMoves = 0, done = false, marks = [], last = PASS, cap = [], newS = null, refuse = null, busy = false;
    const draw = () => { bv.render({ b, view, last, captured: cap, newStone: newS, marks, refuse, label: '詰碁の盤面' }); cap = []; newS = null; refuse = null; };
    const put = (p, col) => { const before = b.clone(); const c = b.play(p, col); last = p; newS = p; cap = c ? capturedList(before, b) : []; snd(c ? 'pon' : 'puni'); };
    async function tap(x, y) {
      if (done || busy) return;
      const p = b.pt(x, y);
      if (!env.region.has(p)) { if (b.c[p] === EMPTY) ui.say('このもんだいは、もちの近くで考えてみよう。'); return; }
      if (!b.legal(p, BLACK)) { if (b.c[p] === EMPTY) { refuse = [x, y]; snd('ng'); ui.say('そこには置けないよ（着手禁止点）。', 'bad'); draw(); } return; }
      busy = true;
      put(p, BLACK); ply++; userMoves++; marks = [];
      const rem = pr.depth - ply;
      let ok; env.solver.nodes = 0;
      try { ok = env.solver.captured(b) && env.attacker === BLACK ? true : Go.userWins(env, b, rem); } catch (e) { ok = false; }
      draw();
      if (ok && ((env.attacker === BLACK && env.solver.captured(b)) || userMoves >= pr.n)) { done = true; busy = false; ui.solved(); return; }
      await sleep(450);
      let r; try { env.solver.nodes = 0; r = Go.opponentReply(env, b, Math.max(rem, 2)); } catch (e) { r = PASS; }
      if (r !== PASS && b.legal(r, WHITE)) { put(r, WHITE); ply++; }
      draw(); busy = false;
      if (!ok) { done = true; ui.failed(env.attacker === BLACK ? '白に逃げられてしまった…' : '黒が取られてしまう…'); return; }
      if (env.attacker !== BLACK && env.solver.captured(b)) { done = true; ui.failed('取られてしまった…'); return; }
      ui.say('いいね。つづけて黒の番。');
    }
    function answer() {
      if (done) reset();
      const mv = [];
      for (const p of env.region) {
        if (!b.legal(p, BLACK)) continue;
        const nb = b.clone(); nb.play(p, BLACK); env.solver.nodes = 0;
        let ok = false; try { ok = (env.attacker === BLACK && env.solver.captured(nb)) || Go.userWins(env, nb, pr.depth - ply - 1); } catch (e) { ok = false; }
        if (ok) mv.push([b.px(p), b.py(p)]);
      }
      marks = mv.map(([x, y]) => [x, y, 'hint']); draw();
      return mv;
    }
    function reset() { b = env.b.clone(); ply = 0; userMoves = 0; done = false; marks = []; last = PASS; draw(); }
    draw();
    return { tap, answer, reset, draw };
  }

  const GOALTXT = { capture: '黒番：白をとろう', save: '黒番：黒を助けよう', kill: '黒番：白を殺そう（生きさせない）', live: '黒番：黒が生きよう' };
  let cur = null;
  const pBV = BoardView.create($('pBoard'), { onTap: (x, y) => cur && cur.tap(x, y) });
  function renderPlist() {
    const weak = S.weak.filter(id => !S.solved.includes(id));
    let h = '';
    if (weak.length) h += `<section class="pcat"><h2>にがて箱</h2><p>まちがえた問題。もう一度ためしてみよう</p><div class="tiles">${weak.map(id => { const i = PROBLEMS.findIndex(p => p.id === id); return `<button class="tile weak" data-p="${i}" aria-label="問題${i + 1}">${i + 1}</button>`; }).join('')}</div></section>`;
    for (const c of PCATS) {
      const list = PROBLEMS.map((p, i) => [p, i]).filter(([p]) => p.cat === c.id);
      const nd = list.filter(([p]) => S.solved.includes(p.id)).length;
      const ok = S.lessons.includes('l' + c.lesson);
      h += `<section class="pcat"><h2>${esc(c.name)}</h2><p>${esc(c.sub)}・${nd}/${list.length}問せいかい${ok ? '' : `・おすすめ：レッスン${c.lesson}のあと`}</p><div class="tiles">${list.map(([p, i]) => `<button class="tile${S.solved.includes(p.id) ? ' done' : ''}" data-p="${i}" aria-label="問題${i + 1} ${esc(p.title)}">${i + 1}</button>`).join('')}</div></section>`;
    }
    $('plist').innerHTML = h;
    $('plist').querySelectorAll('[data-p]').forEach(b => { b.onclick = () => openProb(+b.dataset.p); });
  }
  function openProb(i) {
    const pr = PROBLEMS[i];
    show('prob', 'plist');
    $('pNo').textContent = i + 1; $('pTitle').textContent = pr.title;
    $('pGoal').textContent = GOALTXT[pr.goal] + (pr.n > 1 && pr.goal === 'capture' ? '（何手かかってもOK）' : '');
    const say = (t, cls) => { const m = $('pMsg'); m.textContent = t; m.className = 'msg' + (cls ? ' ' + cls : ''); };
    const ctrls = (arr) => { $('pCtrls').innerHTML = arr.map(([k, t, c]) => `<button class="btn ${c || ''}" data-k="${k}">${t}</button>`).join(''); $('pCtrls').querySelectorAll('[data-k]').forEach(b => { b.onclick = () => act(b.dataset.k); }); };
    const base = () => ctrls([['hint', 'ヒント'], ['ans', 'こたえを見る']]);
    const act = k => {
      if (k === 'hint') say(pr.tip);
      if (k === 'ans') { const mv = cur.answer(); base(); say(`青い丸がこたえ${mv.length > 1 ? '（どれでも正解）' : ''}。置いてみよう。`); }
      if (k === 'retry') { cur.reset(); base(); say(''); }
      if (k === 'next') openProb((i + 1) % PROBLEMS.length);
      if (k === 'list') show('plist');
    };
    cur = ProbPlay(pr, pBV, {
      say,
      solved: () => { snd('ok'); say('せいかい。おみごと！', 'good'); if (!S.solved.includes(pr.id)) S.solved.push(pr.id); S.weak = S.weak.filter(x => x !== pr.id); save(); ctrls([['next', 'つぎの問題', 'c-matcha'], ['list', '一覧へ']]); },
      failed: t => { snd('ng'); say(`ざんねん… ${t}`, 'bad'); if (!S.weak.includes(pr.id)) S.weak.push(pr.id); save(); ctrls([['retry', 'もう一度', 'c-ichigo'], ['ans', 'こたえを見る']]); }
    });
    base(); say('');
  }

  // ===== まなぶ =====
  function renderMap() {
    const next = LESSONS.findIndex(l => !S.lessons.includes(l.id));
    $('map').innerHTML = STAGES.map((st, si) => `<section class="stage c-${st.color}"><h2><span class="chap">${si + 1}章</span>${esc(st.name)}</h2><p>${esc(st.sub)}</p><div class="path">${LESSONS.map((l, i) => l.stage !== si ? '' : `<button class="lt${S.lessons.includes(l.id) ? ' done' : ''}${i === next ? ' next' : ''}" data-l="${i}"><span class="num">${S.lessons.includes(l.id) ? '✓' : i + 1}</span><span>${i === next ? '<span class="now">つぎはここ</span>' : ''}${esc(l.title)}</span></button>`).join('')}</div></section>`).join('');
    $('map').querySelectorAll('[data-l]').forEach(b => { b.onclick = () => openLesson(+b.dataset.l); });
  }
  let les = null;
  const lBV = BoardView.create($('lBoard'), { onTap: (x, y) => lessonTap(x, y) });
  const pts = (b, arr) => (arr || []).map(([x, y]) => b.pt(x, y));
  function openLesson(i) { les = { i, L: LESSONS[i], k: 0, b: null }; TITLES.lesson = `レッスン${i + 1}：${LESSONS[i].title}`; show('lesson', 'learn'); stepIn(); }
  function lsay(t, cls) { const e = $('lText'); e.textContent = t; e.className = 'bubble' + (cls ? ' ' + cls : ''); }
  function lctrls(arr) { $('lCtrls').innerHTML = arr.map(([k, t, c]) => `<button class="btn ${c || ''}${arr.length === 1 ? ' wide' : ''}" data-k="${k}">${esc(t)}</button>`).join(''); $('lCtrls').querySelectorAll('[data-k]').forEach(b => { b.onclick = () => lact(b.dataset.k); }); }
  function ldraw(extra) {
    const s = les.L.steps[les.k], b = les.b;
    const dead = new Set(pts(b, s.dead));
    const st = Object.assign({ b, coords: false, marks: s.marks, last: les.last, dead, libsOf: Array.isArray(s.libs) ? s.libs : (s.t === 'goal' && b.c[b.pt(s.target[0], s.target[1])] === WHITE ? [s.target] : null) }, extra || {});
    if (s.terr || les.showTerr) st.own = scoreJP(b, [...dead], 0).own;
    if (les.libsOf) st.libsOf = les.libsOf;
    lBV.render(st);
  }
  function stepIn() {
    const s = les.L.steps[les.k];
    if (s.rows) les.b = Board.from(s.rows);
    les.last = PASS; les.showTerr = false; les.libsOf = null; les.wrong = 0; les.done = false;
    $('lDots').innerHTML = les.L.steps.map((_, i) => `<i class="${i <= les.k ? 'on' : ''}"></i>`).join('');
    lsay(s.text);
    if (s.t === 'say') { lctrls([['next', 'つぎへ', 'c-kinako']]); ldraw(); }
    else if (s.t === 'quiz') { lctrls(s.choices.map((c, i) => ['c' + i, c])); ldraw(); }
    else if (s.t === 'grad') { lctrls([['grad', '卒業対局へ', 'c-ichigo']]); ldraw(); }
    else if (s.t === 'prob') {
      les.pp = ProbPlay(s.prob, lBV, { say: t => lsay(t), solved: () => { snd('ok'); lsay(s.ok, 'good'); lctrls([['next', 'つぎへ', 'c-kinako']]); }, failed: t => { snd('ng'); lsay(`おしい。${t}`, 'bad'); lctrls([['retryp', 'もう一度', 'c-ichigo']]); } });
      lctrls([['phint', 'こたえを見る']]);
    } else if (s.t === 'game') { les.game = { b: les.b.clone(), over: false }; lctrls([['skip', 'とばす']]); ldraw(); }
    else { lctrls([]); ldraw(); }
  }
  function lact(k) {
    const s = les.L.steps[les.k];
    if (k === 'next' || k === 'skip') {
      if (les.k + 1 < les.L.steps.length) { les.k++; stepIn(); return; }
      if (!S.lessons.includes(les.L.id)) { S.lessons.push(les.L.id); save(); }
      snd('win');
      const nx = les.i + 1 < LESSONS.length ? les.i + 1 : -1;
      modal(`<div class="mface">${teacherSVG()}</div><h2>レッスンクリア</h2><p class="lead">「${esc(les.L.title)}」をおぼえたね。</p><div class="ctrls">${nx >= 0 ? `<button class="btn c-kinako wide" data-x="next">つぎのレッスン</button>` : ''}<button class="btn wide" data-x="map">マップへ</button></div>`, x => { if (x === 'next') openLesson(nx); else show('learn'); });
      return;
    }
    if (k[0] === 'c' && s.t === 'quiz') {
      if (+k.slice(1) === s.ans) { snd('ok'); lsay(s.ok, 'good'); lctrls([['next', 'つぎへ', 'c-kinako']]); }
      else { snd('ng'); lsay('うーん、ちがうみたい。もう一度考えてみよう。', 'bad'); }
      return;
    }
    if (k === 'phint') { les.pp.answer(); lsay('青い丸に置いてみよう。'); return; }
    if (k === 'retryp') { les.pp.reset(); lsay(s.text); lctrls([['phint', 'こたえを見る']]); return; }
    if (k === 'again') { les.b = Board.from(les.L.steps[les.k - 1].rows || les.L.steps[0].rows); les.game = { b: les.b.clone(), over: false }; lsay(s.text); lctrls([['skip', 'とばす']]); ldraw(); return; }
    if (k === 'grad') { startGame({ size: 9, level: 1, color: BLACK, handi: 0, grad: true, assist: { atari: true, undo: true, hint: true, bar: true } }); }
  }
  async function lessonTap(x, y) {
    if (!les || les.done) return;
    const s = les.L.steps[les.k], b = les.b, p = b.pt(x, y);
    if (s.t === 'prob') { les.pp.tap(x, y); return; }
    const hit = Array.isArray(s.ans) && s.ans.some(a => a[0] === x && a[1] === y);
    if (s.t === 'play' && s.illegal) {
      if (hit) { ldraw({ refuse: [x, y] }); snd('ng'); les.done = true; lsay(s.ok, 'good'); lctrls([['next', 'つぎへ', 'c-kinako']]); }
      else lsay('×や目のところをタップしてみてね。');
      return;
    }
    if (b.c[p] !== EMPTY) return;
    if (!b.legal(p, BLACK)) { ldraw({ refuse: [x, y] }); snd('ng'); lsay('そこは置けないよ（置いたとたんに息がゼロ）。', 'bad'); return; }
    if (s.t === 'play' && s.ans !== 'any' && !hit) {
      les.wrong++; snd('ng');
      lsay(les.wrong >= 2 ? 'ヒント：青い丸のところだよ。' : 'ちょっとちがうみたい。もう一度。', 'bad');
      if (les.wrong >= 2) ldraw({ marks: s.ans.map(a => [a[0], a[1], 'hint']) });
      return;
    }
    if (s.t === 'game') { await miniGameTap(p); return; }
    const before = b.clone(); const cap = b.play(p, BLACK); les.last = p; snd(cap ? 'pon' : 'puni');
    const capL = cap ? capturedList(before, b) : [];
    if (s.t === 'goal') {
      les.libsOf = b.c[b.pt(s.target[0], s.target[1])] === WHITE ? [s.target] : null;
      if (b.c[b.pt(s.target[0], s.target[1])] !== WHITE) { les.done = true; snd('ok'); lsay(s.ok, 'good'); lctrls([['next', 'つぎへ', 'c-kinako']]); }
      else { const L = b.group(b.pt(s.target[0], s.target[1])).libs.length; lsay(L === 1 ? 'アタリ。あと1つ！' : `白の息はあと${L}つ。`); }
      ldraw({ newStone: p, captured: capL }); return;
    }
    // play
    les.done = true;
    if (s.libsAfter) les.libsOf = [[x, y]];
    if (s.terr) les.showTerr = true;
    ldraw({ newStone: p, captured: capL });
    if (s.reply === 'random') {
      await sleep(500);
      const cand = b.empties.filter(q => b.legal(q, WHITE) && b.libsAfter(q, WHITE) >= 3);
      const q = cand[(Math.random() * cand.length) | 0];
      if (q != null) { b.play(q, WHITE); les.last = q; snd('puni'); ldraw({ newStone: q }); }
    }
    snd('ok'); lsay(s.ok, 'good'); lctrls([['next', 'つぎへ', 'c-kinako']]);
  }
  async function miniGameTap(p) {
    const g = les.game, b = les.b; if (g.over || g.busy) return;
    const before = b.clone(); const cap = b.play(p, BLACK); les.last = p; snd(cap ? 'pon' : 'puni');
    ldraw({ newStone: p, captured: cap ? capturedList(before, b) : [] });
    if (cap) { g.over = true; snd('win'); lsay('黒の勝ち。先に取れたね。アタリを見つけるのが上手！', 'good'); lctrls([['again', 'もう一回'], ['next', 'つぎへ', 'c-kinako']]); return; }
    g.busy = true; await sleep(450); g.busy = false;
    const q = AI.captureGameMove(b, WHITE);
    if (q === PASS) { g.over = true; lsay('白は打つところがなくなった。黒の勝ち！', 'good'); lctrls([['next', 'つぎへ', 'c-kinako']]); return; }
    const b2 = b.clone(); const c2 = b.play(q, WHITE); les.last = q; snd(c2 ? 'pon' : 'puni');
    ldraw({ newStone: q, captured: c2 ? capturedList(b2, b) : [] });
    if (c2) { g.over = true; lsay('白に取られちゃった。アタリになったら逃げるか、つながろう。もう一回やってみよう。', 'bad'); lctrls([['again', 'もう一回', 'c-ichigo'], ['next', 'つぎへ']]); return; }
    const mine = b.groups().filter(gr => gr.color === BLACK && gr.libs.length === 1).length, theirs = b.groups().filter(gr => gr.color === WHITE && gr.libs.length === 1).length;
    lsay(theirs ? '白がアタリになってる。取れるかな？' : mine ? 'あぶない、黒がアタリ。逃げよう。' : '黒の番。白をアタリにしてみよう。', mine && !theirs ? 'bad' : '');
  }

  // ===== 中断しても続きから（ホットリロード用） =====
  if (window.claude && window.claude.hot && window.claude.hot.snapshot) {
    window.claude.hot.snapshot(() => (view === 'game' && game && !game.over) ? { game: { o: game.o, record: game.record } } : {});
  }
  function start(data) {
    if (data && data.game && data.game.o) startGame(data.game.o, data.game.record);
    else show('home');
  }
  if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(start); else start((window.claude && window.claude.hot && window.claude.hot.data) || {});
}
