/* もちご 自動アップデート
   - 起動したとき・アプリに戻ってきたとき・30分ごとに新しい版をさがす
   - 見つけたら：対局・もんだい・レッスンの途中でなければ、そのまま入れかえて読みこみ直す
                 途中なら下にお知らせを出し、その画面を出たときに入れかえる
   レッスンともんだいの記録は localStorage にあるので、読みこみ直しても消えません。 */
{
  'use strict';
  const verEl = document.getElementById('appVer');
  const banner = document.getElementById('updBar');
  const busyViews = ['v-game', 'v-prob', 'v-lesson'].map(id => document.getElementById(id));
  const modalEl = document.getElementById('modal');

  if (verEl && verEl.textContent.startsWith('__')) verEl.textContent = 'dev';

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    let waiting = null, reloading = false;
    const atHome = () => modalEl.hidden && busyViews.every(v => v.hidden);
    const apply = () => { if (waiting) waiting.postMessage('SKIP_WAITING'); };
    const found = w => {
      waiting = w;
      if (atHome()) apply(); else banner.hidden = false;
    };

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return; reloading = true; location.reload();
    });

    navigator.serviceWorker.register('/sw.js').then(reg => {
      // すでに待機中の版がある（前回の起動で見つけていた）
      if (reg.waiting && navigator.serviceWorker.controller) found(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing; if (!w) return;
        w.addEventListener('statechange', () => {
          // controller があるとき＝初回インストールではなく更新
          if (w.state === 'installed' && navigator.serviceWorker.controller) found(w);
        });
      });
      const check = () => reg.update().catch(() => { /* オフライン */ });
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
      setInterval(check, 30 * 60 * 1000);
    }).catch(() => { /* 登録できない環境でもアプリは動く */ });

    // 対局などの画面を出たら入れかえる
    const onLeave = new MutationObserver(() => { if (waiting && atHome()) apply(); });
    for (const el of [...busyViews, modalEl]) onLeave.observe(el, { attributes: true, attributeFilter: ['hidden'] });

    document.getElementById('updNow').onclick = apply;
  }
}
