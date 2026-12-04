/* もちご 詰碁データ（オリジナル）。すべて黒番。座標は [x, y]（左上が 0,0）。
   goal: capture=白を取る / save=黒を逃がす / kill=白を殺す / live=黒が生きる
   mode: tactical=取り合いの読み / full=範囲内を全部読む
   depth: 読む手数（初手を含む）。n: 黒が打つ手数（正解でクリア） */
(function (root) {
  const P = [
    { cat: 'atari', title: '白をとろう', goal: 'capture', mode: 'tactical', depth: 1, n: 1, target: [2, 2],
      rows: ['......', '..X...', '.XOX..', '......', '......'], tip: '白もちの「息」はあと1つ。どこかな？' },
    { cat: 'atari', title: 'はしの白をとろう', goal: 'capture', mode: 'tactical', depth: 1, n: 1, target: [2, 0],
      rows: ['.XOX..', '......', '......', '......'], tip: '盤のはしは息になりません。' },
    { cat: 'atari', title: '2つまとめてとろう', goal: 'capture', mode: 'tactical', depth: 1, n: 1, target: [1, 2],
      rows: ['......', '.XX...', 'XOOX..', '.X....', '......'], tip: 'くっついた白は、息をいっしょに使っています。' },
    { cat: 'atari', title: 'すみの白をとろう', goal: 'capture', mode: 'tactical', depth: 1, n: 1, target: [0, 0],
      rows: ['OOX...', 'X.X...', '.X....', '......'], tip: 'すみは息が少ない場所です。' },
    { cat: 'atari', title: 'とれるのはどっち？', goal: 'capture', mode: 'tactical', depth: 1, n: 1, target: [[2, 2], [5, 3]],
      rows: ['.......', '..X....', '.XOX.X.', '....XO.', '.......'], tip: 'アタリ（息が1つ）になっている白をさがそう。' },
    { cat: 'atari', title: '3つまとめてとろう', goal: 'capture', mode: 'tactical', depth: 1, n: 1, target: [1, 0],
      rows: ['XOOOX.', '.XX...', '......', '......'], tip: '3つの白もちの息を数えてみよう。' },

    { cat: 'nige', title: 'にげよう', goal: 'save', mode: 'tactical', depth: 7, n: 1, target: [2, 2],
      rows: ['......', '..O...', '.OXO..', '......', '......', '......'], tip: '黒もちがアタリ！ 広いほうへのびよう。' },
    { cat: 'nige', title: 'なかまとつながろう', goal: 'save', mode: 'tactical', depth: 7, n: 1, target: [2, 0],
      rows: ['.OXO..', '......', '.XXX..', '......', '......'], tip: 'つながると息が増えます。' },
    { cat: 'nige', title: 'とってにげよう', goal: 'save', mode: 'tactical', depth: 7, n: 1, target: [2, 2],
      rows: ['..X...', '..OX..', '..XO..', '..O...', '......', '......'], tip: '白もアタリになっているよ。' },

    { cat: 'toru', title: 'ゲタでつかまえよう', goal: 'capture', mode: 'tactical', depth: 7, n: 4, target: [2, 2],
      rows: ['......', '..XX..', '.XO...', '.X....', '......', '......'], tip: 'すぐアタリにせず、少しはなれて逃げ道をふさごう。' },
    { cat: 'toru', title: 'はしへ追いこもう', goal: 'capture', mode: 'tactical', depth: 7, n: 4, target: [2, 1],
      rows: ['......', '.XOX..', '......', '......', '......'], tip: '盤のはしのほうへ追いかけよう。' },
    { cat: 'toru', title: '両アタリ', goal: 'capture', mode: 'tactical', depth: 3, n: 2, target: [[1, 1], [3, 1]],
      rows: ['.X.X..', 'XO.OX.', '......', '......'], tip: '1手で2つの白をアタリにできる場所があるよ。' },
    { cat: 'toru', title: 'シチョウ', goal: 'capture', mode: 'tactical', depth: 23, n: 12, target: [3, 3], ladder: true,
      rows: ['.........', '.........', '...XX....', '..XO.....', '.........', '.........', '.........', '.........', '.........'],
      tip: 'アタリ、アタリと追いかけて、盤のはしまで追いつめよう。' },

    { cat: 'korosu', title: 'まん中が急所', goal: 'kill', depth: 9, n: 1, target: [1, 1], pts: [[2, 0], [3, 0], [4, 0]],
      rows: ['XO...OX', 'XOOOOOX', '.XXXXX.'], tip: '白に目を2つ作らせないで。' },
    { cat: 'korosu', title: 'すみのまがり三目', goal: 'kill', depth: 9, n: 1, target: [1, 1], pts: [[0, 0], [1, 0], [0, 1]],
      rows: ['..OX', '.OOX', 'OOX.', 'XXX.'], tip: '3つの空き点のまん中はどこ？' },
    { cat: 'korosu', title: 'でこぼこ四目', goal: 'kill', depth: 15, n: 1, target: [1, 1], pts: [[2, 0], [3, 0], [4, 0], [3, 1]],
      rows: ['XO...OX', 'XOO.OOX', 'XXOOOXX', '.XXXXX.'], tip: '4つの空き点すべてにとなっている点があるよ。' },
    { cat: 'korosu', title: 'すみの三目', goal: 'kill', depth: 9, n: 1, target: [1, 1], pts: [[0, 0], [1, 0], [2, 0]],
      rows: ['...OX', 'OOOOX', 'XXXXX'], tip: 'すみでも急所の考え方は同じ。' },

    { cat: 'ikiru', title: '目を2つ作ろう', goal: 'live', depth: 9, n: 1, target: [1, 1], pts: [[2, 0], [3, 0], [4, 0]],
      rows: ['OX...XO', 'OXXXXXO', '.OOOOO.'], tip: '空き点を2つに分けると目が2つになるよ。' },
    { cat: 'ikiru', title: 'すみで生きよう', goal: 'live', depth: 9, n: 1, target: [1, 1], pts: [[0, 0], [1, 0], [0, 1]],
      rows: ['..XO', '.XXO', 'XXO.', 'OOO.'], tip: '白に打たれたら困る点に先に打とう。' },
    { cat: 'ikiru', title: 'でこぼこを分けよう', goal: 'live', depth: 15, n: 1, target: [1, 1], pts: [[2, 0], [3, 0], [4, 0], [3, 1]],
      rows: ['OX...XO', 'OXX.XXO', 'OOXXXOO', '.OOOOO.'], tip: '相手の急所は自分の急所。' },
    { cat: 'ikiru', title: 'すみの三目で生きよう', goal: 'live', depth: 9, n: 1, target: [1, 1], pts: [[0, 0], [1, 0], [2, 0]],
      rows: ['...XO', 'XXXXO', 'OOOOO'], tip: 'はしっこに打つと目は1つしかできないよ。' }
  ];
  const CATS = [
    { id: 'atari', name: 'アタリをとろう', sub: '1手', lesson: 6, color: 'ichigo' },
    { id: 'nige', name: 'にげる・つなぐ', sub: '1手', lesson: 8, color: 'kinako' },
    { id: 'toru', name: 'つかまえる', sub: '3手〜', lesson: 8, color: 'anko' },
    { id: 'korosu', name: '白を殺そう', sub: '1手', lesson: 13, color: 'matcha' },
    { id: 'ikiru', name: '黒が生きよう', sub: '1手', lesson: 13, color: 'sakura' }
  ];
  P.forEach((p, i) => { p.id = 'p' + (i + 1); });
  root.PROBLEMS = P; root.PCATS = CATS;
  if (typeof module !== 'undefined') module.exports = { PROBLEMS: P, PCATS: CATS };
})(typeof window !== 'undefined' ? window : globalThis);
