// 逆引き：構成音→コード名、進行→類似進行
import { h, legend } from '../ui.js';
import { createKeyboard } from '../keyboard.js';
import { identify, findSimilar, keyNameForPc } from '../lookup.js';
import { noteDisplay, chordSymbol, midiToFlatName, CHORD_BY_ID } from '../theory.js';
import { playChord } from '../audio.js';
import { userSongs } from '../store.js';

export function searchPage(root) {
  const wrap = h('div', { class: 'single' });
  root.append(wrap);
  wrap.append(h('header', { class: 'page-head' }, h('h1', {}, '逆引き検索'),
    h('p', {}, '「押さえた音からコード名を知りたい」「耳コピした進行が何進行か知りたい」ときに。')));

  // 1. 構成音 → コード名
  const sel = new Set();
  const kb = h('div', { class: 'kbd-wrap' });
  const res = h('div', { class: 'idres' });
  const s1 = h('section', { class: 'card' }, h('h2', {}, '① 鍵盤を押してコード名を判定'),
    h('p', {}, '鍵盤をクリック（タップ）して音を選びます。もう一度押すと解除。いちばん低い音をベースとして、転回形・分数コード・5度省略も判定します。'),
    kb, h('div', { class: 'btns' },
      h('button', { class: 'btn', onclick: () => { sel.clear(); update(); } }, 'クリア'),
      h('button', { class: 'btn', onclick: () => playChord([...sel], { dur: 1.5, spread: 0.01 }) }, '▶ 選んだ音を鳴らす')),
    res);
  wrap.append(s1);
  const keyboard = createKeyboard(kb, { from: 48, to: 83, onKey: (m) => { if (sel.has(m)) sel.delete(m); else sel.add(m); update(); } });
  function update() {
    keyboard.set([...sel].map((m) => ({ midi: m, finger: null })), []);
    res.innerHTML = '';
    const ms = [...sel].sort((a, b) => a - b);
    res.append(h('p', {}, '選択中: ', ms.length ? ms.map((m) => midiToFlatName(m)).join(' ') : '（なし）'));
    if (ms.length < 2) return;
    const cands = identify(ms);
    if (!cands.length) { res.append(h('p', { class: 'note' }, '一致するコードが見つかりません（テンションの多い和音・クラスターなど）。')); return; }
    res.append(h('ol', { class: 'cands' }, cands.map((c, i) => h('li', { class: i === 0 ? 'best' : '' },
      h('a', { href: `#/chords?root=${encodeURIComponent(noteName(c.chord.root))}&type=${encodeURIComponent(c.chord.type)}` }, h('b', {}, c.name)),
      `　${c.typeName}・${c.note}`))));
  }
  update();

  // 2. 進行 → 類似進行
  const input = h('input', { type: 'text', class: 'textin', value: 'Fmaj7 G7 Em7 Am', placeholder: '例: F G Em Am / Am F G C' });
  const out = h('div', {});
  const s2 = h('section', { class: 'card' }, h('h2', {}, '② コード進行から、似ている進行（と曲）を探す'),
    h('p', {}, 'コード名をスペース区切りで入力。調は自動で推定します（全12調で照合）。M7/m7 などの違いは「明るい・暗い・属七」の性格でまとめて比べます。'),
    h('div', { class: 'row' }, input, h('button', { class: 'btn primary', onclick: () => run() }, '検索')), out);
  wrap.append(s2);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
  function run() {
    const { input: parsed, results } = findSimilar(input.value);
    out.innerHTML = '';
    out.append(h('p', { class: 'note' }, '読み取ったコード: ', parsed.map((c) => chordSymbol(c)).join(' → ') || '（なし）'));
    if (!results.length) { out.append(h('p', {}, '一致する進行がありません。2つ以上のコードを入れてください。')); return; }
    out.append(h('div', { class: 'scroll-x' }, h('table', { class: 'grid' }, h('tr', {}, h('th', {}, '進行'), h('th', { class: 'nowrap' }, '一致'), h('th', { class: 'nowrap' }, 'キー'), h('th', {}, '代表曲')),
      results.map((r) => {
        const key = keyNameForPc(r.keyPc, r.prog.mode);
        const songs = [...(r.prog.songs || []), ...userSongs(r.prog.id)];
        return h('tr', {},
          h('td', {}, h('a', { href: `#/progressions?id=${r.prog.id}&key=${encodeURIComponent(key)}` }, r.prog.name), h('small', { class: 'note' }, ' ' + (r.prog.alias || ''))),
          h('td', { class: 'nowrap' }, `${r.run}コード連続`),
          h('td', { class: 'nowrap' }, noteDisplay({ letter: key[0], alter: key[1] === 'b' ? -1 : key[1] === '#' ? 1 : 0 }) + (r.prog.mode === 'minor' ? 'm' : '')),
          h('td', {}, songs.map((s) => `${s.t}（${s.a}）`).join('、') || '—'));
      }))));
  }
  run();
}
const noteName = (n) => n.letter + (n.alter === -1 ? 'b' : n.alter === 1 ? '#' : '');
export { CHORD_BY_ID };
