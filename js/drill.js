// =============================================================
// drill.js — 即伴奏ドリルの組み立て
//  メロディ（度数）＋コード譜（ディグリー）＋レベル → 楽譜データと演奏データ
// =============================================================
import { makeKey, degreeNote, degreeToChord, chordSymbol, degreeDisplay, pcOf, mod } from './theory.js';
import { tones, voiceProgression, bassNote } from './voicing.js';
import { PATTERN_BY_ID, realize, splitBeats, DUR_BEATS } from './patterns.js';
import { fingerMelody } from './fingering.js';

const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
/** 曲の拍子（4/4 か 3/4）。省略時は4拍子 */
export const songMeter = (song) => song.meter || 4;

/** ドリル専用のパターン（3拍子用） */
const DRILL_PATTERNS = {
  r5_3: { id: 'r5_3', name: '左手ルート＋5度（3拍子）', meter: 3, rh: [['hd', 'r']], lh: [['hd', 'R5']] },
  waltzL: { id: 'waltzL', name: 'ワルツ（左手でズン・チャッ・チャッ）', meter: 3, rh: [['hd', 'r']], lh: [['q', 'R'], ['q', 'LC'], ['q', 'LC']], lhFingers: { R: 5 } },
};
export const getPattern = (id) => PATTERN_BY_ID[id] || DRILL_PATTERNS[id];
const TOKEN = /^(r|(b|#)?([1-7])([+-]*)):(w|hd|h|qd|q|8d|8|16)$/;

/** メロディ文字列を、調に合わせて音（綴り＋MIDI）に変換。オクターブは自動で弾きやすい高さに */
export function melodyNotes(song, key) {
  const tonicBase = 60 + mod(pcOf(key.tonic), 12); // 主音を C4〜B4 に
  const raw = [];
  song.bars.forEach((bar, bi) => {
    let beat = 0;
    bar.mel.trim().split(/\s+/).forEach((tok) => {
      const m = TOKEN.exec(tok);
      if (!m) throw new Error(`メロディの書式エラー: ${song.id} ${bi + 1}小節 "${tok}"`);
      const dur = m[5], beats = DUR_BEATS[dur];
      if (m[1] === 'r') raw.push({ bar: bi, beat, beats, dur, rest: true });
      else {
        const acc = m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0;
        const deg = +m[3] - 1;
        const oct = (m[4].match(/\+/g) || []).length - (m[4].match(/-/g) || []).length;
        const n = degreeNote(key, deg, acc);
        raw.push({ bar: bi, beat, beats, dur, n, midi: tonicBase + MAJOR_SCALE[deg] + acc + 12 * oct });
      }
      beat += beats;
    });
    if (Math.abs(beat - songMeter(song)) > 1e-6) throw new Error(`拍数エラー: ${song.id} ${bi + 1}小節 = ${beat}拍`);
  });
  // 旋律の中心が B♭4〜E5 付近に来るよう、オクターブを選ぶ（下に和音を足せる高さ）
  const ms = raw.filter((x) => !x.rest).map((x) => x.midi);
  const lo = Math.min(...ms), hi = Math.max(...ms);
  let best = 0, bc = Infinity;
  for (const sh of [-12, 0, 12]) {
    const c = Math.abs((lo + hi) / 2 + sh - 72) + (lo + sh < 63 ? 20 : 0) + (hi + sh > 84 ? 20 : 0);
    if (c < bc) { bc = c; best = sh; }
  }
  raw.forEach((x) => { if (!x.rest) x.midi += best; });
  return raw;
}

/** コード譜：小節ごとのコード（拍位置つき） */
export function chartBars(song, key) {
  const meter = songMeter(song);
  return song.bars.map((bar) => {
    // 4拍子で2コード = 2拍ずつ、3拍子で2コード = 2拍＋1拍
    const lens = bar.ch.length === 1 ? [meter] : meter === 3 ? [2, 1] : bar.ch.map(() => meter / bar.ch.length);
    let b = 0;
    return bar.ch.map((d) => { const it = { chord: degreeToChord(key, d), key, degree: d, degreeShort: degreeDisplay(d), beat: b, beats: lens[0] }; b += it.beats; lens.shift(); return it; });
  });
}

/** メロディの下に足す和音の音（3度・7度を優先、メロディと半音でぶつからない） */
function harmonyUnder(chord, mel) {
  if (mel.midi < 58) return [];
  const want = mel.midi < 63 ? 1 : 2;
  const ts = tones(chord);
  const order = ['third', 'seventh', 'fifth', 'root'];
  const cands = order.flatMap((r) => ts.filter((t) => t.role === r));
  const picked = [];
  for (const t of cands) {
    if (picked.length >= want) break;
    if (t.pc === pcOf(mel.n) || picked.some((p) => pcOf(p.n) === t.pc)) continue;
    let m = mel.midi - mod(mel.midi - t.pc, 12);
    if (m === mel.midi) m -= 12;
    if (mel.midi - m === 1) continue;           // メロディと短2度でぶつかる音は避ける
    if (m < 55) continue;
    picked.push({ n: t.n, midi: m });
  }
  return picked.sort((a, b) => a.midi - b.midi);
}

/** 左手の候補パターン（Lv4）と、弾き語りの伴奏パターン（Lv5） */
export const LH_PATTERNS = ['r5', 'ballad', '8beat', 'synco', 'alberti', 'bossa', 'romantic', '16beat'].filter((id) => PATTERN_BY_ID[id]);
export const ACC_PATTERNS = Object.values(PATTERN_BY_ID).filter((p) => p.meter === 4 && !p.swing).map((p) => p.id);
export const lhPatternsFor = (song) => (songMeter(song) === 3 ? ['waltzL', 'r5_3'] : LH_PATTERNS);
export const accPatternsFor = (song) => (songMeter(song) === 3 ? Object.values(PATTERN_BY_ID).filter((p) => p.meter === 3).map((p) => p.id) : ACC_PATTERNS);
export const defaultPattern = (song, level) => (level === 4 ? lhPatternsFor(song)[songMeter(song) === 3 ? 0 : 1] : accPatternsFor(song).includes('8beat') ? '8beat' : accPatternsFor(song)[0]);

/** 小節ごとのコード（拍の長さつき）にパターンを当てはめる（弾き語り伴奏 Lv5 用） */
function arrangeBars(bars, pattern, voiced, meter) {
  const measures = [], events = [];
  let ci = 0;
  bars.forEach((bar, bi) => {
    const m = { key: bar[0].key, meter, chords: [], rh: [], lh: [] };
    bar.forEach((c) => {
      const v = voiced[ci];
      const r = realize(pattern, v, c.beats, voiced[ci + 1]);
      m.chords.push({ symbol: chordSymbol(c.chord), degree: degreeDisplay(c.degree), beat: c.beat });
      const start = bi * meter + c.beat;
      for (const [hand, evs] of [['R', r.rh], ['L', r.lh]]) {
        let t = start;
        evs.forEach((e) => {
          (hand === 'R' ? m.rh : m.lh).push(e);
          if (!e.rest) events.push({ beat: t, beats: e.beats, hand, notes: e.notes, fingers: e.fingers, chordIndex: ci, measure: bi });
          t += e.beats;
        });
      }
      events.push({ beat: start, beats: c.beats, hand: 'chord', chordIndex: ci, measure: bi, v });
      ci++;
    });
    measures.push(m);
  });
  return { measures, events, totalBeats: bars.length * meter, voiced, swing: !!pattern.swing, meter };
}

/**
 * 模範伴奏（答え）を組み立てる
 * 戻り値 { measures, events, totalBeats, meter, swing, lead } — lead はリードシート（メロディ＋コード）
 */
export function arrangeDrill(song, tonic, level, patternId) {
  const key = makeKey(tonic, 'major');
  const mel = melodyNotes(song, key);
  const bars = chartBars(song, key);
  const flat = bars.flat();
  const chords = flat.map((c) => c.chord);
  const meter = songMeter(song);

  // リードシート（メロディだけ）
  const lead = { measures: [], events: [], totalBeats: bars.length * meter, meter, swing: false };
  bars.forEach((bar, bi) => {
    const notes = mel.filter((x) => x.bar === bi);
    lead.measures.push({
      key, meter, chords: bar.map((c) => ({ symbol: chordSymbol(c.chord), degree: degreeDisplay(c.degree), beat: c.beat })),
      rh: notes.map((x) => x.rest ? { dur: x.dur, beats: x.beats, notes: [], fingers: [], rest: true } : { dur: x.dur, beats: x.beats, notes: [x], fingers: [] }),
      lh: [],
    });
  });
  let ci = 0;
  bars.forEach((bar, bi) => bar.forEach((c) => {
    lead.events.push({ beat: bi * meter + c.beat, beats: c.beats, hand: 'chord', chordIndex: ci++, measure: bi });
  }));
  mel.forEach((x) => { if (!x.rest) lead.events.push({ beat: x.bar * meter + x.beat, beats: x.beats, hand: 'R', notes: [x], fingers: [], measure: x.bar, vel: 0.85 }); });

  // Lv5（弾き語り）：伴奏は通常のパターン、メロディは別に鳴らす
  if (level === 5) {
    const pat = getPattern(accPatternsFor(song).includes(patternId) ? patternId : defaultPattern(song, 5));
    const arr = arrangeBars(bars, pat, voiceProgression(chords, 'pop'), meter);
    return { ...arr, meter, lead, melodyEvents: lead.events.filter((e) => e.hand === 'R') };
  }

  // Lv1〜4：右手＝メロディ（Lv3以上はコードの頭で和音）、左手＝ルート／パターン
  const harmonize = level >= 3;
  const items = mel.map((x) => {
    if (x.rest) return null;
    const ch = bars[x.bar].find((c) => Math.abs(c.beat - x.beat) < 1e-6);
    const under = harmonize && ch ? harmonyUnder(ch.chord, x) : [];
    return { x, notes: [...under, x] };
  });
  const fingerItems = [];
  items.forEach((it, i) => {
    if (!it) return;
    fingerItems.push({ midis: it.notes.map((n) => n.midi), restBefore: i > 0 && !items[i - 1] });
  });
  const fingers = fingerMelody(fingerItems);
  let fi = 0;
  items.forEach((it) => { if (it) it.fingers = fingers[fi++]; });

  const v = voiceProgression(chords, 'keyboard').map((vv) => {
    // 左手は少し低め（E2〜D♯3）にして、右手の和音とぶつからないようにする
    const b = bassNote(vv.chord, 40);
    // 左手の密集和音（ワルツ・アルベルティ用）はベースより上に置く
    let lc = vv.lc;
    while (lc.length && Math.min(...lc.map((x) => x.midi)) <= b.midi + 2) lc = lc.map((x) => ({ ...x, midi: x.midi + 12 }));
    return { ...vv, lh: [b], lhF: [5], lc };
  });
  const lhList = lhPatternsFor(song);
  const lhPattern = level === 1 ? null : level === 4 ? getPattern(lhList.includes(patternId) ? patternId : defaultPattern(song, 4)) : getPattern(meter === 3 ? 'r5_3' : 'r5');

  const measures = [], events = [];
  ci = 0;
  bars.forEach((bar, bi) => {
    const m = { key, meter, chords: lead.measures[bi].chords, rh: [], lh: [] };
    mel.forEach((x, i) => {
      if (x.bar !== bi) return;
      if (x.rest) { m.rh.push({ dur: x.dur, beats: x.beats, notes: [], fingers: [], rest: true }); return; }
      const it = items[i];
      m.rh.push({ dur: x.dur, beats: x.beats, notes: it.notes, fingers: it.fingers });
      events.push({ beat: bi * meter + x.beat, beats: x.beats, hand: 'R', notes: it.notes, fingers: it.fingers, measure: bi, vel: 0.8 });
    });
    bar.forEach((c) => {
      const vv = v[ci];
      let lh;
      if (!lhPattern) lh = splitBeats(c.beats).map((d) => ({ dur: d, beats: DUR_BEATS[d], notes: vv.lh, fingers: [5] }));
      else lh = realize(lhPattern, vv, c.beats, v[ci + 1]).lh;
      // 左手が右手（メロディ・和音）の音域にぶつかる場合は、その和音の間だけ左手を1オクターブ下げる
      const rhLow = Math.min(...mel.filter((x) => !x.rest && x.bar === bi && x.beat + x.beats > c.beat + 1e-6 && x.beat < c.beat + c.beats - 1e-6)
        .flatMap((x) => items[mel.indexOf(x)].notes.map((n) => n.midi)), 999);
      const lhHigh = Math.max(...lh.flatMap((e) => e.notes.map((n) => n.midi)), 0);
      if (lhHigh >= rhLow && Math.min(...lh.flatMap((e) => e.notes.map((n) => n.midi))) - 12 >= 28) {
        lh = lh.map((e) => ({ ...e, notes: e.notes.map((n) => ({ ...n, midi: n.midi - 12 })) }));
      }
      let t = bi * meter + c.beat;
      lh.forEach((e) => {
        m.lh.push(e);
        if (!e.rest) events.push({ beat: t, beats: e.beats, hand: 'L', notes: e.notes, fingers: e.fingers, measure: bi });
        t += e.beats;
      });
      events.push({ beat: bi * meter + c.beat, beats: c.beats, hand: 'chord', chordIndex: ci, measure: bi, v: vv });
      ci++;
    });
    measures.push(m);
  });
  return { measures, events, totalBeats: bars.length * meter, meter, swing: false, voiced: v, lead, melodyEvents: [] };
}

/** 練習用：メロディ（任意）＋メトロノーム（任意）だけの演奏データ */
export function practiceTrack(drill, { melody = true, click = true } = {}) {
  const evs = drill.lead.events.filter((e) => e.hand === 'chord' || (melody && e.hand === 'R'));
  if (click) for (let b = 0; b < drill.lead.totalBeats; b++) evs.push({ beat: b, beats: 0, hand: 'click', accent: b % drill.meter === 0 });
  return { measures: drill.lead.measures, events: evs, totalBeats: drill.lead.totalBeats, meter: drill.meter, swing: false };
}

/** 模範演奏：答えの伴奏（Lv5 はメロディも重ねる） */
export function answerTrack(drill) {
  return { ...drill, events: [...drill.events, ...(drill.melodyEvents || [])] };
}
