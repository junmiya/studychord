// 即伴奏ドリル：メロディ＋コード譜を見て、その場で伴奏をつける
import { h, chips, select, setQuery, getQuery, legend, audioBadge, groupBy } from '../ui.js';
import { DRILL_SONGS, SONG_BY_ID, DRILL_LEVELS, DRILL_STEPS, DRILL_STAGES } from '../melodies.js';
import { arrangeDrill, practiceTrack, answerTrack, lhPatternsFor, accPatternsFor, defaultPattern, getPattern, songMeter } from '../drill.js';
import { PROG_BY_ID } from '../data.js';
import { MAJOR_KEYS, parseNote, noteDisplay } from '../theory.js';
import { renderScore } from '../score.js';
import { createKeyboard, rangeFor } from '../keyboard.js';
import { transport } from '../player.js';
import * as S from '../store.js';

const KEY_ORDER = ['C', 'F', 'G', 'D', 'Bb', 'Eb', 'A', 'Ab', 'E', 'Db', 'B', 'F#']; // 実用キー順に巡回
const doneKey = (song, lv, key) => S.doneKey('drill:' + song, 'L' + lv, key);
const stepCleared = (s) => s.keys.filter((k) => S.isDone(doneKey(s.song, s.lv, k))).length;
const stepComplete = (s) => stepCleared(s) === s.keys.length;
const firstOpenStep = () => (DRILL_STEPS.find((s) => !stepComplete(s)) || DRILL_STEPS[DRILL_STEPS.length - 1]).n;

export function drillPage(root) {
  const q = getQuery();
  const st = {
    id: SONG_BY_ID[q.id] ? q.id : DRILL_SONGS[0].id,
    key: MAJOR_KEYS.includes(q.key) ? q.key : 'C',
    lv: Math.min(5, Math.max(1, +(q.lv || 1))),
    pat: q.pat || '',
    tempo: +(q.tempo || 72),
    melody: q.mel !== '0',
    click: q.click !== '0',
    showAnswer: false,
    step: null,
  };
  // ステップ指定、または何も指定がなければ「まだクリアしていない最初のステップ」から始める
  if (+q.step >= 1 && +q.step <= DRILL_STEPS.length) applyStep(+q.step, MAJOR_KEYS.includes(q.key) ? q.key : null);
  else if (!q.id) applyStep(firstOpenStep());

  function applyStep(n, key = null) {
    const s = DRILL_STEPS[n - 1];
    st.step = n; st.id = s.song; st.lv = s.lv; st.showAnswer = false;
    if (s.pat) st.pat = s.pat;
    st.key = key && s.keys.includes(key) ? key : (s.keys.find((k) => !S.isDone(doneKey(s.song, s.lv, k))) || s.keys[0]);
  }
  const curStep = () => (st.step ? DRILL_STEPS[st.step - 1] : null);
  const side = h('aside', { class: 'side' });
  const main = h('section', { class: 'main' });
  root.append(h('div', { class: 'layout' }, side, main));

  let drill = null, leadOut = null, ansOut = null, kbd = null, lastMeasure = -1;
  let leadArr = null, ansArr = null; // 今鳴らしている演奏データ（どちらの譜面を光らせるかの判定用）
  const playingWhat = () => (!transport.playing ? null : transport.arr === leadArr ? 'lead' : transport.arr === ansArr ? 'answer' : null);

  function renderSide() {
    side.innerHTML = '';
    side.append(h('p', { class: 'note' }, 'メロディとコード譜だけを見て、その場で伴奏をつける練習。上の STEP から順に進めると、コード弾きが一歩ずつできるようになります。曲はこのサイトのオリジナル曲と、著作権の切れた曲です。'));
    side.append(h('h3', {}, 'STEP で進める（おすすめ）'));
    DRILL_STAGES.forEach((stg) => {
      const steps = DRILL_STEPS.filter((x) => x.stage === stg.id);
      side.append(h('div', { class: 'stage-name' }, stg.name), h('ul', { class: 'navlist' }, steps.map((x) => {
        const c = stepCleared(x);
        return h('li', {}, h('a', { href: '#', class: (x.n === st.step ? 'on' : '') + (c === x.keys.length ? ' cleared' : ''), onclick: (e) => { e.preventDefault(); applyStep(x.n); render(); } },
          `${c === x.keys.length ? '✓ ' : ''}STEP ${x.n} ${SONG_BY_ID[x.song].title}`,
          h('small', {}, `Lv${x.lv}${x.newItems.length ? '　新: ' + x.newItems.join('・') : ''}　${c}/${x.keys.length}調`)));
      })));
    });
    side.append(h('h3', {}, '曲から自由に選ぶ'));
    for (const [lvName, items] of groupBy(DRILL_SONGS, 'level', ['入門', '初級', '中級'])) {
      side.append(h('div', { class: 'stage-name' }, lvName), h('ul', { class: 'navlist' }, items.map((s) => h('li', {},
        h('a', { href: '#', class: !st.step && s.id === st.id ? 'on' : '', onclick: (e) => { e.preventDefault(); st.id = s.id; st.step = null; st.showAnswer = false; render(); } },
          s.title, h('small', {}, `${PROG_BY_ID[s.prog]?.name || ''}　✓${S.countDone('drill:' + s.id + '|')}`))))));
    }
  }

  function patternChoices() {
    const song = SONG_BY_ID[st.id];
    if (st.lv === 4) return lhPatternsFor(song);
    if (st.lv === 5) return accPatternsFor(song);
    return [];
  }

  function render() {
    transport.stop();
    const song = SONG_BY_ID[st.id];
    const pats = patternChoices();
    if (pats.length && !pats.includes(st.pat)) st.pat = defaultPattern(song, st.lv);
    setQuery({ step: st.step || '', id: st.step ? '' : st.id, key: st.key, lv: st.step ? '' : st.lv, pat: pats.length ? st.pat : '', tempo: st.tempo, mel: st.melody ? '' : '0', click: st.click ? '' : '0' });
    drill = arrangeDrill(song, st.key, st.lv, st.pat);
    renderSide();
    main.innerHTML = '';
    const level = DRILL_LEVELS[st.lv - 1];
    const prog = PROG_BY_ID[song.prog];

    // 見出し
    main.append(h('header', { class: 'page-head' },
      h('h1', {}, song.title, ' ', h('small', {}, song.credit)),
      h('p', {}, song.desc),
      song.check ? h('p', { class: 'tip' }, '⚠ このメロディは記憶から書き起こしたもので、まだ楽譜と照合していません。違う所があれば直します。') : null,
      h('p', { class: 'tags' }, '学べる要素: ', song.learn.map((t) => h('span', { class: 'tag' }, t)),
        prog ? h('a', { href: `#/progressions?id=${prog.id}&key=${encodeURIComponent(st.key)}`, class: 'small-link' }, ` ${prog.name}を開く →`) : '')));

    // ステップ表示
    const step = curStep();
    if (step) {
      const c = stepCleared(step);
      const stg = DRILL_STAGES.find((x) => x.id === step.stage);
      main.append(h('section', { class: 'card step-card' + (c === step.keys.length ? ' cleared' : '') },
        h('div', { class: 'step-top' }, h('span', { class: 'step-no' }, `STEP ${step.n} / ${DRILL_STEPS.length}`), h('span', { class: 'note' }, stg.name)),
        h('p', {}, h('b', {}, '目標: '), step.goal),
        step.newItems.length ? h('p', { class: 'tags' }, '新しく出てくるもの: ', step.newItems.map((t) => h('span', { class: 'tag' }, t))) : null,
        h('p', {}, `クリア条件: ${step.keys.map((k) => noteDisplay(parseNote(k))).join('・')} の ${step.keys.length} 調で「弾けた」を記録（いま ${c} / ${step.keys.length}）`),
        h('div', { class: 'btns' },
          step.n > 1 ? h('button', { class: 'btn', type: 'button', onclick: () => { applyStep(step.n - 1); render(); } }, `← STEP ${step.n - 1}`) : null,
          step.n < DRILL_STEPS.length ? h('button', { class: 'btn' + (c === step.keys.length ? ' primary' : ''), type: 'button', onclick: () => { applyStep(step.n + 1); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }, `STEP ${step.n + 1} へ →`) : null)));
    }

    // 設定
    const keyList = step ? step.keys : MAJOR_KEYS;
    const keyChips = chips(keyList.map((k) => ({ value: k, label: noteDisplay(parseNote(k)) + (S.isDone(doneKey(song.id, st.lv, k)) ? ' ✓' : '') })), st.key, (v) => { st.key = v; st.showAnswer = false; render(); });
    const lvChips = chips(DRILL_LEVELS.map((l) => ({ value: l.id, label: `Lv${l.id} ${l.short}`, title: l.name })), st.lv, (v) => { st.lv = +v; st.step = null; st.showAnswer = false; render(); });
    const tempoVal = h('b', {}, st.tempo);
    const ctl = h('div', { class: 'controls' },
      pats.length ? select(st.lv === 4 ? '左手のパターン' : '伴奏パターン', pats.map((id) => ({ value: id, label: getPattern(id).name })), st.pat, (v) => { st.pat = v; render(); }) : null,
      h('label', { class: 'ctl' }, h('span', {}, 'テンポ ', tempoVal),
        h('input', { type: 'range', min: 40, max: 160, value: st.tempo, oninput: (e) => { st.tempo = +e.target.value; tempoVal.textContent = st.tempo; setQuery({ tempo: st.tempo }); } })),
      h('label', { class: 'ctl check' }, h('input', { type: 'checkbox', checked: st.melody, onchange: (e) => { st.melody = e.target.checked; setQuery({ mel: st.melody ? '' : '0' }); } }), h('span', {}, 'お手本のメロディを鳴らす')),
      h('label', { class: 'ctl check' }, h('input', { type: 'checkbox', checked: st.click, onchange: (e) => { st.click = e.target.checked; setQuery({ click: st.click ? '' : '0' }); } }), h('span', {}, 'メトロノーム')));
    main.append(h('section', { class: 'card' },
      h('div', { class: 'keyrow' }, h('span', { class: 'lbl' }, step ? 'このSTEPの調:' : '調:'), keyChips),
      h('div', { class: 'keyrow' }, h('span', { class: 'lbl' }, 'レベル:'), lvChips),
      h('div', { class: 'tip' }, h('b', {}, level.name), h('br'), level.task, h('br'), h('small', {}, '💡 ' + level.hint)),
      ctl));

    // ① リードシート（問題）
    const leadBox = h('div', { class: 'score' });
    const practiceBtn = h('button', { class: 'btn primary', type: 'button', 'data-role': 'lead', onclick: () => {
      if (playingWhat() === 'lead') return transport.stop();
      leadArr = practiceTrack(drill, { melody: st.lv === 5 ? true : st.melody, click: st.click });
      transport.play(leadArr, { tempo: st.tempo, countIn: 4 });
    } }, '▶ 練習スタート（1小節カウント）');
    main.append(h('section', { class: 'card' },
      h('h2', {}, '① 問題：メロディとコード譜'),
      h('p', {}, st.lv === 5
        ? 'メロディは機械が鳴らします（歌っても OK）。コードネームだけを見て、両手で伴奏を合わせてください。'
        : 'この譜面だけを見て弾きます。左手（と右手の和音）は自分でつけてください。「練習スタート」で4拍のカウントのあとにお手本のメロディが鳴ります。'),
      h('div', { class: 'btns' }, practiceBtn, audioBadge()),
      leadBox));
    leadOut = renderScore(leadBox, drill.lead.measures, { trebleOnly: true, showFingers: false, perRow: leadBox.clientWidth >= 600 ? 4 : song.bars.some((b) => b.ch.length > 1) ? 1 : 2 });

    // ② 答え（模範伴奏）
    const ansSec = h('section', { class: 'card ans-sec' }, h('h2', {}, '② 答え合わせ：模範伴奏'));
    main.append(ansSec);
    ansOut = null; kbd = null;
    if (!st.showAnswer) {
      ansSec.append(h('p', {}, 'まず自分で弾いてから開きましょう。指番号つきの譜面・鍵盤・模範演奏が出ます。'),
        h('button', { class: 'btn', type: 'button', onclick: () => { st.showAnswer = true; render(); main.querySelector('.ans-sec')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }, '模範伴奏を見る'));
    } else {
      const kbdBox = h('div', { class: 'kbd-wrap' });
      const scoreBox = h('div', { class: 'score' });
      const ansBtn = h('button', { class: 'btn primary', type: 'button', 'data-role': 'answer', onclick: () => {
        if (playingWhat() === 'answer') return transport.stop();
        ansArr = answerTrack(drill);
        transport.play(ansArr, { tempo: st.tempo, countIn: 0 });
      } }, '▶ 模範演奏');
      ansSec.append(h('div', { class: 'btns' }, ansBtn, h('button', { class: 'btn', type: 'button', onclick: () => { st.showAnswer = false; render(); } }, '答えを隠す')),
        h('div', { class: 'kbd-head' }, legend()), kbdBox, scoreBox);
      ansOut = renderScore(scoreBox, drill.measures, {});
      const all = drill.events.flatMap((e) => (e.notes ? e.notes.map((n) => n.midi) : []));
      kbd = createKeyboard(kbdBox, rangeFor(all, 36));
      showFirst();
    }

    // ③ 記録
    const dk = doneKey(song.id, st.lv, st.key);
    const done = S.isDone(dk);
    const n = MAJOR_KEYS.filter((k) => S.isDone(doneKey(song.id, st.lv, k))).length;
    const order = step ? step.keys : KEY_ORDER;
    const cur = order.indexOf(st.key === 'Gb' ? 'F#' : st.key);
    const rest = order.slice(cur + 1).concat(order.slice(0, cur + 1)).filter((k) => k !== st.key);
    const nextKey = (step && rest.find((k) => !S.isDone(doneKey(song.id, st.lv, k)))) || rest[0] || st.key;
    const stepDoneNow = step && stepComplete(step);
    main.append(h('section', { class: 'card' }, h('h2', {}, '③ 記録して次へ'),
      h('p', {}, step
        ? (stepDoneNow ? `🎉 STEP ${step.n} クリア！ 次の STEP へ進みましょう。` : `STEP ${step.n}: ${stepCleared(step)} / ${step.keys.length} 調クリア。この調で弾けたら記録して、次の調へ。`)
        : `この曲の Lv${st.lv}: ${n} / ${MAJOR_KEYS.length} 調で弾けた。全調で弾けたら次のレベルへ。`),
      h('div', { class: 'btns' },
        h('button', { class: 'btn' + (done ? ' done' : ''), type: 'button', onclick: () => { S.setDone(dk, !done); render(); } }, done ? `✓ ${noteDisplay(parseNote(st.key))} で弾けた（記録済み）` : `${noteDisplay(parseNote(st.key))} で弾けた ✓`),
        stepDoneNow && step.n < DRILL_STEPS.length
          ? h('button', { class: 'btn primary', type: 'button', onclick: () => { applyStep(step.n + 1); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }, `STEP ${step.n + 1} へ →`)
          : h('button', { class: 'btn primary', type: 'button', onclick: () => { st.key = nextKey; st.showAnswer = false; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }, `次の調（${noteDisplay(parseNote(nextKey))}）へ →`),
        !step && st.lv < 5 ? h('button', { class: 'btn', type: 'button', onclick: () => { st.lv += 1; st.showAnswer = false; render(); } }, `Lv${st.lv + 1} へ →`) : null)));
  }

  function showFirst() {
    if (!kbd) return;
    const first = (hand) => drill.events.find((e) => e.hand === hand && e.notes);
    const r = first('R'), l = first('L');
    kbd.set(r ? r.notes.map((n, i) => ({ ...n, finger: r.fingers[i] })) : [], l ? l.notes.map((n, i) => ({ ...n, finger: l.fingers[i] })) : []);
  }

  transport.on('frame', ({ active, measure }) => {
    const what = playingWhat();
    if (!main.isConnected || !what) return;
    const out = what === 'lead' ? leadOut : ansOut;
    if (what === 'answer' && kbd) {
      const rh = [], lh = [];
      active.forEach((e) => e.notes.forEach((n, i) => (e.hand === 'L' ? lh : rh).push({ ...n, finger: e.fingers?.[i] })));
      kbd.set(rh, lh);
    }
    if (out && measure !== lastMeasure) {
      lastMeasure = measure;
      out.measures.forEach((m, i) => m.hl.classList.toggle('active', i === measure));
      const el = out.measures[measure]?.hl;
      if (el) { const r = el.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    }
  });
  transport.on('state', (on) => {
    if (!main.isConnected) return;
    const what = playingWhat();
    main.querySelectorAll('[data-role]').forEach((b) => {
      if (b.dataset.role === 'lead') b.textContent = what === 'lead' ? '■ 停止（練習）' : '▶ 練習スタート（1小節カウント）';
      if (b.dataset.role === 'answer') b.textContent = what === 'answer' ? '■ 停止' : '▶ 模範演奏';
    });
    if (!on) {
      [leadOut, ansOut].forEach((o) => o && o.measures.forEach((m) => m.hl.classList.remove('active')));
      lastMeasure = -1; showFirst();
    }
  });

  render();
}
