// 転調：手法 × 開始調 × パターン × ボイシング
import { h, chips, setQuery, getQuery, ProgressionView, groupBy } from '../ui.js';
import { MODULATIONS, MOD_BY_ID } from '../data.js';
import { modulationBars } from '../build.js';
import { MAJOR_KEYS, parseNote, noteDisplay } from '../theory.js';

export function modulationPage(root) {
  const q = getQuery();
  const st = { id: MOD_BY_ID[q.id] ? q.id : 'dominant', key: MAJOR_KEYS.includes(q.key) ? q.key : 'C', pattern: q.pat || 'half', family: q.v || 'pop', tempo: +(q.tempo || 84) };
  const side = h('aside', { class: 'side' });
  const main = h('section', { class: 'main' });
  root.append(h('div', { class: 'layout' }, side, main));

  function render() {
    const m = MOD_BY_ID[st.id];
    side.innerHTML = '';
    side.append(h('p', { class: 'note' }, '転調の「型」を選ぶと、どの調からでも自動で譜面化します。ピボット・コード（両方の調に属する和音）は小節の上に両方のディグリーを表示。'));
    for (const [cat, items] of groupBy(MODULATIONS, 'cat', ['近親調', 'ポップス', '遠隔調', '準転調'])) {
      side.append(h('h3', {}, cat), h('ul', { class: 'navlist' }, items.map((x) => h('li', {},
        h('a', { href: '#', class: x.id === st.id ? 'on' : '', onclick: (e) => { e.preventDefault(); st.id = x.id; render(); } }, x.name, h('small', {}, x.short))))));
    }
    main.innerHTML = '';
    main.append(
      h('header', { class: 'page-head' }, h('h1', {}, m.name), h('p', {}, m.desc), h('p', { class: 'tip' }, '🔑 ' + m.how.replace(/C/g, 'C'))),
      h('div', { class: 'keyrow' }, h('span', { class: 'lbl' }, '開始調:'),
        chips(MAJOR_KEYS.map((k) => ({ value: k, label: noteDisplay(parseNote(k)) })), st.key, (v) => { st.key = v; render(); })),
      h('p', { class: 'note' }, '※ 解説文はキーC の場合の例です。譜面・音は選択した調で生成されます。'),
    );
    const pv = h('div', {});
    main.append(pv);
    ProgressionView(pv, {
      getBars: () => modulationBars(m, st.key),
      state: { pattern: st.pattern, family: st.family, tempo: st.tempo },
      onState: (s) => { Object.assign(st, { pattern: s.pattern, family: s.family, tempo: s.tempo }); sync(); },
    });
    sync();
  }
  function sync() { setQuery({ id: st.id, key: st.key, pat: st.pattern, v: st.family, tempo: st.tempo }); }
  render();
}
