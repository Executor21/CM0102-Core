'use strict';
// usage: node baseline.js <app repo> <cm0102.exe> <out.json>   (hash of many patched exes; compare old vs new code)
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const [repo, exe, out] = process.argv.slice(2);
const req = (f) => { for (const d of ['src/core', 'src/cm0102-core/exe/core']) { const p = path.resolve(repo, d, f + '.js'); if (fs.existsSync(p)) return require(p); } throw new Error(f); };
const H = (b) => crypto.createHash('sha256').update(b).digest('hex');
const orig = new Uint8Array(fs.readFileSync(exe));
const res = {};
const sy = req('startyear');
const isSY = fs.existsSync(path.resolve(repo, 'src/core/plan.js'));
for (let y = sy.MIN_YEAR; y <= sy.MAX_YEAR; y++) {
  res['year ' + y] = H(sy.setStartYear(orig, y).bytes);
  if (y >= 2001) {
    res['year+shift ' + y] = H(sy.setStartYear(orig, y, { dateShift: true }).bytes);
    res['year+shift+keep ' + y] = H(sy.setStartYear(orig, y, { dateShift: true, keepHistory: true }).bytes);
  }
  res['year notitles ' + y] = H(sy.setStartYear(orig, y, { titles: false }).bytes);
}
const P = req('patcher');
for (const opt of P.OPTIONS) {
  let b = Uint8Array.from(orig); b = P.setOption(b, opt, true); res['opt on ' + opt.id] = H(b);
  b = P.setOption(b, opt, false); res['opt on/off ' + opt.id] = H(b);
}
for (const s of P.SPEEDS) { const b = Uint8Array.from(orig); P.setSpeed(b, s.value); res['speed ' + s.label] = H(b); }
for (const m of [1, 2, 10, 0.5]) { let b = Uint8Array.from(orig); try { b = P.setCurrency(b, m) || b; res['cur ' + m] = H(b); } catch (e) { res['cur ' + m] = 'ERR ' + e.message; } }
for (const [w, h] of P.RESOLUTIONS) { let b = Uint8Array.from(orig); try { b = P.setResolution(b, w, h) || b; res['res ' + w + 'x' + h] = H(b); } catch (e) { res['res ' + w + 'x' + h] = 'ERR ' + e.message; } }
{ let b = Uint8Array.from(orig); try { b = P.applyNoCd(b) || b; res.nocd = H(b); } catch (e) { res.nocd = 'ERR ' + e.message; } }
for (const id of Object.keys(P.EXTERNAL)) { let b = Uint8Array.from(orig); b = P.setExternal(b, id, true) || b; res['ext ' + id] = H(b); }
if (!isSY) {
  const C = req('catalog');
  for (const p of C.CATALOG) { try { const r = C.planApply(orig, [p.id]); res['pm ' + p.id] = (r.ok ? H(r.buf) : 'FAIL ' + r.errors.join('|')); } catch (e) { res['pm ' + p.id] = 'ERR ' + e.message; } }
  const all = C.CATALOG.map((p) => p.id);
  try { const r = C.planApply(orig, all); res['pm ALL'] = r.ok ? H(r.buf) : 'FAIL ' + r.errors.join('|'); } catch (e) { res['pm ALL'] = 'ERR ' + e.message; }
}
fs.writeFileSync(out, JSON.stringify(res, null, 1));
console.log(Object.keys(res).length, 'entries');
