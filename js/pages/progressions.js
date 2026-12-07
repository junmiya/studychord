// コード進行：進行レシピ × 12調 × 伴奏パターン × ボイシング ＋ 代表曲・練習記録・全キー転調ドリル
import { h, chips, setQuery, getQuery, ProgressionView, groupBy } from '../ui.js';
import { PROGRESSIONS, PROG_BY_ID } from '../data.js';
import { progressionBars } from '../build.js';
import { MAJOR_KEYS, MINOR_KEYS, parseNote, noteDisplay, degreeDisplay, keyNameJa, makeKey, keyName } from '../theory.js';
import { PATTERN_BY_ID } from '../patterns.js';
import * as S from '../store.js';

const CYCLE = {
  major: { fifths: ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'], practical: ['C', 'F', 'G', 'D', 'Bb', 'Eb'], chromatic: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] },
  minor: { fifths: ['A', 'E', 'B', 'F#', 'C#', 'G#', 'Eb', 'Bb', 'F', 'C', 'G', 'D'], practical: ['A', 'D', 'E', 'G', 'C', 'B'], chromatic: ['A', 'Bb', 'B', 'C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#'] },
};
const DRILLS = [
  { value: 'off', label: 'この調だけ' },
  { value: 'practical', label: '実用キー6つを巡回' },
  { value: 'fifths', label: '全12キー（5度圏順）' },
  { value: 'chromatic', label: '全12キー（半音ずつ上）' },
];
function rotateFrom(list, k) { const i = list.indexOf(k); return i < 0 ? list : list.slice(i).concat(list.slice(0, i)); }

export function progressionsPage(root) {
  const q = getQuery();
  const st = {
    id: PROG_BY_ID[q.id] ? q.id : 'ohdo',
    key: q.key || null,
    pattern: PATTERN_BY_ID[q.pat] ? q.pat : 'whole',
    family: q.v || 'pop',
    tempo: +(q.tempo || 84),
    drill: q.drill || 'off',
  };
  const side = h('aside', { class: 'side' });
  const main = h('section', { class: 'main' });
  root.append(h('div', { class: 'layout' }, side, main));

  function renderSide() {
    side.innerHTML = '';
    for (const [cat, items] of groupBy(PROGRESSIONS, 'cat', ['必須4進行', '基礎', 'J-POP', 'ポップス', 'ジャズ', 'ブルース'])) {
      side.append(h('h3', {}, cat), h('ul', { class: 'navlist' }, items.map((p) => h('li', {},
        h('a', { href: '#', class: p.id === st.id ? 'on' : '', onclick: (e) => { e.preventDefault(); st.id = p.id; st.key = null; render(); } },
          p.name, h('small', {}, `${p.alias}　✓${S.countDone(p.id + '|key|')}/12`))))));
    }
  }

  function bars(prog) {
    if (st.drill === 'off') return progressionBars(prog, st.key);
    const keys = rotateFrom(CYCLE[prog.mode][st.drill], st.key);
    return keys.flatMap((k) => {
      const b = progressionBars(prog, k);
      b[0][0].label = 'Key: ' + keyName(makeKey(k, prog.mode));
      return b;
    });
  }

  function render() {
    const prog = PROG_BY_ID[st.id];
    const keys = prog.mode === 'minor' ? MINOR_KEYS : MAJOR_KEYS;
    if (!st.key || !keys.includes(st.key)) st.key = prog.mode === 'minor' ? 'A' : 'C';
    renderSide();
    main.innerHTML = '';
    const key = makeKey(st.key, prog.mode);
    const keyDone = S.doneKey(prog.id, 'key', st.key);
    const songs = [...(prog.songs || []).map((s) => ({ ...s, builtin: true })), ...S.userSongs(prog.id)];
    main.append(
      h('header', { class: 'page-head' },
        h('h1', {}, prog.name, prog.alias ? h('small', {}, ' ' + prog.alias) : null),
        h('p', { class: 'degrees' }, prog.bars.map((b) => b.map(degreeDisplay).join(' ')).join(' | ')),
        h('p', {}, prog.desc),
        prog.tip ? h('p', { class: 'tip' }, '💡 ' + prog.tip) : null,
        prog.learn ? h('p', { class: 'tags' }, '学べる要素: ', prog.learn.map((t) => h('span', { class: 'tag' }, t))) : null,
      ),
      h('div', { class: 'keyrow' }, h('span', { class: 'lbl' }, `調（${keyNameJa(key)}）:`),
        chips(keys.map((k) => ({ value: k, label: noteDisplay(parseNote(k)) + (prog.mode === 'minor' ? 'm' : '') + (S.isDone(S.doneKey(prog.id, 'key', k)) ? ' ✓' : '') })), st.key, (v) => { st.key = v; render(); })),
      h('div', { class: 'keyrow' }, h('span', { class: 'lbl' }, '転調ドリル:'),
        chips(DRILLS, st.drill, (v) => { st.drill = v; render(); })),
    );
    // 練習記録
    const rec = h('div', { class: 'record' });
    function refreshRecord() {
      const pk = S.doneKey(prog.id, 'pattern', st.pattern);
      rec.innerHTML = '';
      rec.append(
        h('button', { class: 'btn' + (S.isDone(keyDone) ? ' done' : ''), onclick: () => { S.setDone(keyDone, !S.isDone(keyDone)); render(); } },
          S.isDone(keyDone) ? `✓ ${keyName(key)} で弾けた` : `${keyName(key)} で弾けたら ✓`),
        h('button', { class: 'btn' + (S.isDone(pk) ? ' done' : ''), onclick: () => { S.setDone(pk, !S.isDone(pk)); refreshRecord(); } },
          S.isDone(pk) ? `✓ パターン「${PATTERN_BY_ID[st.pattern].name}」で弾けた` : `パターン「${PATTERN_BY_ID[st.pattern].name}」で弾けたら ✓`),
        h('a', { class: 'btn', href: '#/practice' }, '練習ノートを見る →'));
    }
    const pv = h('div', {});
    main.append(pv);
    ProgressionView(pv, {
      getBars: () => bars(prog),
      state: { pattern: st.pattern, family: st.family, tempo: st.tempo },
      onState: (s) => { st.pattern = s.pattern; st.family = s.family; st.tempo = s.tempo; sync(); refreshRecord(); },
    });

    refreshRecord();
    main.insertBefore(h('section', { class: 'card' }, h('h2', {}, '練習記録'), rec), pv.nextSibling);

    // 代表曲
    const songSec = h('section', { class: 'card' }, h('h2', {}, 'この進行で弾ける代表曲'));
    if (!songs.length) songSec.append(h('p', { class: 'note' }, '登録された曲はまだありません。知っている曲・レッスンで扱った曲を追加してください。'));
    songSec.append(h('ul', { class: 'songs' }, songs.map((s, i) => h('li', {}, h('b', {}, s.t), `（${s.a}）`,
      s.tags?.length ? s.tags.map((t) => h('span', { class: 'tag' }, t)) : null,
      s.builtin ? null : h('button', { class: 'mini', onclick: () => { S.removeSong(prog.id, i - (prog.songs || []).length); render(); } }, '削除')))));
    const t = h('input', { type: 'text', placeholder: '曲名' }), a = h('input', { type: 'text', placeholder: 'アーティスト' }), tg = h('input', { type: 'text', placeholder: '学べる要素（カンマ区切り 例: 転回形, 転調）' });
    songSec.append(h('div', { class: 'form inline' }, t, a, tg, h('button', { class: 'btn', onclick: () => {
      if (!t.value.trim()) return;
      S.addSong(prog.id, { t: t.value.trim(), a: a.value.trim(), tags: tg.value.split(/[,、]/).map((x) => x.trim()).filter(Boolean) });
      render();
    } }, '追加')), h('p', { class: 'note' }, '※ 曲の一部（サビ等）でこの進行が使われる例も含みます。曲によってキーや細部のコードが異なる場合があります。'));
    main.append(songSec);

    // メモ
    const memo = h('textarea', { rows: 3, placeholder: 'この進行についてのメモ（レッスンで言われたこと、弾きにくい箇所など）' }, S.memo(prog.id));
    memo.addEventListener('change', () => S.setMemo(prog.id, memo.value));
    main.append(h('section', { class: 'card' }, h('h2', {}, 'メモ'), memo, h('p', { class: 'note' }, '入力欄から離れると自動保存されます。')));
    sync();
  }
  function sync() { setQuery({ id: st.id, key: st.key, pat: st.pattern, v: st.family, tempo: st.tempo, drill: st.drill === 'off' ? undefined : st.drill }); }
  render();
}
