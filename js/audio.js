// =============================================================
// audio.js — 音を鳴らす
//  1) 生ピアノのサンプル（FluidR3_GM, CC BY 3.0）を必要な音だけ遅延読み込み
//  2) 読み込めない環境（オフライン等）では内蔵シンセで代替
// =============================================================
import { midiToFlatName } from './theory.js';

const SAMPLE_BASE = 'https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/acoustic_grand_piano-mp3/';
let ctx = null, master = null, comp = null;
const buffers = new Map();   // midi -> AudioBuffer
const loading = new Map();   // midi -> Promise
let sampleOK = true;          // 一度でも失敗したらシンセへ
const listeners = new Set();
export const onAudioStatus = (fn) => listeners.add(fn);
let status = '準備中';
function setStatus(s) { status = s; listeners.forEach((f) => f(s)); }
export const audioStatus = () => status;

export function getCtx() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3;
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export function setVolume(v) { getCtx(); master.gain.value = v; }

function loadSample(midi) {
  if (buffers.has(midi)) return Promise.resolve(buffers.get(midi));
  if (loading.has(midi)) return loading.get(midi);
  const p = fetch(SAMPLE_BASE + midiToFlatName(midi) + '.mp3')
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then((ab) => getCtx().decodeAudioData(ab))
    .then((buf) => { buffers.set(midi, buf); setStatus('ピアノ音源'); return buf; })
    .catch(() => { sampleOK = false; setStatus('内蔵シンセ（音源を読み込めませんでした）'); return null; });
  loading.set(midi, p);
  return p;
}
/** 再生前に必要な音を読み込む（最大数秒で諦めてシンセ） */
export async function preload(midis) {
  getCtx();
  if (!sampleOK) return;
  const uniq = [...new Set(midis)].filter((m) => m >= 21 && m <= 108);
  await Promise.race([
    Promise.all(uniq.map(loadSample)),
    new Promise((r) => setTimeout(r, 4000)),
  ]);
}

function synthVoice(midi, when, dur, vel) {
  const c = getCtx();
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  const g = c.createGain();
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(Math.min(12000, f * 8), when);
  lp.frequency.exponentialRampToValueAtTime(Math.max(300, f * 1.5), when + 1.2);
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(0.28 * vel, when + 0.006);
  g.gain.exponentialRampToValueAtTime(0.12 * vel, when + 0.25);
  g.gain.exponentialRampToValueAtTime(0.0008, when + Math.max(dur, 0.2) + 0.35);
  lp.connect(g).connect(master);
  [[1, 1], [2, 0.35], [3, 0.12], [4, 0.06]].forEach(([h, a]) => {
    const o = c.createOscillator();
    const og = c.createGain();
    o.type = h === 1 ? 'triangle' : 'sine';
    o.frequency.value = f * h * (1 + (h - 1) * 0.0007);
    og.gain.value = a;
    o.connect(og).connect(lp);
    o.start(when); o.stop(when + dur + 0.5);
  });
}

/** 1音を鳴らす（when は AudioContext 時刻） */
export function playNote(midi, when, dur, vel = 0.8) {
  const c = getCtx();
  const buf = buffers.get(midi);
  if (buf) {
    const src = c.createBufferSource();
    src.buffer = buf;
    const g = c.createGain();
    g.gain.setValueAtTime(vel, when);
    g.gain.setValueAtTime(vel, when + dur);
    g.gain.exponentialRampToValueAtTime(0.001, when + dur + 0.25);
    src.connect(g).connect(master);
    src.start(when);
    src.stop(when + dur + 0.3);
    return src;
  }
  if (sampleOK) loadSample(midi);
  synthVoice(midi, when, dur, vel);
  return null;
}

/** 和音（ストラム量 spread 秒で下から上へ） */
export async function playChord(midis, { dur = 1.6, spread = 0, vel = 0.75 } = {}) {
  await preload(midis);
  const t = getCtx().currentTime + 0.03;
  midis.slice().sort((a, b) => a - b).forEach((m, i) => playNote(m, t + i * spread, dur, vel));
}

/** メトロノームのクリック音（accent=小節の頭） */
export function playClick(when, accent = false) {
  const c = getCtx();
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'square';
  o.frequency.value = accent ? 1760 : 1175;
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(accent ? 0.16 : 0.1, when + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0005, when + 0.05);
  o.connect(g).connect(master);
  o.start(when); o.stop(when + 0.06);
}
