// 練習ノート：標準コース（必須4進行×代表曲×学習要素）・全キー進捗・レッスン記録
import { h } from '../ui.js';
import { PROGRESSIONS } from '../data.js';
import { PATTERNS } from '../patterns.js';
import { MAJOR_KEYS, MINOR_KEYS, parseNote, noteDisplay } from '../theory.js';
import * as S from '../store.js';
import { DRILL_SONGS, DRILL_LEVELS, DRILL_STEPS, SONG_BY_ID } from '../melodies.js';

export function practicePage(root) {
  const wrap = h('div', { class: 'single' });
  root.append(wrap);
  const off = S.onChange(() => { if (wrap.isConnected) draw(); else off(); });
  function draw() {
    wrap.innerHTML = '';
    wrap.append(h('header', { class: 'page-head' }, h('h1', {}, '練習ノート'),
      h('p', {}, '記録はこのブラウザ内（localStorage）に保存されます。端末を変えるときは下の「書き出し／読み込み」で移せます。')));
    wrap.append(courseCard(), progressCard(), drillCard(), lessonCard(), backupCard());
  }
  draw();
}

/** 標準コース：必須4進行 × 代表曲 × 学習要素（重複を可視化） */
function courseCard() {
  const core = PROGRESSIONS.filter((p) => p.core);
  const elements = [...new Set(core.flatMap((p) => p.learn || []).concat(core.flatMap((p) => S.userSongs(p.id).flatMap((s) => s.tags || []))))];
  const rows = [];
  core.forEach((p) => {
    const songs = [...(p.songs || []).map((s) => ({ ...s, builtin: true })), ...S.userSongs(p.id)];
    if (!songs.length) rows.push({ p, song: null, tags: p.learn || [] });
    songs.forEach((s) => rows.push({ p, song: s, tags: [...new Set([...(p.learn || []), ...(s.tags || [])])] }));
  });
  const colCount = (e) => rows.filter((r) => r.tags.includes(e)).length;
  const tbl = h('table', { class: 'grid matrix' },
    h('tr', {}, h('th', {}, '進行'), h('th', {}, '代表曲'), elements.map((e) => h('th', { class: 'rot' }, e)), h('th', {}, '調の進捗')),
    rows.map((r) => h('tr', {},
      h('td', {}, h('a', { href: `#/progressions?id=${r.p.id}` }, r.p.name)),
      h('td', {}, r.song ? `${r.song.t}（${r.song.a}）` : h('span', { class: 'note' }, '未登録 → 進行ページで追加')),
      elements.map((e) => h('td', { class: 'dot' }, r.tags.includes(e) ? '●' : '')),
      h('td', {}, `${S.countDone(r.p.id + '|key|')} / 12`))),
    h('tr', { class: 'sum' }, h('td', { colspan: 2 }, '要素ごとの重複数（多い＝何度も練習できる）'), elements.map((e) => h('td', { class: 'dot' }, colCount(e))), h('td', {})));
  return h('section', { class: 'card' }, h('h2', {}, '標準コース：必須4進行 × 代表曲'),
    h('p', {}, '少ない曲数で、転回形・ボイシング・左手パターン・転調を重ねて練習できるように並べています。曲を追加すると（進行ページの「代表曲」欄）その曲で学べる要素も表に加わります。'),
    h('div', { class: 'scroll-x' }, tbl));
}

/** 全キー進捗（進行 × 調）とパターン進捗 */
function progressCard() {
  const sec = h('section', { class: 'card' }, h('h2', {}, '全キー・全パターンの進捗'),
    h('p', {}, 'マスをクリックで「練習済み」を切り替え。進行ページの ✓ ボタンからも記録できます。'));
  const tbl = h('table', { class: 'grid prog-grid' });
  const maxKeys = 13;
  tbl.append(h('tr', {}, h('th', {}, '進行'), h('th', { colspan: maxKeys }, '調'), h('th', {}, 'パターン')));
  PROGRESSIONS.forEach((p) => {
    const keys = p.mode === 'minor' ? MINOR_KEYS : MAJOR_KEYS;
    tbl.append(h('tr', { class: p.core ? 'core' : '' },
      h('td', {}, h('a', { href: `#/progressions?id=${p.id}` }, p.name)),
      keys.map((k) => {
        const dk = S.doneKey(p.id, 'key', k);
        const on = S.isDone(dk);
        return h('td', { class: 'cell' + (on ? ' on' : ''), title: on ? `${S.load().done[dk]} に練習` : '未練習', onclick: () => S.setDone(dk, !on) },
          noteDisplay(parseNote(k)) + (p.mode === 'minor' ? 'm' : ''));
      }),
      keys.length < maxKeys ? h('td', { colspan: maxKeys - keys.length }) : null,
      h('td', {}, `${S.countDone(p.id + '|pattern|')} / ${PATTERNS.length}`)));
  });
  sec.append(h('div', { class: 'scroll-x' }, tbl));
  return sec;
}

/** レッスン記録（月1レッスンのメモ・課題） */
/** 即伴奏ドリルの進捗（曲 × レベル：弾けた調の数） */
function drillCard() {
  const tbl = h('table', { class: 'grid prog-grid' },
    h('tr', {}, h('th', {}, '曲'), DRILL_LEVELS.map((l) => h('th', { class: 'nowrap', title: l.name }, `Lv${l.id}`))),
    DRILL_SONGS.map((s) => h('tr', {},
      h('td', {}, h('a', { href: `#/drill?id=${s.id}` }, s.title)),
      DRILL_LEVELS.map((l) => {
        const n = S.countDone(`drill:${s.id}|L${l.id}|`);
        return h('td', { class: 'cell' + (n ? ' on' : ''), onclick: () => { location.hash = `#/drill?id=${s.id}&lv=${l.id}`; } }, `${n}/12`);
      }))));
  const cleared = (st) => st.keys.every((k) => S.isDone(S.doneKey('drill:' + st.song, 'L' + st.lv, k)));
  const nDone = DRILL_STEPS.filter(cleared).length;
  const next = DRILL_STEPS.find((st) => !cleared(st));
  return h('section', { class: 'card' }, h('h2', {}, '即伴奏ドリルの進捗'),
    h('p', {}, h('b', {}, `STEP クリア: ${nDone} / ${DRILL_STEPS.length}`), '　',
      next ? h('a', { href: `#/drill?step=${next.n}` }, `次は STEP ${next.n}「${SONG_BY_ID[next.song].title}」Lv${next.lv} →`) : '全STEPクリア！'),
    h('p', {}, '数字は「弾けた」と記録した調の数。マスをクリックするとそのレベルのドリルを開きます。'),
    h('div', { class: 'scroll-x' }, tbl));
}

function lessonCard() {
  const sec = h('section', { class: 'card' }, h('h2', {}, 'レッスン記録'));
  const date = h('input', { type: 'date', value: new Date().toISOString().slice(0, 10) });
  const teacher = h('input', { type: 'text', placeholder: '先生' });
  const prog = h('select', {}, h('option', { value: '' }, '（関連する進行）'), PROGRESSIONS.map((p) => h('option', { value: p.id }, p.name)));
  const content = h('textarea', { rows: 3, placeholder: 'レッスンで扱った内容' });
  const task = h('textarea', { rows: 2, placeholder: '次回までの課題' });
  sec.append(h('div', { class: 'form' },
    h('label', {}, '日付', date), h('label', {}, '先生', teacher), h('label', {}, '進行', prog),
    h('label', { class: 'wide' }, '内容', content), h('label', { class: 'wide' }, '課題', task),
    h('button', { class: 'btn primary', onclick: () => {
      if (!content.value.trim() && !task.value.trim()) return;
      S.addLesson({ date: date.value, teacher: teacher.value, prog: prog.value, content: content.value, task: task.value, done: false });
    } }, '追加')));
  const list = S.lessons();
  if (!list.length) sec.append(h('p', { class: 'note' }, 'まだ記録はありません。'));
  list.forEach((l) => {
    const p = PROGRESSIONS.find((x) => x.id === l.prog);
    sec.append(h('div', { class: 'lesson' + (l.done ? ' done' : '') },
      h('div', { class: 'lhead' }, h('b', {}, l.date), l.teacher ? ` ${l.teacher}` : '', p ? h('a', { href: `#/progressions?id=${p.id}` }, ` ${p.name}`) : '',
        h('span', { class: 'sp' }),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: l.done, onchange: (e) => S.updateLesson(l.id, { done: e.target.checked }) }), ' 課題完了'),
        h('button', { class: 'mini', onclick: () => { if (confirm('この記録を削除しますか？')) S.removeLesson(l.id); } }, '削除')),
      l.content ? h('p', {}, l.content) : null,
      l.task ? h('p', { class: 'task' }, '課題: ' + l.task) : null));
  });
  return sec;
}

function backupCard() {
  const file = h('input', { type: 'file', accept: 'application/json', onchange: async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try { S.importJSON(await f.text()); alert('読み込みました'); } catch { alert('読み込めませんでした（JSON形式を確認してください）'); }
  } });
  return h('section', { class: 'card' }, h('h2', {}, '書き出し／読み込み'),
    h('div', { class: 'btns' },
      h('button', { class: 'btn', onclick: () => {
        const a = h('a', { href: URL.createObjectURL(new Blob([S.exportJSON()], { type: 'application/json' })), download: `chord-practice-${new Date().toISOString().slice(0, 10)}.json` });
        a.click();
      } }, '記録を書き出す (JSON)'),
      h('label', { class: 'btn' }, '読み込む', file)));
}
