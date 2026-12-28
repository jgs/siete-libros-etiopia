// Cruce de libros EMML (microfilmados en Etiopia) con libros que estan fuera.
// Se ejecuta en la consola del navegador, en https://www.vhmml.org/dataPortal/dataset
// 1) CARGA. El zip /datasets/vhmml_rr_fulldata.zip lleva un solo JSON con una ficha por linea.
//    fetch -> blob -> directorio central del zip -> slice(30+nombre+extra, +cs)
//    .stream().pipeThrough(new DecompressionStream('deflate-raw')).pipeThrough(new TextDecoderStream())
//    Quedarse con hmmlProjectNumber /^(EMML|EMIP)/ y country.name === 'Ethiopia'.
//    Fichas EMIP: raw.githubusercontent.com/BetaMasaheft/manuscripts/master/EMIP/<tramo>/EMIP00000.xml
// 2) Cada libro: {id, L:[hojas], P: Map palabra -> Set de caras (2*hoja + (v?1:0)), ft: Set de caras con nota, z: Set de palabras}
const strip = h => (h || '').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
// esqueleto de una palabra etiope: quita la vocal y junta letras que suenan igual
const skel = w => { let o = ''; for (const ch of w) { const c = ch.codePointAt(0); if (c >= 0x1200 && c <= 0x135A) { let b = c - ((c - 0x1200) % 8); const m = {0x1210:0x1200,0x1280:0x1200,0x1220:0x1230,0x12D0:0x12A0,0x1340:0x1338,0x12B8:0x1200,0x1238:0x1230,0x12E0:0x12D8,0x1278:0x1270,0x1298:0x1290,0x1350:0x1348}; b = m[b] || b; o += String.fromCodePoint(b); } } return o; };
const rom = {i:1, ii:2, iii:3, iv:4, v:5, vi:6, vii:7, viii:8};
// palabras de una ficha con las hojas que tienen al lado; r = guardas en romanos que hay que sumar (EMIP)
const pos = (t, r = 0) => {
  t = t.replace(/&#39;/g, "'"); const F = [];
  for (const m of t.matchAll(/(?<![\d.])(\d{1,3})\s?([rv])([rv])?(?![a-z])/g)) { F.push([m.index, 2 * (+m[1] + r) + (m[2] === 'v' ? 1 : 0)]); if (m[3]) F.push([m.index, 2 * (+m[1] + r) + 1]); }
  if (r) for (const m of t.matchAll(/(?<![a-z])(viii|vii|vi|iv|v|iii|ii|i)\s?(r|v)(\((?:ecto|erso|ers0)\)|(?=[ ,.:]))/g)) { const n = rom[m[1]]; if (n <= r) F.push([m.index, 2 * n + (m[2] === 'v' ? 1 : 0)]); }
  F.sort((a, b) => a[0] - b[0]);
  const P = new Map(), add = (k, ix) => { const b = [], c = []; for (const f of F) (f[0] < ix ? b : c).push(f); const n = [...b.slice(-3), ...c.slice(0, 3)].filter(f => Math.abs(f[0] - ix) < 170); if (!n.length) return; let s = P.get(k); if (!s) P.set(k, s = new Set()); for (const f of n) if (s.size < 14) s.add(f[1]); };
  let prev = null;
  for (const m of t.matchAll(/[\u1200-\u135A]+/g)) { const k = skel(m[0]); if (k.length >= 2) { if (k.length >= 3) add(k, m.index); if (prev && m.index - prev[1] < 6) add(prev[0] + '_' + k, m.index); prev = [k, m.index + m[0].length]; } else prev = null; }
  for (const m of t.toLowerCase().matchAll(/[a-zāēīōūǝäṣḥṭḫśšč'ʾʿ]{4,}/g)) { const k = m[0].normalize('NFD').replace(/[\u0300-\u036f'ʾʿ]/g, '').slice(0, 7); if (k.length >= 4) add(k, m.index); }
  return {P, ft: new Set(F.map(f => f[1]))};
};
// 3) CRUCE. A = libros EMML; YY = libros de fuera; pA = en cuantos EMML sale cada palabra
const cruza = (A, YY, pA, off = [0], tolN = 1) => {
  const vA = k => Math.min(Math.log(A.length / (pA.get(k) || 1)), 6.5), out = [];
  YY.forEach((w, j) => { if (!w.ft.size && !w.z.size) return;
    A.forEach((a, i) => {
      let dl = null;
      if (a.L.length && w.L.length) { dl = Math.min(...a.L.map(z => Math.min(...w.L.map(q => Math.abs(z - q))))); if (dl > tolN) return; }
      let nm = 0; for (const k of a.z) if (k.charCodeAt(0) >= 0x1200 && w.z.has(k)) nm += Math.min(vA(k), 5) * 0.4;   // nombres propios comunes
      let b = [-1];
      for (const s of off) {                                      // s = desfase de hojas
        const loc = new Map();
        for (const [k, fa] of a.P) { const v = vA(k), fw = w.P.get(k); if (v < 1 || !fw) continue; for (const x of fa) if (fw.has(x - 2 * s)) { const f = x >> 1; loc.set(f, (loc.get(f) || 0) + v / Math.sqrt(Math.sqrt(fa.size * fw.size) / 2.5)); break; } }
        let s1 = 0; for (const v of loc.values()) s1 += Math.min(v, 6);
        let m = 0; for (const t of a.ft) if (w.ft.has(t - 2 * s)) m++;
        const lam = a.ft.size * w.ft.size / (2 * (a.L.length ? Math.max(...a.L) : 200));
        const ll = m > lam ? m * Math.log(m / lam) - m + lam : 0;
        const q = s1 * 0.8 + 0.6 * ll; if (q > b[0]) b = [q, s, s1, ll, m];
      }
      const T = b[0] + Math.min(nm, 10) - (dl || 0) * 2 - (dl === null ? 3 : 0);
      if (T > 12) out.push([T, a.id, w.id, ...b.slice(1), nm, dl]);
    }); });
  return out.sort((x, y) => y[0] - x[0]);
};
// 4) Las mejores se miran UNA A UNA en el visor de vHMML. No bajar sus fotos por programa.
