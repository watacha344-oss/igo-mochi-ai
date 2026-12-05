/* Vercel のビルド：配信するファイルを dist/ にコピーして、版（バージョン）を書きこむ。
   版は GitHub のコミット（Vercel が渡す VERCEL_GIT_COMMIT_SHA）から自動で決まるので、
   手で番号を上げる必要はありません。コミットするたびに sw.js の中身が変わり、
   ホーム画面に入れたアプリも次に開いたときに更新されます。
   ローカルで試すとき： node tools/build.js && npx serve dist */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = path.join(root, 'dist');
const pkgFiles = ['index.html', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'icons'];

const sha = (process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7);
const d = new Date();
const stamp = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
const VERSION = sha ? `${stamp}-${sha}` : `${stamp}-${d.getTime().toString(36)}`;

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
for (const f of pkgFiles) fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });

// キャッシュする一覧（sw.js 自身はのぞく）
const list = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else { const rel = '/' + path.relative(out, p).split(path.sep).join('/'); if (rel !== '/sw.js') list.push(rel); }
  }
})(out);
list.sort();

const sw = path.join(out, 'sw.js');
fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8')
  .replace("'__APP_VERSION__'", JSON.stringify(VERSION))
  .replace('__PRECACHE__', JSON.stringify(list)));

const idx = path.join(out, 'index.html');
fs.writeFileSync(idx, fs.readFileSync(idx, 'utf8').replaceAll('__APP_VERSION__', VERSION));

fs.writeFileSync(path.join(out, 'version.json'), JSON.stringify({ version: VERSION }) + '\n');
console.log(`もちご ${VERSION}：${list.length} ファイルを dist/ に書き出しました`);
