// =============================================================
// store.js — 練習記録・代表曲・レッスンメモ（ブラウザの localStorage に保存）
//  サーバー不要。書き出し／読み込み(JSON)でバックアップ・端末間移行ができる。
// =============================================================
const KEY = 'chord-taizen:v1';
const empty = () => ({ done: {}, songs: {}, memos: {}, lessons: [], tags: {} });

export function load() {
  try { return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return empty(); }
}
function save(d) { localStorage.setItem(KEY, JSON.stringify(d)); listeners.forEach((f) => f(d)); }
const listeners = new Set();
export const onChange = (f) => { listeners.add(f); return () => listeners.delete(f); };

/** 練習済みチェック: kind = 'key'|'pattern'|'family'|'element' など */
export const doneKey = (prog, kind, val) => `${prog}|${kind}|${val}`;
export function isDone(k) { return !!load().done[k]; }
export function setDone(k, v) { const d = load(); if (v) d.done[k] = new Date().toISOString().slice(0, 10); else delete d.done[k]; save(d); }
export function countDone(prefix) { return Object.keys(load().done).filter((k) => k.startsWith(prefix)).length; }

/** 代表曲（ユーザー登録分） */
export function userSongs(prog) { return load().songs[prog] || []; }
export function addSong(prog, song) { const d = load(); (d.songs[prog] ||= []).push(song); save(d); }
export function removeSong(prog, i) { const d = load(); (d.songs[prog] || []).splice(i, 1); save(d); }

/** 進行ごとのメモ */
export function memo(prog) { return load().memos[prog] || ''; }
export function setMemo(prog, text) { const d = load(); d.memos[prog] = text; save(d); }

/** レッスン記録（月1レッスン等） */
export function lessons() { return load().lessons; }
export function addLesson(l) { const d = load(); d.lessons.unshift({ id: Date.now(), ...l }); save(d); }
export function updateLesson(id, patch) { const d = load(); const l = d.lessons.find((x) => x.id === id); if (l) Object.assign(l, patch); save(d); }
export function removeLesson(id) { const d = load(); d.lessons = d.lessons.filter((x) => x.id !== id); save(d); }

export function exportJSON() { return JSON.stringify(load(), null, 2); }
export function importJSON(text) { const d = JSON.parse(text); save({ ...empty(), ...d }); }
