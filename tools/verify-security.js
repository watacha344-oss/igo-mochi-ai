/* こわれた保存データで起動できること、ビルドと CSP が正しいことを確かめる： node tools/verify-security.js */
const assert = require('assert/strict');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

// 1. app.js の「保存」の部分だけを動かす
const src = read('js/app.js').match(/const KEY = [\s\S]*?(?=\n\s*const save = )/)[0];
const boot = saved => JSON.parse(vm.runInNewContext(`(() => { ${src}; return JSON.stringify(S); })()`,
  { matchMedia: () => ({ matches: false }), localStorage: { getItem: () => saved } }));
const empty = { lessons: [], solved: [], weak: [], wins: {}, confirm: false, sound: true };
for (const bad of [null, '{', 'null', '[]', '1', '{"lessons":1,"solved":"x","weak":{},"wins":[],"confirm":"a","sound":0}']) assert.deepEqual(boot(bad), empty, bad);
const good = { lessons: ['l1'], solved: ['atari'], weak: ['nige'], wins: { 1: 2 }, confirm: true, sound: false };
assert.deepEqual(boot(JSON.stringify(good)), good);

// 2. $ の入ったファイル名があっても、sw.js がこわれない
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mochigo-'));
try {
  for (const f of ['index.html', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'icons', 'tools']) fs.cpSync(path.join(root, f), path.join(tmp, f), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'icons', "a$'b$&.png"), '');
  execFileSync('node', ['tools/build.js'], { cwd: tmp, stdio: 'pipe' });
  const sw = fs.readFileSync(path.join(tmp, 'dist', 'sw.js'), 'utf8');
  new vm.Script(sw);
  assert.ok(sw.includes("a$'b$&.png"));
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

// 3. CSP は index.html と vercel.json で同じ内容にする
const csp = JSON.parse(read('vercel.json')).headers.flatMap(h => h.headers).find(h => h.key === 'Content-Security-Policy').value;
const meta = read('index.html').match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
assert.equal(meta + "; frame-ancestors 'none'", csp);
// CDN のフォントは sw.js も取りに行くので、connect-src でも許可する
assert.match(csp, /connect-src [^;]*https:\/\/cdn\.jsdelivr\.net/);

console.log('ok');
