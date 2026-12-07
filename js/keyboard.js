// =============================================================
// keyboard.js — 鍵盤図（SVG）。右手=橙、左手=青、指番号を丸数字で表示
// =============================================================
import { isBlack, noteDisplay, mod } from './theory.js';
import { playNote, getCtx, preload } from './audio.js';

const NS = 'http://www.w3.org/2000/svg';
const W = 24, H = 150, BW = 14, BH = 88;
const BLACK_OFFSET = { 1: -0.6, 3: -0.4, 6: -0.65, 8: -0.5, 10: -0.35 }; // 実物の黒鍵配置に近づける

function el(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

/**
 * @param {HTMLElement} host
 * @param {{from:number,to:number, compact?:boolean}} opt  from/to は白鍵の MIDI
 */
export function createKeyboard(host, opt) {
  const { from, to } = opt;
  const whites = [];
  for (let m = from; m <= to; m++) if (!isBlack(m)) whites.push(m);
  const width = whites.length * W;
  const svg = el('svg', { viewBox: `0 0 ${width + 2} ${H + 4}`, class: 'kbd', role: 'img' });
  host.innerHTML = '';
  host.appendChild(svg);
  const keys = new Map();
  const gW = el('g', {}, svg), gB = el('g', {}, svg), gMark = el('g', { class: 'marks' }, svg);
  const xOf = new Map();
  whites.forEach((m, i) => {
    const x = 1 + i * W;
    const r = el('rect', { x, y: 1, width: W, height: H, rx: 3, class: 'wk', 'data-midi': m }, gW);
    keys.set(m, r); xOf.set(m, x + W / 2);
    if (mod(m, 12) === 0) {
      const t = el('text', { x: x + W / 2, y: H - 7, class: 'kname' }, gW);
      t.textContent = 'C' + (Math.floor(m / 12) - 1);
      if (m === 60) t.classList.add('middle-c');
    }
  });
  for (let m = from; m <= to; m++) {
    if (!isBlack(m)) continue;
    const leftWhite = m - 1;
    const i = whites.indexOf(leftWhite);
    if (i < 0) continue;
    const x = 1 + (i + 1) * W - BW / 2 + BLACK_OFFSET[mod(m, 12)] * 2.5;
    const r = el('rect', { x, y: 1, width: BW, height: BH, rx: 2, class: 'bk', 'data-midi': m }, gB);
    keys.set(m, r); xOf.set(m, x + BW / 2);
  }
  // クリックで音
  svg.addEventListener('pointerdown', async (e) => {
    const m = +e.target.getAttribute('data-midi');
    if (!m) return;
    await preload([m]);
    playNote(m, getCtx().currentTime + 0.01, 0.9, 0.8);
    flash([m]);
    opt.onKey?.(m);
  });

  function flash(midis) {
    midis.forEach((m) => {
      const k = keys.get(m);
      if (!k) return;
      k.classList.add('flash');
      setTimeout(() => k.classList.remove('flash'), 220);
    });
  }

  let firstSet = true;
  /** 押さえる鍵を表示。notes: [{midi, n?, finger?}] */
  function set(rh = [], lh = [], { names = true } = {}) {
    keys.forEach((k) => k.classList.remove('rh', 'lh', 'bs'));
    gMark.innerHTML = '';
    const draw = (arr, cls0) => arr.forEach((x) => {
      const k = keys.get(x.midi);
      if (!k) return;
      const cls = x.bass ? 'bs' : cls0; // 転回形・分数コードのベース音は別色
      k.classList.add(cls);
      const cx = xOf.get(x.midi);
      const black = isBlack(x.midi);
      // 白鍵の表示は黒鍵より下の領域に置き、黒鍵と重ならないようにする
      const cy = black ? BH - 15 : H - 33;
      if (x.finger !== undefined && x.finger !== null) {
        el('circle', { cx, cy, r: 9.5, class: 'fcirc ' + cls }, gMark);
        const t = el('text', { x: cx, y: cy + 4.5, class: 'fnum' }, gMark);
        t.textContent = x.finger;
      }
      if (names && x.n) {
        const t = el('text', { x: cx, y: black ? BH - 32 : BH + 16, class: 'nname' + (black ? ' on-black' : '') }, gMark);
        t.textContent = noteDisplay(x.n);
      }
    });
    draw(lh, 'lh');
    draw(rh, 'rh');
    // 画面が狭く鍵盤が横スクロールする場合（スマホ）、押さえる位置を中央へ
    const all = [...rh, ...lh].map((x) => xOf.get(x.midi)).filter((x) => x !== undefined);
    const rhX = rh.map((x) => xOf.get(x.midi)).filter((x) => x !== undefined);
    if (!all.length) return;
    const center = (smooth) => {
      const wrap = host;
      const w = svg.getBoundingClientRect().width;
      if (!w || wrap.scrollWidth <= wrap.clientWidth + 4) return false;
      const scale = w / (width + 2);
      const pad = parseFloat(getComputedStyle(wrap).paddingLeft) || 0;
      const span = (Math.max(...all) - Math.min(...all)) * scale + 20;
      let left;
      if (span <= wrap.clientWidth || !rhX.length) {
        left = pad + ((Math.min(...all) + Math.max(...all)) / 2) * scale - wrap.clientWidth / 2;
      } else {
        // 両手が収まらないときは右手の和音を優先して全部見せる（左手は横スクロールで）
        left = pad + Math.max(...rhX) * scale + 30 - wrap.clientWidth;
      }
      wrap.scrollTo({ left: Math.max(0, left), behavior: smooth ? 'smooth' : 'auto' });
      return true;
    };
    // 最初の表示（ページ描画の途中）は即座に合わせ、配置が確定した後にもう一度合わせる。
    // 以降（再生中・クリック時）はなめらかに移動。
    if (firstSet) {
      firstSet = false;
      center(false);
      requestAnimationFrame(() => requestAnimationFrame(() => center(false)));
    } else center(true);
  }
  return { set, flash, svg };
}

/** 表示範囲を音域から決める（前後に余白、白鍵で開始・終了） */
export function rangeFor(midis, minSpan = 24) {
  let lo = Math.min(...midis) - 3, hi = Math.max(...midis) + 3;
  while (hi - lo < minSpan) { lo -= 1; hi += 1; }
  while (isBlack(lo) || mod(lo, 12) !== 0 && mod(lo, 12) !== 5) lo--; // C か F から
  while (isBlack(hi) || (mod(hi, 12) !== 11 && mod(hi, 12) !== 4)) hi++; // B か E まで
  return { from: lo, to: hi };
}
