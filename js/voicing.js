// =============================================================
// voicing.js — 転回形・ボイシング・ボイスリーディング
// =============================================================
import { CHORD_BY_ID, chordRoles, transposeNote, pcOf, mod, parseInterval } from './theory.js';
import { fingerChord } from './fingering.js';

/** 和音の構成音（綴り・音程・役割つき） */
export function tones(chord) {
  return chordRoles(chord.type).map((r) => ({ ...r, n: transposeNote(chord.root, r.iv), pc: mod(pcOf(chord.root) + r.semi, 12) }));
}
function tone(chord, iv, role = 'tension') {
  const n = transposeNote(chord.root, iv);
  return { iv, role, semi: parseInterval(iv).semi, n, pc: pcOf(n) };
}

/** 片手で掴める音数(最大4)に整理：ルート→5度の順で省略（ピアノ・リダクションの定石） */
export function reduceTones(ts, max = 4, keepRoot = true) {
  let out = ts.slice();
  if (out.length > max && !keepRoot) out = out.filter((t) => t.role !== 'root');
  if (out.length > max) out = out.filter((t) => !(t.role === 'fifth' && /^5$/.test(t.iv)));
  if (out.length > max) out = out.filter((t) => t.role !== 'root');
  if (out.length > max) out = out.slice(0, max);
  return out;
}

/** 音のセットを「最低音 = order[0]」から1オクターブ内に積み上げる（クローズ・ボイシング） */
export function stack(order, bottomMin) {
  const res = [];
  let prev = null;
  for (const t of order) {
    let m = prev === null ? mod(t.pc - bottomMin, 12) + bottomMin : prev + 1 + mod(t.pc - (prev + 1), 12);
    res.push({ n: t.n, midi: m, iv: t.iv, role: t.role });
    prev = m;
  }
  return res;
}
/** 回転(転回)の全候補 */
export function rotations(ts) {
  const sorted = ts.slice().sort((a, b) => mod(a.semi, 12) - mod(b.semi, 12));
  return sorted.map((_, i) => sorted.slice(i).concat(sorted.slice(0, i)));
}

export const INV_NAMES = ['基本形', '第1転回形', '第2転回形', '第3転回形', '第4転回形'];
export function inversionName(v, chord) {
  const bottom = v[0];
  if (bottom.role === 'root') return '基本形';
  const ts = tones(chord);
  const idx = ts.findIndex((t) => t.iv === bottom.iv);
  if (ts.length <= 4 && idx > 0) return INV_NAMES[idx];
  return `最低音 ${bottom.iv.replace('b', '♭').replace('#', '♯')}度`;
}

/** 辞典用：右手クローズ・ボイシングの全転回形（基本形の最低音は A3〜G#4） */
export function dictionaryInversions(chord) {
  const ts = reduceTones(tones(chord), 4, true);
  const rots = rotations(ts);
  // ルートから始まる回転を先頭に
  const ri = rots.findIndex((r) => r[0].role === 'root');
  const ordered = ri >= 0 ? rots.slice(ri).concat(rots.slice(0, ri)) : rots;
  const rootPc = pcOf(chord.root);
  const base = mod(rootPc - 57, 12) + 57; // A3..G#4
  return ordered.map((order) => {
    const firstPc = order[0].pc;
    const bottom = base + mod(firstPc - rootPc, 12);
    return stack(order, bottom);
  });
}

/** 左手ベース（ルート or 分数コードのベース）。範囲 E2〜D#3 */
export function bassNote(chord, lo = 40) {
  const n = chord.bass || chord.root;
  const m = mod(pcOf(n) - lo, 12) + lo;
  return { n, midi: m, iv: chord.bass ? 'bass' : '1', role: 'root' };
}

// ---------- ボイスリーディング ----------
function movement(a, b) {
  if (!a || !a.length) return 0;
  const am = a.map((x) => x.midi), bm = b.map((x) => x.midi);
  if (am.length === bm.length) return am.reduce((s, m, i) => s + Math.abs(m - bm[i]), 0);
  const d1 = am.reduce((s, m) => s + Math.min(...bm.map((x) => Math.abs(x - m))), 0);
  const d2 = bm.reduce((s, m) => s + Math.min(...am.map((x) => Math.abs(x - m))), 0);
  return (d1 + d2) / 2;
}
const center = (v) => v.reduce((s, x) => s + x.midi, 0) / v.length;

/** 候補の中から前の和音に最も近いものを選ぶ */
export function chooseVoicing(ts, prev, { lo, hi, target, topMax = 127 }) {
  const cands = [];
  for (const order of rotations(ts)) {
    for (let b = lo; b <= hi; b++) {
      if (mod(b, 12) !== order[0].pc) continue;
      const v = stack(order, b);
      if (v[v.length - 1].midi > topMax) continue;
      cands.push(v);
    }
  }
  let best = null, bc = Infinity;
  for (const v of cands) {
    const c = center(v);
    let cost = prev ? movement(prev, v) : Math.abs(c - target) * 0.5;
    cost += Math.max(0, Math.abs(c - target) - 6) * 0.6; // 音域から離れすぎない
    if (cost < bc) { bc = cost; best = v; }
  }
  return best;
}

// ---------- ボイシング・ファミリー（伴奏スタイルの「手の形」） ----------
const ADD9_OK = ['maj', 'm', 'maj7', 'm7', '7', '6', 'm6', 'mM7'];
function withNine(chord, ts) {
  if (ts.some((t) => t.iv.includes('9'))) return ts;
  if (!ADD9_OK.includes(chord.type)) return ts;
  return ts.concat([tone(chord, '9')]);
}
function jazzUpper(chord) {
  // ルートを除き、9度を加え、属七は5度を13度に置換（ルートレス A/B 型の素材）
  let ts = tones(chord).filter((t) => t.role !== 'root');
  if (chord.type === 'maj') ts = ts.concat([tone(chord, '6')]);
  if (chord.type === 'm') ts = ts.concat([tone(chord, 'b7')]);
  ts = withNine(chord, ts);
  if (chord.type === '7') ts = ts.filter((t) => t.iv !== '5').concat([tone(chord, '13')]);
  return reduceTones(ts, 4, false);
}

export const VOICING_FAMILIES = [
  { id: 'basic', name: '基本形のみ（入門）', desc: '右手は常に基本形、左手はルート単音。転回形を使わないので手が大きく跳ぶ＝比較用。' },
  { id: 'pop', name: 'ポップス標準', desc: '左手オクターブのルート、右手は転回形を自動選択（最小移動）。J-POP・弾き語りの基本形。' },
  { id: 'keyboard', name: '鍵盤和声（3声＋バス）', desc: '左手バス単音、右手3声の密集配置。和声学の「キーボード・スタイル」。7thは5度を省略。' },
  { id: 'spread', name: 'スプレッド（オープン）', desc: '左手ルート＋5度、右手に3度・7度・9度。バラードで広がりのある響き。' },
  { id: 'shell', name: 'ジャズ・シェル', desc: '左手ルート＋7度(または3度)、右手に残りのガイドトーン＋テンション。' },
  { id: 'rootless', name: 'ルートレス（A/B型）', desc: '左手ベース、右手にビル・エヴァンス型ルートレス・ボイシング（3-5-7-9 / 7-9-3-5）を交互に。' },
];

/**
 * 進行全体をボイシング（前の和音を見ながら）
 * 戻り値: [{chord, rh:[...], lh:[...], lc:[...], rhF, lhF, lcF}]
 */
export function voiceProgression(chords, familyId) {
  let prevRH = null, prevLC = null, prevShell = null;
  return chords.map((chord) => {
    const bass = bassNote(chord);
    let rh, lh;
    const all = tones(chord);
    switch (familyId) {
      case 'basic': {
        const ts = reduceTones(all, 4, true);
        const ord = rotations(ts).find((r) => r[0].role === 'root') || rotations(ts)[0];
        rh = stack(ord, mod(pcOf(chord.root) - 57, 12) + 57);
        lh = [bassNote(chord, 43)];
        break;
      }
      case 'keyboard': {
        let ts = reduceTones(all, 4, true);
        if (ts.length > 3) ts = ts.filter((t) => !(t.role === 'fifth' && t.iv === '5'));
        if (ts.length > 3) ts = ts.filter((t) => t.role !== 'root');
        if (ts.length > 3) ts = ts.slice(0, 3);
        rh = chooseVoicing(ts, prevRH, { lo: 57, hi: 69, target: 66, topMax: 79 });
        lh = [bassNote(chord, 43)];
        break;
      }
      case 'spread': {
        const fifth = all.find((t) => t.role === 'fifth') || tone(chord, '5');
        lh = [bass, { n: fifth.n, midi: bass.midi + mod(fifth.pc - pcOf(bass.n), 12), iv: fifth.iv, role: 'fifth' }];
        let up = all.filter((t) => t.role !== 'root' && t.role !== 'fifth');
        up = withNine(chord, up);
        if (up.length < 3) up = up.concat([tone(chord, '1', 'root')]);
        up = reduceTones(up, 4, false);
        rh = chooseVoicing(up, prevRH, { lo: 59, hi: 71, target: 69, topMax: 81 });
        break;
      }
      case 'shell': {
        const third = all.find((t) => t.role === 'third');
        const sev = all.find((t) => t.role === 'seventh');
        let opts = [third, sev].filter(Boolean);
        if (!opts.length) opts = all.filter((t) => t.role !== 'root').slice(0, 1); // パワーコード等: 5度でシェル
        let best = null, bc = Infinity;
        for (const g of opts) {
          const gm = bass.midi + mod(g.pc - pcOf(bass.n), 12);
          const cand = [bass, { n: g.n, midi: gm, iv: g.iv, role: g.role }];
          const c = prevShell ? Math.abs(prevShell[1].midi - gm) : (g === sev ? 0 : 1);
          if (c < bc) { bc = c; best = cand; }
        }
        lh = best;
        prevShell = lh;
        let up = jazzUpper(chord).filter((t) => t.pc !== pcOf(lh[1].n));
        if (!up.length) up = all;
        rh = chooseVoicing(up, prevRH, { lo: 59, hi: 71, target: 68, topMax: 81 });
        break;
      }
      case 'rootless': {
        lh = [bassNote(chord, 38)];
        rh = chooseVoicing(jazzUpper(chord), prevRH, { lo: 55, hi: 67, target: 64, topMax: 79 });
        break;
      }
      case 'pop':
      default: {
        lh = [bassNote(chord, 36)];
        lh.push({ ...lh[0], midi: lh[0].midi + 12 });
        const ts = reduceTones(all, 4, true);
        rh = chooseVoicing(ts, prevRH, { lo: 55, hi: 68, target: 66, topMax: 79 });
      }
    }
    // 左手の密集3和音（アルベルティ・ストライド用）
    const triad = all.filter((t) => ['root', 'third', 'fifth'].includes(t.role));
    const lc = chooseVoicing(triad.length < 2 ? all.slice(0, 3) : triad, prevLC, { lo: 47, hi: 57, target: 53, topMax: 64 });
    prevRH = rh; prevLC = lc;
    return {
      chord, rh, lh, lc,
      rhF: fingerChord(rh.map((x) => x.midi), 'R'),
      lhF: fingerChord(lh.map((x) => x.midi), 'L'),
      lcF: fingerChord(lc.map((x) => x.midi), 'L'),
    };
  });
}

/** 進行内の右手の総移動量（半音）= ボイスリーディングの滑らかさ指標 */
export function totalMovement(voiced) {
  let s = 0;
  for (let i = 1; i < voiced.length; i++) s += movement(voiced[i - 1].rh, voiced[i].rh);
  return Math.round(s);
}

// ---------- 押さえ方バリエーション（辞典用） ----------
const PRIO = { third: 0, seventh: 1, tension: 2, fifth: 3, root: 4 };
/** 右手: メロディ（トップノート）ごとに 密集／オクターブ／6度／3度 の型を列挙 */
export function rhVariations(chord) {
  const ts = reduceTones(tones(chord), 4, true);
  const out = [];
  const seen = new Set();
  const push = (label, top, notes, group) => {
    const v = notes.slice().sort((a, b) => a.midi - b.midi);
    const sig = v.map((x) => x.midi).join(',');
    if (seen.has(sig)) return;
    seen.add(sig);
    out.push({ label, top, group, v });
  };
  const topSorted = ts.slice().sort((a, b) => mod(a.pc - 7, 12) - mod(b.pc - 7, 12));
  for (const t of topSorted) {
    const topMidi = mod(t.pc - 67, 12) + 67; // G4〜F#5
    const topNote = { n: t.n, midi: topMidi, iv: t.iv, role: t.role };
    const below = (semis) => ts.filter((x) => x !== t && semis.includes(mod(topMidi - x.pc, 12)))
      .map((x) => ({ n: x.n, midi: topMidi - mod(topMidi - x.pc, 12), iv: x.iv, role: x.role }));
    const tl = t.iv.replace('b', '♭').replace('#', '♯');
    // 密集（その音がトップになる転回形）
    const order = rotations(ts).find((r) => r[r.length - 1].pc === t.pc);
    if (order) {
      const st = stack(order, topMidi - 13);
      const shift = topMidi - st[st.length - 1].midi;
      push(`トップ${tl}・密集`, tl, st.map((x) => ({ ...x, midi: x.midi + shift })), 'close');
    }
    // オクターブ型（メロディをオクターブで重ね、間に和音を入れる）
    if (ts.length <= 4) {
      const inner = ts.filter((x) => x.pc !== t.pc).map((x) => ({ n: x.n, midi: topMidi - 12 + mod(x.pc - (topMidi - 12), 12), iv: x.iv, role: x.role }))
        .filter((x) => x.midi > topMidi - 12 && x.midi < topMidi)
        .sort((a, b) => PRIO[a.role] - PRIO[b.role]).slice(0, 2).sort((a, b) => a.midi - b.midi);
      push(`トップ${tl}・オクターブ`, tl, [{ ...topNote, midi: topMidi - 12 }, ...inner, topNote], 'octave');
    }
    // 6度型（2音）
    const s6 = below([8, 9]);
    if (s6.length) push(`トップ${tl}・6度`, tl, [s6[0], topNote], 'sixth');
    // 3度型（2音）
    const s3 = below([3, 4]);
    if (s3.length) push(`トップ${tl}・3度`, tl, [s3[0], topNote], 'third');
  }
  // add9 の響かせ方
  if (['maj', 'm', 'add9', 'madd9', 'maj7', 'm7', '6', 'm6', '7'].includes(chord.type)) {
    const t9 = tone(chord, '9');
    const third = tones(chord).find((x) => x.role === 'third');
    const fifth = tones(chord).find((x) => x.role === 'fifth');
    const root = tones(chord).find((x) => x.role === 'root');
    const b = mod(t9.pc - 60, 12) + 60;
    const cl = stack([t9, third, fifth].map((x) => ({ ...x })), b);
    push('add9・9度と3度を隣接', '9', cl, 'add9');
    const top9 = stack([third, fifth, root, t9], mod(third.pc - 62, 12) + 62);
    push('add9・9度をトップに', '9', top9, 'add9');
  }
  return out;
}

/** 左手: ルート単音／オクターブ／ルート+5度／R-5-8／10度／密集和音 */
export function lhVariations(chord) {
  const b = bassNote(chord, 36);
  const all = tones(chord);
  const fifth = all.find((t) => t.role === 'fifth') || tone(chord, '5');
  const third = all.find((t) => t.role === 'third');
  const up = (t, base, add = 0) => ({ n: t.n, midi: base.midi + mod(t.pc - pcOf(base.n), 12) + add, iv: t.iv, role: t.role });
  const res = [
    { label: 'ルート単音', v: [b] },
    { label: 'オクターブ', v: [b, { ...b, midi: b.midi + 12 }] },
    { label: 'ルート＋5度', v: [b, up(fifth, b)] },
    { label: 'R-5-8', v: [b, up(fifth, b), { ...b, midi: b.midi + 12 }] },
  ];
  if (third) res.push({ label: '10度（R+3度上）', v: [b, up(third, b, 12)] });
  const triad = all.filter((t) => ['root', 'third', 'fifth'].includes(t.role));
  res.push({ label: '密集和音', v: chooseVoicing(triad, null, { lo: 47, hi: 57, target: 53, topMax: 64 }) });
  return res;
}
