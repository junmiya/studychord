// オーケストレーション・コーナー：映画・オーケストラ特有の進行集 × オーケストラ風の配置（テクスチャ）
import { h, chips, setQuery, getQuery, legend, audioBadge } from '../ui.js';
import { ORCH_PROGRESSIONS, ORCH_PROG_BY_ID, TEXTURES, TEXTURE_BY_ID, LOW_INTERVAL_LIMITS, checkLowIntervals, ROLE_MAP, ORCH_RULES } from '../orchestra.js';
import { progressionBars } from '../build.js';
import { arrangeWith, transport } from '../player.js';
import { MAJOR_KEYS, MINOR_KEYS, parseNote, noteDisplay, chordSymbol, degreeDisplay, midiToFlatName, makeKey } from '../theory.js';
import { renderScore } from '../score.js';
import { createKeyboard, rangeFor } from '../keyboard.js';

const SOURCES = [
  ['Hooktheory: Cinematic chord progressions', 'https://www.hooktheory.com/blog/cinematic-chord-progressions/'],
  ['PianoWithJonny: Cinematic Chords — The Ultimate Guide', 'https://pianowithjonny.com/piano-lessons/cinematic-chords-the-ultimate-guide/'],
  ['Patrick, "Fantasy Fifth" と三和音の変換（Integral Vol.36）', 'https://theory.esm.rochester.edu/integral/wp-content/uploads/2023/05/Integral_Vol36_Patrick.pdf'],
  ['Open Music Theory: Orchestration（ピアノ曲の管弦楽化）', 'https://viva.pressbooks.pub/openmusictheory/chapter/transcription-from-piano/'],
  ['Open Music Theory（ミネソタ大）: ナポリの和音', 'https://open.lib.umn.edu/musiccomposition/chapter/neapolitan-chord/'],
  ['Toby Rush: Chromatic Harmony（増6・ナポリ・借用和音）', 'https://tobyrush.com/theorypages/pdf/en-us/chromatic-harmony-set.pdf'],
  ['tonebase: How to play orchestral reductions at the piano', 'https://tonebase.co/piano-blog-posts/how-to-play-orchestral-reductions-at-the-piano'],
  ['Schmopera: Pianists — 3 tips for sounding like an orchestra', 'https://www.schmopera.com/pianists-3-tips-for-sounding-like-an-orchestra/'],
];

export function orchestraPage(root) {
  const q = getQuery();
  const st = {
    id: ORCH_PROG_BY_ID[q.id] || q.id === 'rules' ? q.id : 'rules', // 何も指定がなければ「禁止事項」から
    key: q.key || null,
    tex: TEXTURE_BY_ID[q.tex] ? q.tex : 'strings',
    tempo: +(q.tempo || 72),
    loop: false,
  };
  const side = h('aside', { class: 'side' });
  const main = h('section', { class: 'main' });
  root.append(h('div', { class: 'layout' }, side, main));
  let arr = null, out = null, kbd = null, lastMeasure = -1;

  function renderSide() {
    side.innerHTML = '';
    side.append(h('h3', {}, 'まず最初に'), h('ul', { class: 'navlist' }, h('li', {},
      h('a', { href: '#', class: st.id === 'rules' ? 'on' : '', onclick: (e) => { e.preventDefault(); st.id = 'rules'; render(); } },
        '声部の進め方の禁止事項（と例外）', h('small', {}, `${ORCH_RULES.length}項目・それぞれの例外つき`)))));
    side.append(h('h3', {}, 'オーケストラ・映画の進行'), h('ul', { class: 'navlist' }, ORCH_PROGRESSIONS.map((p) => h('li', {},
      h('a', { href: '#', class: p.id === st.id ? 'on' : '', onclick: (e) => { e.preventDefault(); st.id = p.id; st.key = null; render(); } },
        p.name, h('small', {}, `${p.alias}　${p.mood}`))))));
  }

  function renderRules() {
    setQuery({ id: 'rules', key: '', tex: st.tex, tempo: st.tempo });
    renderSide();
    main.innerHTML = '';
    out = null; kbd = null; arr = null; render.playBtn = null; render.chipBar = null;
    const first = ORCH_PROGRESSIONS[0];
    main.append(h('header', { class: 'page-head' },
      h('h1', {}, '声部の進め方の禁止事項 ', h('small', {}, 'と、その例外')),
      h('p', {}, 'オーケストラでは、ヴァイオリン・ホルンなど1つ1つのパート（声部）が1本の旋律として動きます。そのため、クラシックの和声（4声体）の規則がそのまま「パートの書き方の規則」になります。ピアノで弾くときも、右手の各指・左手の各指を1つのパートと考えると、オーケストラらしく響きます。')));
    main.append(h('section', { class: 'card' },
      h('div', { class: 'rule-grid' }, ORCH_RULES.map(([title, what, why, exc], i) => h('article', { class: 'rule' },
        h('h3', {}, `${i + 1}. ${title}`),
        h('p', { class: 'ng' }, h('b', {}, '✗ '), what),
        h('p', { class: 'why' }, h('b', {}, 'なぜ: '), why),
        h('div', { class: 'exc' }, h('b', {}, '例外（OK な場合）'), h('ul', {}, exc.map((e) => h('li', {}, e))))))),
      h('p', { class: 'note' }, '規則は「響きを濁らせない・パートを聞き分けられるようにする」ための目安です。ポップスや映画音楽では、例外欄のように効果を狙って破ることもあります。まず規則どおりに弾けるようになってから、意図して破るのが近道です。'),
      h('div', { class: 'btns' }, h('button', { class: 'btn primary', type: 'button', onclick: () => { st.id = first.id; st.key = null; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }, `進行を弾いてみる：${first.name} →`))));
  }

  function render() {
    transport.stop();
    if (st.id === 'rules') return renderRules();
    const prog = ORCH_PROG_BY_ID[st.id];
    const keys = prog.mode === 'minor' ? MINOR_KEYS : MAJOR_KEYS;
    if (!st.key || !keys.includes(st.key)) st.key = 'C';
    setQuery({ id: st.id, key: st.key, tex: st.tex, tempo: st.tempo });
    renderSide();
    main.innerHTML = '';
    const tex = TEXTURE_BY_ID[st.tex];
    const key = makeKey(st.key, prog.mode);

    main.append(h('header', { class: 'page-head' },
      h('h1', {}, 'オーケストレーション ', h('small', {}, 'オーケストラの響きをピアノで')),
      h('p', {}, '映画音楽やクラシックの管弦楽で特徴的なコード進行を集め、「どの楽器がどの音を受け持つか」を、ピアノの両手に置き換えて弾きます。同じ進行でも、配置（テクスチャ）を変えるだけで弦・金管・木管・ハープの響きに近づきます。'),
      h('p', { class: 'note' }, '弾く前に: ', h('a', { href: '#', onclick: (e) => { e.preventDefault(); st.id = 'rules'; render(); window.scrollTo({ top: 0 }); } }, `声部の進め方の禁止事項（と例外）${ORCH_RULES.length}項目 →`))));

    // ① 進行とテクスチャ
    const sec = h('section', { class: 'card' },
      h('h2', {}, `${prog.name} `, h('small', { class: 'note' }, `${prog.alias}・${prog.mood}`)),
      h('p', {}, prog.desc),
      h('p', { class: 'tip' }, '🎻 オーケストラでは: ' + prog.orch),
      h('div', { class: 'keyrow' }, h('span', { class: 'lbl' }, `調（${prog.mode === 'minor' ? '短調' : '長調'}）:`),
        chips(keys.map((k) => ({ value: k, label: noteDisplay(parseNote(k)) + (prog.mode === 'minor' ? 'm' : '') })), st.key, (v) => { st.key = v; render(); })),
      h('div', { class: 'keyrow' }, h('span', { class: 'lbl' }, '配置:'),
        chips(TEXTURES.map((t) => ({ value: t.id, label: t.name, title: t.inst })), st.tex, (v) => { st.tex = v; render(); })),
      h('p', { class: 'note' }, h('b', {}, tex.name), `（${tex.inst}）: ${tex.desc}`));
    const tempoVal = h('b', {}, st.tempo);
    const playBtn = h('button', { class: 'btn primary', type: 'button', onclick: () => {
      if (transport.playing && transport.arr === arr) return transport.stop();
      transport.play(arr, { tempo: st.tempo, loop: st.loop });
    } }, '▶ 再生');
    sec.append(h('div', { class: 'controls' },
      h('label', { class: 'ctl' }, h('span', {}, 'テンポ ', tempoVal),
        h('input', { type: 'range', min: 40, max: 160, value: st.tempo, oninput: (e) => { st.tempo = +e.target.value; tempoVal.textContent = st.tempo; setQuery({ tempo: st.tempo }); } })),
      h('label', { class: 'ctl check' }, h('input', { type: 'checkbox', checked: st.loop, onchange: (e) => { st.loop = e.target.checked; } }), h('span', {}, 'ループ')),
      playBtn, audioBadge()));
    const bars = progressionBars(prog, st.key);
    arr = arrangeWith(bars, tex.pattern, (c) => tex.voice(c));
    const chipBar = h('div', { class: 'chord-strip' }, arr.voiced.map((v, i) => h('button', { class: 'cchip', type: 'button', onclick: () => showChord(i) },
      h('span', { class: 'sym' }, chordSymbol(v.chord)), h('span', { class: 'deg' }, degreeDisplay(bars.flat()[i].degree)))));
    // 低音の音程限界チェック
    const lilBad = arr.voiced.flatMap((v) => checkLowIntervals([...v.lh, ...v.rh].map((x) => x.midi)).map((b) => `${chordSymbol(v.chord)}: ${midiToFlatName(b.lower)}–${midiToFlatName(b.upper)}（${b.name}。目安 ${b.limit} 以上）`));
    const lilBox = h('p', { class: lilBad.length ? 'tip' : 'note' }, lilBad.length
      ? ['⚠ 低音で濁りやすい音程: ', lilBad.join(' ／ ')]
      : '✓ 低音域の音程限界（下表）をすべて満たしています。低い音ほど間隔を広く、という倍音列の並びに沿った配置です。');
    const kbdBox = h('div', { class: 'kbd-wrap' });
    const scoreBox = h('div', { class: 'score' });
    sec.append(chipBar, lilBox, h('div', { class: 'kbd-head' }, legend()), kbdBox, scoreBox);
    main.append(sec);
    out = renderScore(scoreBox, arr.measures, {});
    kbd = createKeyboard(kbdBox, rangeFor(arr.events.flatMap((e) => (e.notes ? e.notes.map((n) => n.midi) : [])), 36));
    showChord(0);

    function showChord(i) {
      const v = arr.voiced[i];
      kbd.set(v.rh.map((x, j) => ({ ...x, finger: v.rhF[j] })), v.lh.map((x, j) => ({ ...x, finger: v.lhF[j], bass: !!v.chord.bass && j === 0 })));
      [...chipBar.children].forEach((c, j) => c.classList.toggle('on', j === i));
    }
    render.showChord = showChord;
    render.playBtn = playBtn;
    render.chipBar = chipBar;

    // ② 進行の一覧（このコーナー独自の進行集）
    const tbl = h('table', { class: 'grid' }, h('tr', {}, h('th', {}, '進行'), h('th', {}, 'ディグリー'), h('th', { class: 'nowrap' }, 'キーCでは'), h('th', {}, '雰囲気・場面')),
      ORCH_PROGRESSIONS.map((p) => {
        const k = 'C';
        const cs = progressionBars(p, k).map((b) => b.map((c) => chordSymbol(c.chord)).join(' ')).join(' | ');
        return h('tr', { class: p.id === st.id ? 'on' : '' },
          h('td', {}, h('a', { href: '#', onclick: (e) => { e.preventDefault(); st.id = p.id; st.key = null; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }, p.name)),
          h('td', { class: 'nowrap' }, p.bars.map((b) => b.map(degreeDisplay).join(' ')).join(' | ')),
          h('td', { class: 'nowrap' }, cs + (p.mode === 'minor' ? '（Cm）' : '')),
          h('td', {}, p.mood));
      }));
    main.append(h('section', { class: 'card' }, h('h2', {}, '進行集：オーケストラ・映画音楽の和声'),
      h('p', {}, 'ポップスの定番進行（コード進行ページ）とは別に、管弦楽や映画音楽で響きの「色」を作る進行をまとめました。短調の進行は日本式のディグリー（長音階基準: ♭III, ♭VI, ♭VII）で書いています。'),
      h('div', { class: 'scroll-x' }, tbl)));

    // ③ 原則
    const lil = h('table', { class: 'grid' }, h('tr', {}, h('th', {}, '音程'), h('th', {}, 'これより下の音から重ねると濁る（目安）')),
      LOW_INTERVAL_LIMITS.map((l) => h('tr', {}, h('td', {}, l.name), h('td', {}, midiToFlatName(l.low)))));
    main.append(h('section', { class: 'card' }, h('h2', {}, 'オーケストラ風に弾くための原則'),
      h('ol', {},
        h('li', {}, h('b', {}, '倍音列の並びに合わせる。'), '低音は間隔を広く（オクターブ・5度）、高音ほど密集させる。自然の倍音が下ほど広く上ほど狭く並ぶので、この配置がいちばん澄んで響く。'),
        h('li', {}, h('b', {}, '低音域の音程限界を守る。'), '3度や2度を低い音域で重ねると濁る。下の表の音より低い所では、その音程を使わない。'),
        h('li', {}, h('b', {}, '役割を分けて考える。'), 'ベース・和声のパッド・旋律・対旋律・リズムの5役を、どちらの手のどの指が受け持つかを決める。'),
        h('li', {}, h('b', {}, '音色を打鍵で描き分ける。'), '弦は全員同じ強さで均一に（ペダルでつなぐ）、木管は各声部を指でレガートに、金管は芯のある音でやや強く。'),
        h('li', {}, h('b', {}, '重ねる（ダブリング）のはオクターブで。'), '旋律やベースをオクターブで重ねると、音量ではなく「厚み」が増す。トゥッティの基本。')),
      h('h3', {}, '低音域の音程限界（Low Interval Limits）'),
      h('div', { class: 'scroll-x' }, lil),
      h('p', { class: 'note' }, '値は商業音楽・ジャズ編曲の教本で広く使われる目安です（完全5度とオクターブだけは低くても濁りにくい）。'),
      h('h3', {}, '楽器の役割 → ピアノでの置き換え'),
      h('div', { class: 'scroll-x' }, h('table', { class: 'grid' }, h('tr', {}, h('th', {}, 'オーケストラ'), h('th', {}, 'ピアノでは')), ROLE_MAP.map(([a, b]) => h('tr', {}, h('td', {}, a), h('td', {}, b)))))));

    // ④ 出典
    main.append(h('section', { class: 'card' }, h('h2', {}, '参考資料'),
      h('ul', { class: 'links' }, SOURCES.map(([t, u]) => h('li', {}, h('a', { href: u, target: '_blank', rel: 'noopener' }, t))))));
  }

  transport.on('frame', ({ active, chordEv, measure }) => {
    if (!main.isConnected || transport.arr !== arr || !out) return;
    const rh = [], lh = [];
    active.forEach((e) => e.notes.forEach((n, i) => (e.hand === 'R' ? rh : lh).push({ ...n, finger: e.fingers[i] })));
    kbd.set(rh, lh);
    if (chordEv && render.chipBar) [...render.chipBar.children].forEach((c, j) => c.classList.toggle('on', j === chordEv.chordIndex));
    if (measure !== lastMeasure) {
      lastMeasure = measure;
      out.measures.forEach((m, i) => m.hl.classList.toggle('active', i === measure));
    }
  });
  transport.on('state', (on) => {
    if (!main.isConnected || !render.playBtn) return;
    render.playBtn.textContent = on && transport.arr === arr ? '■ 停止' : '▶ 再生';
    if (!on && out) { out.measures.forEach((m) => m.hl.classList.remove('active')); lastMeasure = -1; render.showChord?.(0); }
  });

  render();
}
