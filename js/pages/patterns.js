// 伴奏パターン図鑑：各パターンを短い例で試聴し、任意の進行に適用できる
import { h, chips, groupBy } from '../ui.js';
import { PATTERNS } from '../patterns.js';
import { arrange, transport } from '../player.js';
import { renderScore } from '../score.js';
import { degreeToChord, makeKey, degreeDisplay } from '../theory.js';

const DEMO = {
  default: { prog: 'cadence', bars: ['I', 'IV'], v: 'pop' },
  jazz: { prog: '251', bars: ['IIm7', 'V7'], v: 'shell' },
  blues: { prog: 'blues', bars: ['I7', 'IV7'], v: 'pop' },
};
const demoFor = (p) => (p.genre.includes('ジャズ') ? DEMO.jazz : p.genre.includes('ブルース') ? DEMO.blues : DEMO.default);

export function patternsPage(root) {
  const key = makeKey('C');
  let filter = 'all';
  const grid = h('div', { class: 'pgrid' });
  const levels = ['入門', '初級', '中級', '上級'];
  root.append(
    h('header', { class: 'page-head' }, h('h1', {}, '伴奏パターン図鑑'),
      h('p', {}, 'パターンは「リズム」と「どの指（音）で弾くか」だけを定義しています。音そのものは各コードのボイシングから自動で埋まるので、どのパターンも全ての進行・全ての調・全てのコードに適用できます。'),
      h('p', { class: 'tip' }, '💡 各カードの「進行で試す」で、好きな進行・調に組み合わせられます。')),
    h('div', { class: 'keyrow' }, h('span', { class: 'lbl' }, 'レベル:'),
      chips([{ value: 'all', label: 'すべて' }, ...levels.map((l) => ({ value: l, label: l }))], filter, (v) => { filter = v; draw(); })),
    grid);

  function draw() {
    grid.innerHTML = '';
    root.querySelector('.keyrow .chips').querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c.textContent === (filter === 'all' ? 'すべて' : filter)));
    PATTERNS.filter((p) => filter === 'all' || p.level === filter).forEach((p) => {
      const d = demoFor(p);
      const bars = d.bars.map((x) => [{ chord: degreeToChord(key, x), key, degree: x, degreeShort: degreeDisplay(x) }]);
      const arr = arrange(bars, p, d.v);
      const sc = h('div', { class: 'score' });
      const btn = h('button', { class: 'btn primary', onclick: () => {
        if (transport.playing && transport.arr === arr) { transport.stop(); return; }
        transport.play(arr, { tempo: p.swing ? 120 : p.meter === 3 ? 120 : 88, loop: true });
      } }, '▶ 試聴');
      transport.on('state', (on) => { btn.textContent = on && transport.arr === arr ? '■ 停止' : '▶ 試聴'; });
      const card = h('article', { class: 'card pcard' },
        h('div', { class: 'ptitle' }, h('h2', {}, p.name), h('span', { class: 'badge lv-' + levels.indexOf(p.level) }, p.level), h('span', { class: 'badge g' }, p.genre)),
        h('p', {}, p.desc),
        sc,
        h('div', { class: 'btns' }, btn,
          h('a', { class: 'btn', href: `#/progressions?id=${d.prog}&key=C&pat=${p.id}&v=${d.v}` }, '進行で試す →')));
      grid.append(card);
      requestAnimationFrame(() => renderScore(sc, arr.measures, { perRow: 2, width: 620 }));
    });
  }
  draw();
}
