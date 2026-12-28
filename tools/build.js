/* Vercel のビルド：配信するファイルを dist/ にコピーして、版（バージョン）を書きこむ。
   版は GitHub のコミット（Vercel が渡す VERCEL_GIT_COMMIT_SHA）から自動で決まるので、
   手で番号を上げる必要はありません。コミットするたびに sw.js の中身が変わり、
   ホーム画面に入れたアプリも次に開いたときに更新されます。
   フォント（源柔ゴシック）は、アプリで使う文字だけに絞った小さいファイルを /fonts/ に作る。
   絞れなかったとき（npm install していない等）は、全文字入りの CDN 版をそのまま使うので、ビルドは止まらない。
   ローカルで試すとき： npm install && node tools/build.js && npx serve dist */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = path.join(root, 'dist');
const pkgFiles = ['index.html', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'icons'];

const sha = (process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7);
const d = new Date();
const stamp = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
const VERSION = sha ? `${stamp}-${sha}` : `${stamp}-${d.getTime().toString(36)}`;

// ---- フォントを使う文字だけに絞る ----
async function buildFonts() {
  const pkg = path.join(root, 'node_modules', '@fontsource', 'genjyuu-gothic');
  const files = w => path.join(pkg, 'files', `genjyuu-gothic-latin-${w}-normal.woff2`);
  // 画面に出る文字はすべて index.html と js/*.js に書いてあるので、そこから集める
  const chars = new Set();
  const sources = ['index.html', 'manifest.webmanifest', ...fs.readdirSync(path.join(root, 'js')).map(n => 'js/' + n)];
  for (const f of sources) for (const ch of fs.readFileSync(path.join(root, f), 'utf8')) chars.add(ch);
  // 念のため：英数字・記号、ひらがな・カタカナ全部、全角の英数字と約物
  const range = (a, b) => { for (let c = a; c <= b; c++) chars.add(String.fromCodePoint(c)); };
  range(0x20, 0x7e); range(0x3000, 0x30ff); range(0xff01, 0xff5e);
  for (const ch of '…‥―—–「」『』【】〈〉《》・※○●◎△▲□■☆★←→↑↓') chars.add(ch);
  const text = [...chars].filter(ch => ch.codePointAt(0) >= 0x20).join('');

  const mod = await import('subset-font');
  const subsetFont = mod.default || mod;
  fs.mkdirSync(path.join(out, 'fonts'), { recursive: true });
  const faces = [];
  for (const w of [400, 700]) {
    const src = fs.readFileSync(files(w));
    const buf = await subsetFont(src, text, { targetFormat: 'woff2' });
    const name = `genjyuu-gothic-${w}.woff2`;
    fs.writeFileSync(path.join(out, 'fonts', name), buf);
    faces.push(`@font-face{font-family:"Genjyuu Gothic";font-style:normal;font-weight:${w};font-display:swap;src:url("/fonts/${name}") format("woff2")}`);
    console.log(`フォント ${w}: ${(src.length / 1024 / 1024).toFixed(1)}MB → ${(buf.length / 1024).toFixed(0)}KB（${chars.size}文字）`);
  }
  for (const lic of ['LICENSE', 'LICENSE.txt', 'OFL.txt']) {
    const p = path.join(pkg, lic);
    if (fs.existsSync(p)) { fs.copyFileSync(p, path.join(out, 'fonts', 'LICENSE-GenJyuuGothic.txt')); break; }
  }
  fs.writeFileSync(path.join(out, 'css', 'fonts.css'),
    '/* 源柔ゴシック（Gen Jyuu Gothic）© 自家製フォント工房 / M+ FONTS PROJECT / Adobe ・ SIL Open Font License 1.1（/fonts/LICENSE-GenJyuuGothic.txt）。アプリで使う文字だけに絞ったもの */\n' + faces.join('\n') + '\n');
}

(async () => {
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
for (const f of pkgFiles) fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });

try { await buildFonts(); }
catch (e) { console.warn(`フォントを絞れなかったので、CDN の全文字版を使います（${e.message}）`); }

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
// replacement は関数で渡す。文字列だと $&, $`, $', $$ が特殊展開され、
// ファイル名などに $ が含まれると sw.js が壊れる（ビルド整合性破壊）。
fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8')
  .replace("'__APP_VERSION__'", () => JSON.stringify(VERSION))
  .replace('__PRECACHE__', () => JSON.stringify(list)));

const idx = path.join(out, 'index.html');
fs.writeFileSync(idx, fs.readFileSync(idx, 'utf8').replaceAll('__APP_VERSION__', () => VERSION));

fs.writeFileSync(path.join(out, 'version.json'), JSON.stringify({ version: VERSION }) + '\n');
console.log(`もちご ${VERSION}：${list.length} ファイルを dist/ に書き出しました`);
})().catch(e => { console.error(e); process.exit(1); });
