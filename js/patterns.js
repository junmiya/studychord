// =============================================================
// patterns.js — 伴奏パターン（リズム × 手の役割）
//  パターンは「どの音を・いつ・どの長さで」だけを記述し、
//  実際の音はボイシング・エンジンが和音ごとに埋める。
//  → 1パターン × 全コード × 全調 × 全進行 に自動展開できる。
// =============================================================
import { fingerChord } from './fingering.js';
import { mod, pcOf, transposeNote } from './theory.js';
import { tones } from './voicing.js';

// 右手トークン: C=和音全体, n0..n3=下からの構成音, nT=最上音, r=休符, ARP=上下アルペジオ(展開)
// 左手トークン: B=左手ボイシング全体, R=ベース, O=オクターブ, 3/5/6/b7/8/10=ベースからの音程,
//               5d=5度下, LC=左手密集和音, l0..l2=左手密集和音の構成音, AP=次のルートへのアプローチ音
export const PATTERNS = [
  { id: 'whole', name: '全音符（ホールド）', level: '入門', meter: 4, genre: '全般',
    desc: '1小節に1回、和音を押さえて伸ばす。まずは指の形と転回形を覚える段階。',
    rh: [['w', 'C']], lh: [['w', 'B']] },
  { id: 'half', name: '2分音符', level: '入門', meter: 4, genre: '全般',
    desc: '1・3拍目で和音。ゆっくりした曲や讃美歌風の伴奏。',
    rh: [['h', 'C'], ['h', 'C']], lh: [['h', 'B'], ['h', 'B']] },
  { id: 'quarter', name: '4分刻み（4つ打ち）', level: '入門', meter: 4, genre: 'ポップス',
    desc: '右手で4分音符を刻み、左手は全音符。リズムキープの基本。',
    rh: [['q', 'C'], ['q', 'C'], ['q', 'C'], ['q', 'C']], lh: [['w', 'B']] },
  { id: '8beat', name: '8ビート', level: '初級', meter: 4, genre: 'ポップス/ロック',
    desc: '右手8分音符で刻み、左手は4分でルート。バンド曲の弾き語りの定番。',
    rh: Array(8).fill(['8', 'C']), lh: Array(4).fill(['q', 'R']), lhFingers: { R: 5 } },
  { id: 'r5', name: '左手ルート＋5度', level: '入門', meter: 4, genre: '全般',
    desc: '左手で「ルート＋5度」を同時に押さえる。オクターブより柔らかく、響きの土台が厚くなる。右手は4分。',
    rh: [['q', 'C'], ['q', 'C'], ['q', 'C'], ['q', 'C']], lh: [['h', 'R5'], ['h', 'R5']] },
  { id: '16beat', name: '16ビート', level: '中級', meter: 4, genre: 'ポップス/ファンク',
    desc: '16分の裏で右手を入れて細かいノリを出す。左手はドラムのバスドラムを意識した「付点8分＋16分」。',
    rh: [['8', 'C'], ['16', 'r'], ['16', 'C'], ['16', 'r'], ['16', 'C'], ['8', 'C'], ['8', 'C'], ['16', 'r'], ['16', 'C'], ['16', 'r'], ['16', 'C'], ['8', 'C']],
    lh: [['8d', 'R'], ['16', 'R'], ['8', 'r'], ['8', 'R'], ['8d', 'R'], ['16', 'R'], ['8', 'r'], ['8', 'R']], lhFingers: { R: 5 } },
  { id: 'synco', name: 'シンコペーション（3+3+2）', level: '初級', meter: 4, genre: 'ポップス/ロック',
    desc: '付点4分×2＋4分。両手同時に打鍵してノリを出す。サビの盛り上げに。',
    rh: [['qd', 'C'], ['qd', 'C'], ['q', 'C']], lh: [['qd', 'O'], ['qd', 'O'], ['q', 'O']] },
  { id: 'ballad', name: 'バラード（左手 R-5-8 分散）', level: '初級', meter: 4, genre: 'バラード',
    desc: '左手を「ルート・5度・オクターブ・5度」と分散。右手は2分音符で和音。',
    rh: [['h', 'C'], ['h', 'C']], lh: [['8', 'R'], ['8', '5'], ['8', '8'], ['8', '5'], ['8', 'R'], ['8', '5'], ['8', '8'], ['8', '5']],
    lhFingers: { R: 5, '5': 2, '8': 1 } },
  { id: 'romantic', name: 'ロマン派アルペジオ（R-5-10）', level: '中級', meter: 4, genre: 'バラード/クラシック',
    desc: '左手で10度まで広げる分散和音。ショパンのノクターン風。手が小さい場合は R-5-8 へ。',
    rh: [['w', 'C']], lh: [['8', 'R'], ['8', '5'], ['8', '10'], ['8', '5'], ['8', 'R'], ['8', '5'], ['8', '10'], ['8', '5']],
    lhFingers: { R: 5, '5': 2, '10': 1 } },
  { id: 'arp', name: '右手アルペジオ', level: '初級', meter: 4, genre: 'バラード',
    desc: '右手で構成音を上下に分散。指番号は「和音の形のまま」。左手は全音符で支える。',
    rh: 'ARP', lh: [['w', 'B']] },
  { id: 'alberti', name: 'アルベルティ・バス', level: '中級', meter: 4, genre: 'クラシック',
    desc: '左手の密集和音を「下・上・中・上」と分散。モーツァルト等の古典派の定番。',
    rh: [['h', 'C'], ['h', 'C']], lh: [['8', 'l0'], ['8', 'l2'], ['8', 'l1'], ['8', 'l2'], ['8', 'l0'], ['8', 'l2'], ['8', 'l1'], ['8', 'l2']] },
  { id: 'waltz', name: 'ワルツ（3拍子）', level: '初級', meter: 3, genre: 'ワルツ',
    desc: '1拍目にベース、2・3拍目に和音（ズン・チャッ・チャッ）。',
    rh: [['q', 'r'], ['q', 'C'], ['q', 'C']], lh: [['hd', 'R']], lhFingers: { R: 5 } },
  { id: 'bossa', name: 'ボサノバ', level: '中級', meter: 4, genre: 'ボサノバ',
    desc: '左手はルートと5度下を交互に、右手はシンコペーションで刻む。',
    rh: [['q', 'C'], ['8', 'r'], ['8', 'C'], ['8', 'r'], ['8', 'C'], ['q', 'r']],
    lh: [['qd', 'R'], ['8', 'R'], ['qd', '5d'], ['8', '5d']], lhFingers: { R: 1, '5d': 5 } },
  { id: 'shuffle', name: 'ブギウギ／シャッフル', level: '中級', meter: 4, genre: 'ブルース/ロックンロール', swing: true,
    desc: '左手「R-5-6-5」を跳ねたリズムで。右手は2・4拍のバックビート。12小節ブルースに。',
    rh: [['q', 'r'], ['q', 'C'], ['q', 'r'], ['q', 'C']],
    lh: [['8', 'R'], ['8', '5'], ['8', '6'], ['8', '5'], ['8', 'R'], ['8', '5'], ['8', '6'], ['8', '5']],
    lhFingers: { R: 5, '5': 2, '6': 1 } },
  { id: 'stride', name: 'ストライド', level: '上級', meter: 4, genre: 'ジャズ/ラグタイム', swing: true,
    desc: '左手が「低音オクターブ ↔ 中音域の和音」を跳躍。右手はメロディを想定し和音で代用。',
    rh: [['h', 'C'], ['h', 'C']], lh: [['q', 'O'], ['q', 'LC'], ['q', '5dO'], ['q', 'LC']] },
  { id: 'swing', name: 'スウィング（ツービート）', level: '中級', meter: 4, genre: 'ジャズ/スウィング', swing: true,
    desc: '左手は1・3拍にルートと5度（ベース役）、右手は2・4拍（ハイハット役）で和音。跳ねる8分で。',
    rh: [['q', 'r'], ['q', 'C'], ['q', 'r'], ['8', 'C'], ['8', 'C']], lh: [['h', 'R'], ['h', '5d']], lhFingers: { R: 1, '5d': 5 } },
  { id: 'charleston', name: 'チャールストン（ジャズ・コンピング）', level: '中級', meter: 4, genre: 'ジャズ', swing: true,
    desc: '付点4分＋8分（2拍目裏）の定番コンピング・リズム。シェル／ルートレスと組み合わせる。',
    rh: [['qd', 'C'], ['8', 'C'], ['h', 'r']], lh: [['qd', 'B'], ['8', 'B'], ['h', 'r']] },
  { id: 'walking', name: 'ウォーキング・ベース＋コンピング', level: '上級', meter: 4, genre: 'ジャズ', swing: true,
    desc: '左手は R-3-5-アプローチ音で次のコードへ。右手はチャールストンで和音。',
    rh: [['qd', 'C'], ['8', 'C'], ['h', 'r']], lh: [['q', 'R'], ['q', '3'], ['q', '5'], ['q', 'AP']],
    lhFingers: { R: 5, '3': 3, '5': 2, AP: 1 } },
];
export const PATTERN_BY_ID = Object.fromEntries(PATTERNS.map((p) => [p.id, p]));

export const DUR_BEATS = { w: 4, hd: 3, h: 2, qd: 1.5, q: 1, '8d': 0.75, '8': 0.5, '16': 0.25 };
const BEATS_TO_DUR = [[4, 'w'], [3, 'hd'], [2, 'h'], [1.5, 'qd'], [1, 'q'], [0.75, '8d'], [0.5, '8'], [0.25, '16']];
/** 任意の拍数を音価の並びに分割（休符・タイ無しで済むよう貪欲法） */
export function splitBeats(b) {
  const out = [];
  let rest = b;
  while (rest > 0.001) {
    const [v, d] = BEATS_TO_DUR.find(([v]) => v <= rest + 1e-6);
    out.push(d); rest -= v;
  }
  return out;
}

function arpEvents(len, beats) {
  const seq = [];
  for (let i = 0; i < len; i++) seq.push(i);
  for (let i = len - 2; i >= 1; i--) seq.push(i);
  const n = Math.round(beats / 0.5);
  return Array.from({ length: n }, (_, i) => ['8', 'n' + seq[i % seq.length]]);
}

/** パターンを [start, len] 区間に切り出す（1小節に2コードある場合など） */
function sliceEvents(events, len) {
  const out = [];
  let t = 0;
  for (const [d, tok] of events) {
    if (t >= len - 1e-6) break;
    const b = Math.min(DUR_BEATS[d], len - t);
    for (const dd of splitBeats(b)) out.push([dd, tok]);
    t += DUR_BEATS[d];
  }
  return out;
}

const above = (bass, chordTone) => bass.midi + mod(pcOf(chordTone.n) - pcOf(bass.n), 12);

/**
 * 1つのボイシング済み和音に対してパターンを実体化する
 * v: voiceProgression の要素, beats: その和音の長さ(拍), next: 次の和音(アプローチ音用)
 * 戻り値 { rh: [ev], lh: [ev] }  ev = {dur, beats, notes:[{n,midi}], fingers:[...], rest}
 */
export function realize(pattern, v, beats, next) {
  const rhEv = pattern.rh === 'ARP' ? arpEvents(v.rh.length, pattern.meter) : pattern.rh;
  const rh = sliceEvents(rhEv, beats).map(([d, tok]) => rhEvent(d, tok, v));
  const lh = sliceEvents(pattern.lh, beats).map(([d, tok], i, arr) => lhEvent(d, tok, v, pattern, next, arr));
  return { rh, lh };
}

function ev(d, notes, fingers) {
  return { dur: d, beats: DUR_BEATS[d], notes, fingers, rest: notes.length === 0 };
}
function rhEvent(d, tok, v) {
  if (tok === 'r') return ev(d, [], []);
  if (tok === 'C') return ev(d, v.rh, v.rhF);
  const idx = tok === 'nT' ? v.rh.length - 1 : Math.min(parseInt(tok.slice(1), 10), v.rh.length - 1);
  return ev(d, [v.rh[idx]], [v.rhF[idx]]);
}

function lhEvent(d, tok, v, pattern, next) {
  const chord = v.chord;
  const bass = v.lh[0];
  const ts = tones(chord);
  const find = (role) => ts.find((t) => t.role === role);
  const F = pattern.lhFingers || {};
  const one = (note, f) => ev(d, [note], [f]);
  switch (tok) {
    case 'r': return ev(d, [], []);
    case 'B': return ev(d, v.lh, v.lhF);
    case 'R': return one(bass, F.R ?? 5);
    case 'R5': {
      const t = find('fifth') || { n: transposeNote(chord.root, '5') };
      const notes = [bass, { n: t.n, midi: above(bass, t) }];
      return ev(d, notes, fingerChord(notes.map((x) => x.midi), 'L'));
    }
    case 'O': return ev(d, [bass, { ...bass, midi: bass.midi + 12 }], [5, 1]);
    case '5dO': {
      const f = find('fifth') || { n: transposeNote(chord.root, '5') };
      let m = above(bass, f) - 12;
      const lo = { n: f.n, midi: m };
      return ev(d, [lo, { ...lo, midi: m + 12 }], [5, 1]);
    }
    case 'LC': return ev(d, v.lc, v.lcF);
    case 'l0': case 'l1': case 'l2': {
      const i = Math.min(+tok[1], v.lc.length - 1);
      return one(v.lc[i], v.lcF[i]);
    }
    case 'AP': {
      if (!next) { const f = find('fifth') || find('third'); return one({ n: f.n, midi: above(bass, f) }, 2); }
      const nb = next.lh[0];
      // 次のルートの半音下（上行アプローチ）を、ベースの近くに置く
      const target = nb.midi - 1;
      let m = target;
      while (m - bass.midi > 9) m -= 12;
      while (bass.midi - m > 3) m += 12;
      const n = transposeNote(nb.n, '7'); // 半音下 = 長7度上の綴り
      return one({ n, midi: m }, m > bass.midi + 7 ? 1 : 3);
    }
    default: {
      // 音程トークン: 3, 5, 6, b7, 8, 10, 5d
      let note;
      if (tok === '8') note = { ...bass, midi: bass.midi + 12 };
      else if (tok === '10') { const t = find('third'); note = { n: t.n, midi: above(bass, t) + 12 }; }
      else if (tok === '3') { const t = find('third'); note = { n: t.n, midi: above(bass, t) }; }
      else if (tok === '5') { const t = find('fifth') || { n: transposeNote(chord.root, '5') }; note = { n: t.n, midi: above(bass, t) }; }
      else if (tok === '5d') { const t = find('fifth') || { n: transposeNote(chord.root, '5') }; note = { n: t.n, midi: above(bass, t) - 12 }; }
      else if (tok === '6') { const n = transposeNote(chord.root, '6'); note = { n, midi: bass.midi + mod(pcOf(n) - pcOf(bass.n), 12) }; }
      else if (tok === 'b7') { const n = transposeNote(chord.root, 'b7'); note = { n, midi: bass.midi + mod(pcOf(n) - pcOf(bass.n), 12) }; }
      return one(note, F[tok] ?? 3);
    }
  }
}
