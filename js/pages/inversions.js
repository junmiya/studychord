// 転回形・ボイスリーディング・指番号の原則
import { h, chips, setQuery, getQuery, ProgressionView, legend, audioBadge } from '../ui.js';
import { MAJOR_KEYS, parseNote, noteDisplay, makeKey, degreeToChord, chordSymbol, CHORD_BY_ID } from '../theory.js';
import { dictionaryInversions, inversionName, stack, rotations, tones, reduceTones } from '../voicing.js';
import { fingerChord } from '../fingering.js';
import { renderScore } from '../score.js';
import { transport } from '../player.js';
import { createKeyboard, rangeFor } from '../keyboard.js';
import { PROG_BY_ID } from '../data.js';
import { progressionBars } from '../build.js';

const EX_TYPES = ['maj', 'm', '7', 'maj7', 'm7', 'm7b5', 'dim7', 'sus4'];

export function inversionsPage(root) {
  const q = getQuery();
  const st = { key: MAJOR_KEYS.includes(q.key) ? q.key : 'C', type: EX_TYPES.includes(q.type) ? q.type : 'maj' };
  const wrap = h('div', { class: 'single' });
  root.append(wrap);

  function render() {
    setQuery({ key: st.key, type: st.type });
    wrap.innerHTML = '';
    wrap.append(h('header', { class: 'page-head' }, h('h1', {}, '転回形・ボイスリーディング・指番号'),
      h('p', {}, '転回形は「同じ和音の音を、どの音を一番下にして積むか」の違いです。進行の中で転回形を選び分けると、手の移動が小さくなり（ボイスリーディング）、響きも滑らかになります。')),
    h('div', { class: 'keyrow' }, h('span', { class: 'lbl' }, '調:'),
      chips(MAJOR_KEYS.map((k) => ({ value: k, label: noteDisplay(parseNote(k)) })), st.key, (v) => { st.key = v; render(); })));

    // 1. 指番号の原則（表は計算で生成）
    const rules = h('section', { class: 'card' }, h('h2', {}, '① 指番号の原則'),
      h('ul', {},
        h('li', {}, '指番号は両手とも ', h('b', {}, '1=親指, 2=人差し指, 3=中指, 4=薬指, 5=小指'), '。'),
        h('li', {}, '右手の3和音: 基本形 ', h('b', {}, '1-3-5'), '、第1転回形 ', h('b', {}, '1-2-5'), '、第2転回形 ', h('b', {}, '1-3-5'), '。'),
        h('li', {}, '左手の3和音: 基本形 ', h('b', {}, '5-3-1'), '、第1転回形 ', h('b', {}, '5-3-1'), '、第2転回形 ', h('b', {}, '5-2-1'), '（低い音から）。'),
        h('li', {}, '覚え方: ', h('b', {}, '小指の隣の音程が3度なら「3」、4度なら「2」'), 'の指を使う。右手は上端、左手は下端を見る。'),
        h('li', {}, '4和音（7th）は右手 ', h('b', {}, '1-2-3-5'), '、左手 ', h('b', {}, '5-3-2-1'), ' が基本。音の間隔によって 1-2-4-5 などに変わる。'),
        h('li', {}, 'このサイトの指番号は、上の原則を「指どうしの快適な開き」の表に置き換えて自動計算しています（全調・全コードで一貫）。')),
      h('p', {}, '下の表は選択中の調の主和音で計算した結果です。種類を切り替えて確かめてください。'),
      chips(EX_TYPES.map((t) => ({ value: t, label: noteDisplay(parseNote(st.key)) + CHORD_BY_ID[t].sym })), st.type, (v) => { st.type = v; render(); }));
    const chord = { root: parseNote(st.key), type: st.type };
    const invs = dictionaryInversions(chord);
    const tbl = h('table', { class: 'grid' }, h('tr', {}, h('th', {}, '転回形'), h('th', {}, '音（低→高）'), h('th', {}, '右手'), h('th', {}, '左手（1オクターブ下）')));
    invs.forEach((v) => {
      tbl.append(h('tr', {}, h('td', {}, inversionName(v, chord)), h('td', { class: 'nowrap' }, v.map((x) => noteDisplay(x.n)).join('–')),
        h('td', { class: 'fing rh' }, fingerChord(v.map((x) => x.midi), 'R').join('-')),
        h('td', { class: 'fing lh' }, fingerChord(v.map((x) => x.midi - 12), 'L').join('-'))));
    });
    rules.append(tbl);
    wrap.append(rules);

    // 2. 転回形の練習（上行・下行）
    const ex = h('section', { class: 'card' }, h('h2', {}, `② 転回形の練習：${chordSymbol(chord)} を上行・下行`),
      h('p', {}, '右手は転回形を順に上がって下りる。左手は1オクターブ下で同じことを左手の指番号で。毎日全調で練習すると、どの転回形もすぐ掴めるようになります。'));
    const exArr = exercise(chord, makeKey(st.key));
    const exScore = h('div', { class: 'score' });
    const exKbd = h('div', { class: 'kbd-wrap' });
    const exBtn = h('button', { class: 'btn primary', onclick: () => {
      if (transport.playing && transport.arr === exArr) return transport.stop();
      transport.play(exArr, { tempo: 72 });
    } }, '▶ 再生');
    ex.append(h('div', { class: 'btns' }, exBtn), h('div', { class: 'kbd-head' }, legend(), audioBadge()), exKbd, exScore);
    wrap.append(ex);
    renderScore(exScore, exArr.measures, { perRow: 2 });
    const kb = createKeyboard(exKbd, rangeFor(exArr.events.flatMap((e) => e.notes.map((n) => n.midi)), 36));
    const first = (hand) => exArr.events.find((e) => e.hand === hand);
    const showFirst = () => kb.set(first('R').notes.map((n, i) => ({ ...n, finger: first('R').fingers[i] })), first('L').notes.map((n, i) => ({ ...n, finger: first('L').fingers[i] })));
    showFirst();
    transport.on('frame', ({ active }) => {
      if (transport.arr !== exArr) return;
      const rh = [], lh = [];
      active.forEach((e) => e.notes.forEach((n, i) => (e.hand === 'R' ? rh : lh).push({ ...n, finger: e.fingers[i] })));
      kb.set(rh, lh);
    });
    transport.on('state', (on) => { exBtn.textContent = on && transport.arr === exArr ? '■ 停止' : '▶ 再生'; if (!on && exKbd.isConnected) showFirst(); });

    // 3. ボイスリーディング比較
    const cmp = h('section', { class: 'card' }, h('h2', {}, '③ ボイスリーディング：基本形だけ vs 転回形を選ぶ'),
      h('p', {}, '同じ進行を「すべて基本形」で弾くと手が大きく跳びます。前の和音に最も近い転回形を選ぶと、共通音は保持され、他の音も2度以内で動きます。下の2つを聴き比べ、「右手の総移動量」を比べてください。'));
    const prog = PROG_BY_ID.cadence;
    const a = h('div', {}), b = h('div', {});
    cmp.append(h('h3', {}, 'A. 基本形のみ'), a, h('h3', {}, 'B. ボイスリーディング（転回形を自動選択）'), b);
    wrap.append(cmp);
    ProgressionView(a, { getBars: () => progressionBars(prog, st.key), state: { family: 'basic', pattern: 'half', tempo: 80 } });
    ProgressionView(b, { getBars: () => progressionBars(prog, st.key), state: { family: 'keyboard', pattern: 'half', tempo: 80 } });

    // 4. 分数コードと転回形
    wrap.append(h('section', { class: 'card' }, h('h2', {}, '④ 分数コード（オンコード）と転回形の関係'),
      h('ul', {},
        h('li', {}, h('b', {}, 'C/E'), ' は「C の和音を E をベースにして」＝ 第1転回形をバスに指定したもの。'),
        h('li', {}, h('b', {}, 'C/G'), ' は第2転回形。ベースが順次進行する進行（カノン進行など）で使う。'),
        h('li', {}, h('b', {}, 'F/G'), ' のように構成音にない音をベースにすると、別の響き（G7sus4 に近い）になる。'),
        h('li', {}, 'ピアノでは「左手＝分数の右側（ベース）」「右手＝分数の左側（和音）」と分けて考えると弾きやすい。')),
      h('p', {}, h('a', { href: `#/progressions?id=kanon&key=${encodeURIComponent(st.key)}&pat=ballad` }, 'カノン進行（分数コード）を開く →'))));
  }
  render();
}

/** 転回形の上行・下行練習を「演奏データ」として組み立てる */
function exercise(chord, key) {
  const ts = reduceTones(tones(chord), 4, true);
  const invs = dictionaryInversions(chord);
  const n = invs.length;
  const top = stack(rotations(ts).find((r) => r[0].role === 'root') || rotations(ts)[0], invs[0][0].midi + 12);
  const seq = [...invs, top, ...invs.slice(1).reverse()];
  const lhSeq = seq.map((v) => v.map((x) => ({ ...x, midi: x.midi - 12 })));
  const per = 4;
  const measures = [], events = [];
  const sym = chordSymbol(chord);
  for (let m = 0; m * per < seq.length; m++) {
    const rh = [], lh = [];
    for (let i = m * per; i < m * per + per; i++) {
      const v = seq[i], l = lhSeq[i];
      if (!v) { rh.push({ dur: 'q', beats: 1, notes: [], fingers: [], rest: true }); lh.push({ dur: 'q', beats: 1, notes: [], fingers: [], rest: true }); continue; }
      const rf = fingerChord(v.map((x) => x.midi), 'R');
      const lf = fingerChord(l.map((x) => x.midi), 'L');
      rh.push({ dur: 'q', beats: 1, notes: v, fingers: rf });
      lh.push({ dur: 'q', beats: 1, notes: l, fingers: lf });
      events.push({ beat: i, beats: 1, hand: 'R', notes: v, fingers: rf, measure: m });
      events.push({ beat: i, beats: 1, hand: 'L', notes: l, fingers: lf, measure: m });
    }
    measures.push({ key, meter: 4, chords: m === 0 ? [{ symbol: sym, beat: 0 }] : [], rh, lh });
  }
  return { measures, events, totalBeats: measures.length * 4, swing: false, voiced: [] };
}
