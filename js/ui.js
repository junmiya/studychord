// =============================================================
// ui.js — 共通UI部品と「進行プレイヤー」コンポーネント
// =============================================================
import { renderScore } from './score.js';
import { createKeyboard, rangeFor } from './keyboard.js';
import { arrange, transport } from './player.js';
import { PATTERNS, PATTERN_BY_ID } from './patterns.js';
import { VOICING_FAMILIES, totalMovement } from './voicing.js';
import { playChord, onAudioStatus, audioStatus } from './audio.js';
import { chordSymbol } from './theory.js';

export function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}

export function select(label, options, value, onChange, attrs = {}) {
  const s = h('select', { ...attrs, onchange: (e) => onChange(e.target.value) },
    options.map((o) => (o.group
      ? h('optgroup', { label: o.group }, o.items.map((it) => h('option', { value: it.value, selected: it.value === value }, it.label)))
      : h('option', { value: o.value, selected: o.value === value }, o.label))));
  return h('label', { class: 'ctl' }, h('span', {}, label), s);
}

export function chips(options, value, onChange, cls = '') {
  return h('div', { class: 'chips ' + cls, role: 'group' }, options.map((o) => h('button', {
    class: 'chip' + (o.value === value ? ' on' : ''), type: 'button', title: o.title,
    onclick: () => onChange(o.value),
  }, o.label)));
}

/** URL ハッシュの query を読み書き */
export function getQuery() {
  const q = location.hash.split('?')[1] || '';
  return Object.fromEntries(new URLSearchParams(q));
}
export function setQuery(patch) {
  const [path] = location.hash.slice(1).split('?');
  const q = { ...getQuery(), ...patch };
  for (const k in q) if (q[k] === undefined || q[k] === null || q[k] === '') delete q[k];
  history.replaceState(null, '', '#' + path + '?' + new URLSearchParams(q).toString());
}

export function legend() {
  return h('div', { class: 'legend' },
    h('span', { class: 'lg rh' }, '右手 (RH)'), h('span', { class: 'lg lh' }, '左手 (LH)'), h('span', { class: 'lg bs' }, 'ベース音（転回・分数）'),
    h('span', { class: 'lg-note' }, '丸数字＝指番号（1:親指 2:人差し指 3:中指 4:薬指 5:小指）'));
}

export function audioBadge() {
  const b = h('span', { class: 'audio-badge' }, '音源: ' + audioStatus());
  onAudioStatus((s) => { b.textContent = '音源: ' + s; });
  return b;
}

/**
 * 進行プレイヤー
 * @param {HTMLElement} host
 * @param {{ getBars: () => any[][], state: {pattern, family, tempo}, onState?: (s)=>void, compareBasic?: boolean }} cfg
 */
export function ProgressionView(host, cfg) {
  const st = { pattern: 'whole', family: 'pop', tempo: 84, loop: false, ...cfg.state };
  const ctlBar = h('div', { class: 'controls' });
  const info = h('div', { class: 'prog-info' });
  const chipBar = h('div', { class: 'chord-strip' });
  const scoreBox = h('div', { class: 'score' });
  const kbdBox = h('div', { class: 'kbd-wrap' });
  const playBtn = h('button', { class: 'btn primary', type: 'button', onclick: () => toggle() }, '▶ 再生');
  host.append(ctlBar, info, chipBar, h('div', { class: 'kbd-head' }, legend(), audioBadge()), kbdBox, scoreBox);
  let arr = null, kbd = null, scoreOut = null, lastMeasure = -1;

  function controls() {
    ctlBar.innerHTML = '';
    const pats = groupBy(PATTERNS, 'level', ['入門', '初級', '中級', '上級']);
    ctlBar.append(
      select('伴奏パターン', pats.map(([g, items]) => ({ group: g, items: items.map((p) => ({ value: p.id, label: `${p.name}` })) })), st.pattern, (v) => { st.pattern = v; update(); }),
      select('ボイシング', VOICING_FAMILIES.map((f) => ({ value: f.id, label: f.name })), st.family, (v) => { st.family = v; update(); }),
      h('label', { class: 'ctl' }, h('span', {}, 'テンポ ', h('b', { id: 'tempoVal' }, st.tempo)),
        h('input', { type: 'range', min: 40, max: 180, value: st.tempo, oninput: (e) => { st.tempo = +e.target.value; ctlBar.querySelector('#tempoVal').textContent = st.tempo; cfg.onState?.(st); } })),
      h('label', { class: 'ctl check' }, h('input', { type: 'checkbox', checked: st.loop, onchange: (e) => { st.loop = e.target.checked; } }), h('span', {}, 'ループ')),
      playBtn,
    );
  }

  function toggle() {
    if (transport.playing) { transport.stop(); return; }
    transport.play(arr, { tempo: st.tempo, loop: st.loop });
  }

  function showChord(i) {
    const v = arr.voiced[i];
    if (!v) return;
    kbd.set(v.rh.map((x, j) => ({ ...x, finger: v.rhF[j] })), v.lh.map((x, j) => ({ ...x, finger: v.lhF[j], bass: !!v.chord.bass && j === 0 })));
    [...chipBar.children].forEach((c, j) => c.classList.toggle('on', j === i));
  }

  function update() {
    transport.stop();
    cfg.onState?.(st);
    const bars = cfg.getBars();
    const pattern = PATTERN_BY_ID[st.pattern];
    arr = arrange(bars, pattern, st.family);
    const fam = VOICING_FAMILIES.find((f) => f.id === st.family);
    info.innerHTML = '';
    const mv = totalMovement(arr.voiced);
    const basicMv = totalMovement(arrange(bars, pattern, 'basic').voiced);
    info.append(
      h('p', {}, h('b', {}, pattern.name), `（${pattern.level}・${pattern.genre}${pattern.meter === 3 ? '・3拍子' : ''}${pattern.swing ? '・スウィング' : ''}）: ${pattern.desc}`),
      h('p', {}, h('b', {}, fam.name), ': ' + fam.desc),
      h('p', { class: 'metric' }, `右手の総移動量: `, h('b', {}, mv + ' 半音'),
        st.family !== 'basic' ? `（基本形のみで弾いた場合 ${basicMv} 半音 → ボイスリーディングで ${Math.max(0, Math.round((1 - mv / Math.max(1, basicMv)) * 100))}% 削減）` : ''),
    );
    chipBar.innerHTML = '';
    arr.voiced.forEach((v, i) => chipBar.append(h('button', {
      class: 'cchip', type: 'button', title: 'クリックで鳴らす',
      onclick: () => { showChord(i); playChord([...v.rh, ...v.lh].map((x) => x.midi), { dur: 1.4, spread: 0.012 }); },
    }, h('span', { class: 'sym' }, chordSymbol(v.chord)), h('span', { class: 'deg' }, bars.flat()[i]?.degreeShort || ''))));
    const allMidis = arr.voiced.flatMap((v) => [...v.rh, ...v.lh, ...v.lc].map((x) => x.midi))
      .concat(arr.events.flatMap((e) => (e.notes ? e.notes.map((n) => n.midi) : [])));
    const r = rangeFor(allMidis, 36);
    kbd = createKeyboard(kbdBox, r);
    scoreOut = renderScore(scoreBox, arr.measures, {});
    showChord(0);
    lastMeasure = -1;
  }

  transport.on('frame', ({ active, chordEv, measure }) => {
    if (!scoreOut || transport.arr !== arr) return;
    const rh = [], lh = [];
    active.forEach((e) => e.notes.forEach((n, i) => (e.hand === 'R' ? rh : lh).push({ ...n, finger: e.fingers[i] })));
    const cb = chordEv?.v?.chord?.bass;
    if (cb && lh.length) { const lo = lh.reduce((a, b) => (b.midi < a.midi ? b : a)); if (lo.n && lo.n.letter === cb.letter && lo.n.alter === cb.alter) lo.bass = true; }
    kbd.set(rh, lh);
    if (measure !== lastMeasure) {
      scoreOut.measures.forEach((m, i) => m.hl.classList.toggle('active', i === measure));
      lastMeasure = measure;
      const el = scoreOut.measures[measure]?.hl;
      if (el && host.isConnected) {
        const r = el.getBoundingClientRect();
        if (r.top < 0 || r.bottom > innerHeight) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
    if (chordEv) [...chipBar.children].forEach((c, j) => c.classList.toggle('on', j === chordEv.chordIndex));
  });
  transport.on('state', (playing) => {
    if (transport.arr !== arr && playing) return;
    playBtn.textContent = playing ? '■ 停止' : '▶ 再生';
    if (!playing && scoreOut) { scoreOut.measures.forEach((m) => m.hl.classList.remove('active')); if (arr) showChord(0); }
  });
  transport.on('loading', (l) => { if (transport.arr === arr) playBtn.textContent = l ? '音源を読込中…' : '■ 停止'; });

  controls();
  update();
  let rw = host.clientWidth;
  const ro = new ResizeObserver(() => { if (Math.abs(host.clientWidth - rw) > 40) { rw = host.clientWidth; scoreOut = renderScore(scoreBox, arr.measures, {}); } });
  ro.observe(host);
  return { update, state: st };
}

export function groupBy(arr, key, order) {
  const m = new Map();
  (order || []).forEach((k) => m.set(k, []));
  arr.forEach((x) => { if (!m.has(x[key])) m.set(x[key], []); m.get(x[key]).push(x); });
  return [...m.entries()].filter(([, v]) => v.length);
}
