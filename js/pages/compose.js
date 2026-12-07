// 作曲コーナー：世界のコード作曲の考え方 × 進行の色付けツール × メロディと構成の原則
import { h, chips, setQuery, getQuery, ProgressionView } from '../ui.js';
import { WORLD_STYLES, SONG_FORM, MELODY_TIPS, TRANSFORMS, BASES, colorize, COMPOSE_SOURCES } from '../compose.js';
import { progressionBars } from '../build.js';
import { arrange, transport } from '../player.js';
import { PATTERN_BY_ID } from '../patterns.js';
import { MAJOR_KEYS, parseNote, noteDisplay, chordSymbol, degreeDisplay } from '../theory.js';
import { tones } from '../voicing.js';

const STEPS = [
  ['調・テンポ・雰囲気を決める', '明るい（長調）か切ない（短調）か、速さ（BPM）、どんな場面の曲か。歌う人の声域に合う調を選ぶ。'],
  ['土台の進行を選ぶ', '和音の働き（トニック＝安定、サブドミナント＝広がり、ドミナント＝緊張）で流れを作る。最初は必須4進行や 1564 から。'],
  ['区間ごとに役割を分ける', 'Aメロは I から安定、Bメロは IV や VIm から緊張を溜め、サビは IV（王道）か I から。各区間はふつう8小節。'],
  ['進行に色を付ける', '7th・テンション、セカンダリー・ドミナント、サブドミナントマイナー、裏コード、分数コードのベースライン（下のツールで試せます）。'],
  ['メロディを乗せる', '強拍にコードの音、弱拍で隣の音へ。短いモチーフを繰り返して育て、サビに曲の最高音を置く。'],
  ['伴奏の形を決める', '伴奏パターン（8ビート、バラード、ボサノヴァ…）とボイシングで曲の性格を決める。'],
  ['展開と転調で仕上げる', 'Cメロで景色を変え、ラスサビを半音〜全音上げて盛り上げる。'],
];

export function composePage(root) {
  const q = getQuery();
  const st = {
    base: BASES.find((b) => b.id === q.base) ? q.base : 'axis',
    tf: (q.tf || 'seventh,secondary').split(',').filter((x) => TRANSFORMS.some((t) => t.id === x)),
    key: MAJOR_KEYS.includes(q.key) ? q.key : 'C',
  };
  const wrap = h('div', { class: 'single' });
  root.append(wrap);
  let styleArr = null, styleBtn = null;

  function render() {
    transport.stop();
    setQuery({ base: st.base, tf: st.tf.join(','), key: st.key });
    wrap.innerHTML = '';
    wrap.append(h('header', { class: 'page-head' },
      h('h1', {}, '作曲 ', h('small', {}, 'コードから曲を作る — 世界の作曲法')),
      h('p', {}, 'クラシックの機能和声、ナポリのパルティメント、アメリカのポップスとナッシュビル、ジャズ、ブラジル、ゴスペル、フラメンコ、J-POP、K-POP。世界のコード作曲の考え方を比べ、手元の進行を実際に「色付け」して鳴らしながら学びます。')));

    // ① 手順
    wrap.append(h('section', { class: 'card' }, h('h2', {}, '① コードから作曲する7つの手順'),
      h('ol', { class: 'steps' }, STEPS.map(([t, d]) => h('li', {}, h('b', {}, t), h('br'), d)))));

    // ② 色付けツール
    const base = BASES.find((b) => b.id === st.base);
    const colored = colorize(base.bars, st.tf);
    const sec = h('section', { class: 'card' }, h('h2', {}, '② 進行の色付けツール'),
      h('p', {}, '土台の進行を選び、作曲の技法を重ねていくと、進行がどう変わり、どう響くかを確かめられます。結果はディグリーで計算しているので、どの調でも同じ効果になります。'),
      h('div', { class: 'keyrow' }, h('span', { class: 'lbl' }, '土台:'), chips(BASES.map((b) => ({ value: b.id, label: b.name })), st.base, (v) => { st.base = v; render(); })),
      h('div', { class: 'tf-list' }, TRANSFORMS.map((t) => h('label', { class: 'tf' + (st.tf.includes(t.id) ? ' on' : '') },
        h('input', { type: 'checkbox', checked: st.tf.includes(t.id), onchange: (e) => { st.tf = e.target.checked ? [...st.tf, t.id] : st.tf.filter((x) => x !== t.id); render(); } }),
        h('span', {}, h('b', {}, t.name), h('br'), h('small', {}, t.what))))),
      h('div', { class: 'keyrow' }, h('span', { class: 'lbl' }, '調:'), chips(MAJOR_KEYS.map((k) => ({ value: k, label: noteDisplay(parseNote(k)) })), st.key, (v) => { st.key = v; render(); })));
    const before = progressionBars({ bars: base.bars, mode: 'major' }, st.key);
    const after = progressionBars({ bars: colored, mode: 'major' }, st.key);
    const row = (bars) => bars.map((b) => b.map((c) => chordSymbol(c.chord)).join(' ')).join(' | ');
    const rowDeg = (bars) => bars.map((b) => b.map(degreeDisplay).join(' ')).join(' | ');
    sec.append(h('div', { class: 'scroll-x' }, h('table', { class: 'grid' },
      h('tr', {}, h('th', {}, ''), h('th', {}, 'ディグリー'), h('th', {}, `${noteDisplay(parseNote(st.key))} では`)),
      h('tr', {}, h('td', { class: 'nowrap' }, '元の進行'), h('td', { class: 'nowrap' }, rowDeg(base.bars)), h('td', { class: 'nowrap' }, row(before))),
      h('tr', { class: 'on' }, h('td', { class: 'nowrap' }, '色付け後'), h('td', { class: 'nowrap' }, rowDeg(colored)), h('td', { class: 'nowrap' }, row(after))))));
    // メロディの着地点（各コードの構成音）
    sec.append(h('p', { class: 'note' }, h('b', {}, 'メロディの着地点（強拍に置くと安定する音）: '),
      after.flat().map((c, i) => h('span', { class: 'landing' }, h('b', {}, chordSymbol(c.chord)), ' ', tones(c.chord).map((t) => noteDisplay(t.n)).join('・'), i < after.flat().length - 1 ? '　' : ''))));
    const pv = h('div', {});
    sec.append(pv);
    wrap.append(sec);
    ProgressionView(pv, { getBars: () => progressionBars({ bars: colored, mode: 'major' }, st.key), state: { pattern: 'half', family: 'pop', tempo: 80 } });

    // ③ 世界のコード作曲
    const grid = h('div', { class: 'style-grid' });
    WORLD_STYLES.forEach((s) => {
      const k = s.mode === 'minor' ? 'A' : 'C';
      const bars = progressionBars(s, k);
      const btn = h('button', { class: 'btn', type: 'button' }, '▶ 聴く');
      btn.onclick = () => {
        if (transport.playing && styleBtn === btn) return transport.stop();
        styleArr = arrange(bars, PATTERN_BY_ID[s.id === 'bossa' ? 'bossa' : 'half'], s.id === 'jazz' || s.id === 'bossa' ? 'shell' : 'pop');
        styleBtn = btn;
        transport.play(styleArr, { tempo: s.id === 'bossa' ? 120 : 84 });
      };
      grid.append(h('article', { class: 'style-card' },
        h('div', { class: 'region' }, s.region),
        h('h3', {}, s.name),
        h('p', {}, s.idea),
        h('ul', {}, s.tips.map((t) => h('li', {}, t))),
        h('p', { class: 'ex' }, h('span', { class: 'note' }, `例（${s.mode === 'minor' ? 'Aマイナー' : 'Cメジャー'}）: `), h('b', {}, row(bars)), h('br'), h('small', {}, rowDeg(s.bars))),
        s.note ? h('p', { class: 'note' }, s.note) : null,
        h('div', { class: 'btns' }, btn,
          s.link ? h('a', { class: 'btn', href: `#/progressions?id=${s.link}` }, '進行ページへ') : null)));
    });
    wrap.append(h('section', { class: 'card' }, h('h2', {}, '③ 世界のコード作曲の考え方'),
      h('p', {}, '地域や時代によって「和音をどう並べるか」の発想が違います。どれも、このサイトのディグリー（度数）表記で書けるので、気に入った発想はそのまま全調で使えます。'),
      grid));

    // ④ 構成とメロディ
    wrap.append(h('section', { class: 'card' }, h('h2', {}, '④ 曲の構成（J-POP の場合）'),
      h('div', { class: 'scroll-x' }, h('table', { class: 'grid' }, h('tr', {}, h('th', {}, '区間'), h('th', {}, '役割'), h('th', {}, 'よく使う進行・始まり方')),
        SONG_FORM.map(([a, b, c]) => h('tr', {}, h('td', { class: 'nowrap' }, h('b', {}, a)), h('td', {}, b), h('td', {}, c))))),
      h('p', { class: 'note' }, '欧米のポップスでは Verse（≒Aメロ）– Pre-Chorus（≒Bメロ）– Chorus（≒サビ）– Bridge（≒Cメロ）と呼びます。転調のやり方は「転調」ページで全調の譜例を見られます。')));
    wrap.append(h('section', { class: 'card' }, h('h2', {}, '⑤ メロディを作るときの原則'),
      h('ol', {}, MELODY_TIPS.map(([a, b]) => h('li', {}, h('b', {}, a), '　', b))),
      h('p', {}, h('a', { href: '#/drill' }, '即伴奏ドリルで、メロディとコードの関係を弾いて確かめる →'))));

    // ⑥ 出典
    wrap.append(h('section', { class: 'card' }, h('h2', {}, '参考資料'),
      h('ul', { class: 'links' }, COMPOSE_SOURCES.map(([t, u]) => h('li', {}, h('a', { href: u, target: '_blank', rel: 'noopener' }, t))))));
  }

  transport.on('state', (on) => {
    if (!wrap.isConnected || !styleBtn) return;
    wrap.querySelectorAll('.style-card .btn').forEach((b) => { if (b.textContent.startsWith('■')) b.textContent = '▶ 聴く'; });
    if (on && transport.arr === styleArr) styleBtn.textContent = '■ 停止';
  });

  render();
}
