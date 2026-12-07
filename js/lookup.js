// =============================================================
// lookup.js — 逆引き
//  1) 構成音（押さえた鍵）→ コード名（転回・分数・5度省略も考慮）
//  2) コード進行（コード名の並び）→ ライブラリ内の類似進行＋推定キー
// =============================================================
import { CHORD_TYPES, CHORD_BY_ID, parseChordSymbol, parseNote, pcOf, mod, chordSymbol, makeKey, MAJOR_KEYS } from './theory.js';
import { PROGRESSIONS } from './data.js';
import { progressionBars } from './build.js';
import { tones } from './voicing.js';

const ROOT_SPELL = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

/** midis → 候補 [{chord, name, score, note}] */
export function identify(midis) {
  if (midis.length < 2) return [];
  const sorted = [...midis].sort((a, b) => a - b);
  const pcs = new Set(sorted.map((m) => mod(m, 12)));
  const bassPc = mod(sorted[0], 12);
  const out = [];
  for (let r = 0; r < 12; r++) {
    for (const t of CHORD_TYPES) {
      const c = { root: parseNote(ROOT_SPELL[r]), type: t.id };
      const ts = tones(c);
      const tset = new Set(ts.map((x) => x.pc));
      const missing = ts.filter((x) => !pcs.has(x.pc));
      const extra = [...pcs].filter((p) => !tset.has(p));
      if (extra.length) continue;
      // 省略してよいのは 5度（と、テンション和音のルート）だけ
      const okMissing = missing.every((x) => (x.role === 'fifth' && x.iv === '5') || (x.role === 'root' && ts.length >= 5));
      if (!okMissing) continue;
      if (ts.length - missing.length < 2) continue;
      let score = 100 - missing.length * 15 - ts.length; // 単純な和音を優先
      let chord = c, note = '';
      if (r !== bassPc) {
        const bt = ts.find((x) => x.pc === bassPc);
        chord = { ...c, bass: bt ? bt.n : parseNote(ROOT_SPELL[bassPc]) };
        const inv = { third: '第1転回形', fifth: '第2転回形', seventh: '第3転回形' }[bt?.role] || 'テンションがベース';
        note = inv;
        score -= 8;
      } else note = '基本形';
      if (missing.length) note += `（${missing.map((x) => x.iv).join('・')}度 省略）`;
      out.push({ chord, name: chordSymbol(chord), score, note, typeName: t.name });
    }
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, 6);
}

// ---------- 進行の類似検索 ----------
const QCLASS = (type) => {
  if (['m', 'm7', 'm6', 'm9', 'madd9', 'mM7', 'm11'].includes(type)) return 'm';
  if (['7', '9', '13', '7b9', '7#9', '7#11', '7b13', '7sus4', 'aug7'].includes(type)) return '7';
  if (['dim', 'dim7', 'm7b5'].includes(type)) return 'o';
  if (type === 'aug') return '+';
  return 'M';
};
const sig = (c) => ({ pc: pcOf(c.root), q: QCLASS(c.type) });

/** text 例: "F G Em Am" / "Fmaj7 G7 Em7 Am" → 類似進行の候補 */
export function findSimilar(text) {
  const toks = text.split(/[\s,|→\-]+/).filter(Boolean);
  const input = toks.map((t) => parseChordSymbol(t)).filter(Boolean);
  if (input.length < 2) return { input, results: [] };
  const inSig = input.map(sig);
  const results = [];
  for (const p of PROGRESSIONS) {
    const lib = progressionBars(p, p.mode === 'minor' ? 'A' : 'C').flat().map((x) => sig(x.chord));
    const libTonic = p.mode === 'minor' ? 9 : 0;
    for (let tr = 0; tr < 12; tr++) {
      // tr: 入力をライブラリ側の調(C/Am)に合わせる移調量
      const a = inSig.map((s) => ({ pc: mod(s.pc + tr, 12), q: s.q }));
      const best = bestRun(a, lib);
      if (best >= 2) {
        const keyPc = mod(libTonic - tr, 12);
        results.push({ prog: p, run: best, score: best / Math.max(a.length, lib.length), keyPc });
      }
    }
  }
  // 進行ごとに最良の移調だけ残す
  const byProg = new Map();
  for (const r of results) if (!byProg.has(r.prog.id) || byProg.get(r.prog.id).score < r.score) byProg.set(r.prog.id, r);
  return { input, results: [...byProg.values()].sort((x, y) => y.score - x.score || y.run - x.run).slice(0, 6) };
}
/** 循環を考慮した最長一致（根音＋和音の性格） */
function bestRun(a, lib) {
  const L = lib.length;
  let best = 0;
  for (let s = 0; s < L; s++) {
    for (let i = 0; i < a.length; i++) {
      let k = 0;
      while (i + k < a.length && k < L && a[i + k].pc === lib[(s + k) % L].pc && a[i + k].q === lib[(s + k) % L].q) k++;
      best = Math.max(best, k);
    }
  }
  return best;
}
export const keyNameForPc = (pc, mode) => (mode === 'minor' ? ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'] : ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'])[mod(pc, 12)];
export { MAJOR_KEYS, makeKey, CHORD_BY_ID };
