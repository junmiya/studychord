// =============================================================
// player.js — 進行 × パターン × ボイシング を「楽譜データ＋演奏データ」に組み立て、
//             再生しながら鍵盤・楽譜を同期ハイライトする
// =============================================================
import { voiceProgression } from './voicing.js';
import { realize } from './patterns.js';
import { chordSymbol, degreeDisplay } from './theory.js';
import { getCtx, playNote, preload, playClick } from './audio.js';

/**
 * bars: [[{chord, key, label?, sub?}]] ／ pattern ／ familyId
 * 戻り値: { measures (score用), events (再生用), totalBeats, voiced }
 */
export function arrange(bars, pattern, familyId) {
  return arrangeWith(bars, pattern, (chords) => voiceProgression(chords, familyId));
}

/** voicer: (chords) => voiced[] を差し替えられる版（オーケストレーションの配置などで使用） */
export function arrangeWith(bars, pattern, voicer) {
  const meter = pattern.meter;
  // 3拍子で1小節2コードは、1コード1小節に展開
  let bs = bars;
  if (meter === 3) bs = bars.flatMap((b) => (b.length > 1 ? b.map((c) => [c]) : [b]));
  const flat = bs.flat();
  const voiced = voicer(flat.map((c) => c.chord));
  const measures = [], events = [];
  let ci = 0, beat0 = 0, prevKey = null;
  bs.forEach((bar) => {
    const per = meter / bar.length;
    const m = { key: bar[0].key, prevKey, meter, chords: [], rh: [], lh: [], label: bar[0].label };
    bar.forEach((item, j) => {
      const v = voiced[ci];
      const next = voiced[ci + 1];
      const r = realize(pattern, v, per, next);
      m.chords.push({ symbol: chordSymbol(item.chord), degree: item.degree ? degreeDisplay(item.degree) : '', sub: item.sub, beat: j * per });
      const start = beat0 + j * per;
      for (const [hand, evs] of [['R', r.rh], ['L', r.lh]]) {
        let t = start;
        evs.forEach((e) => {
          (hand === 'R' ? m.rh : m.lh).push(e);
          if (!e.rest) events.push({ beat: t, beats: e.beats, hand, notes: e.notes, fingers: e.fingers, chordIndex: ci, measure: measures.length });
          t += e.beats;
        });
      }
      events.push({ beat: start, beats: per, hand: 'chord', chordIndex: ci, measure: measures.length, v });
      ci++;
    });
    prevKey = m.key;
    measures.push(m);
    beat0 += meter;
  });
  return { measures, events, totalBeats: beat0, voiced, swing: !!pattern.swing, meter };
}

function swingBeat(b, swing) {
  if (!swing) return b;
  const w = Math.floor(b + 1e-9), f = b - w;
  const g = f < 0.5 ? f * (4 / 3) : 2 / 3 + (f - 0.5) * (2 / 3);
  return w + g;
}

export class Transport {
  constructor() { this.playing = false; this.listeners = {}; }
  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); return this; }
  emit(ev, ...a) { (this.listeners[ev] || []).forEach((f) => f(...a)); }

  /** countIn: 再生前に鳴らすカウントの拍数（0で無し）。arr.events の hand:'click' はメトロノーム */
  async play(arr, { tempo = 90, loop = false, countIn = 0 } = {}) {
    this.stop();
    const ctx = getCtx();
    this.arr = arr; this.tempo = tempo; this.loop = loop;
    const midis = arr.events.flatMap((e) => (e.notes ? e.notes.map((n) => n.midi) : []));
    this.emit('loading', true);
    await preload(midis);
    this.emit('loading', false);
    this.playing = true;
    this.spb = 60 / tempo;
    this.t0 = ctx.currentTime + 0.12 + (countIn || 0) * this.spb;
    for (let i = 0; i < (countIn || 0); i++) playClick(this.t0 - (countIn - i) * this.spb, i % (arr.meter || 4) === 0);
    this.cycle = 0;
    this.nextIdx = 0;
    this.sorted = arr.events.slice().sort((a, b) => a.beat - b.beat);
    this.timer = setInterval(() => this.schedule(), 25);
    this.schedule();
    const tick = () => {
      if (!this.playing) return;
      const now = getCtx().currentTime;
      const loopLen = arr.totalBeats * this.spb;
      let el = now - this.t0;
      if (el >= 0) {
        const cyc = Math.floor(el / loopLen);
        const within = el - cyc * loopLen;
        // within(秒) → 拍（スウィングは表示上ほぼ影響しないので線形）
        const beat = within / this.spb;
        const active = this.sorted.filter((e) => e.notes && e.hand !== 'chord' && swingBeat(e.beat, arr.swing) <= beat + 1e-3 && beat < swingBeat(e.beat + e.beats, arr.swing) - 0.02);
        const chordEv = this.sorted.filter((e) => e.hand === 'chord' && e.beat <= beat + 1e-3).pop();
        this.emit('frame', { beat, active, chordEv, measure: chordEv ? chordEv.measure : 0 });
        if (!this.loop && el >= loopLen) { this.stop(); return; }
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
    this.emit('state', true);
  }

  schedule() {
    const ctx = getCtx();
    const ahead = ctx.currentTime + 0.2;
    const arr = this.arr;
    const loopLen = arr.totalBeats * this.spb;
    while (this.playing) {
      if (this.nextIdx >= this.sorted.length) {
        if (!this.loop) return;
        this.cycle++; this.nextIdx = 0;
      }
      const e = this.sorted[this.nextIdx];
      const when = this.t0 + this.cycle * loopLen + swingBeat(e.beat, arr.swing) * this.spb;
      if (when > ahead) return;
      if (e.hand === 'click') playClick(Math.max(when, ctx.currentTime), !!e.accent);
      else if (e.notes) {
        const dur = (swingBeat(e.beat + e.beats, arr.swing) - swingBeat(e.beat, arr.swing)) * this.spb * 0.96;
        const vel = e.vel ?? (e.hand === 'L' ? 0.72 : 0.62);
        e.notes.forEach((n) => playNote(n.midi, Math.max(when, ctx.currentTime), dur, vel));
      }
      this.nextIdx++;
    }
  }

  stop() {
    if (!this.playing) return;
    this.playing = false;
    clearInterval(this.timer);
    cancelAnimationFrame(this.raf);
    this.emit('state', false);
  }
}
export const transport = new Transport();
