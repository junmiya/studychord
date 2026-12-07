// =============================================================
// theory.js — 音名・音程・コード・調・ディグリーの計算エンジン
// すべてのページはこの「規則」から生成される（データを手で並べない）
// =============================================================

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
export const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const ACC_STR = { '-2': 'bb', '-1': 'b', '0': '', '1': '#', '2': '##' };
export const ACC_DISPLAY = { '-2': '𝄫', '-1': '♭', '0': '', '1': '♯', '2': '𝄪' };
const DO_RE_MI = { C: 'ド', D: 'レ', E: 'ミ', F: 'ファ', G: 'ソ', A: 'ラ', B: 'シ' };

export const mod = (n, m) => ((n % m) + m) % m;

/** 'Eb' -> {letter:'E', alter:-1} */
export function parseNote(name) {
  const m = /^([A-G])(bb|b|##|#)?$/.exec(name);
  if (!m) throw new Error('bad note ' + name);
  const a = m[2] || '';
  const alter = { '': 0, b: -1, bb: -2, '#': 1, '##': 2 }[a];
  return { letter: m[1], alter };
}
export const pcOf = (n) => mod(LETTER_PC[n.letter] + n.alter, 12);
export const noteName = (n) => n.letter + ACC_STR[n.alter];
export const noteDisplay = (n) => n.letter + ACC_DISPLAY[n.alter];
export const noteJa = (n) => {
  const a = { '-2': 'ダブルフラット', '-1': '♭', '0': '', '1': '♯', '2': 'ダブルシャープ' }[n.alter];
  return DO_RE_MI[n.letter] + a;
};

/** letter+alter を与えて pc を目標値に合わせる → 正しい綴り */
function spellFrom(rootLetterIdx, letterOffset, targetPc) {
  const letter = LETTERS[mod(rootLetterIdx + letterOffset, 7)];
  let alter = mod(targetPc - LETTER_PC[letter], 12);
  if (alter > 6) alter -= 12;
  return { letter, alter };
}

// ---------- 音程 ----------
// '1','b3','3','#5','b7','9','#11','b13' など。数字が文字の距離、記号が半音補正
const INTERVAL_SEMI = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11 };
export function parseInterval(s) {
  const m = /^(bb|b|#|##)?(\d+)$/.exec(s);
  const acc = { undefined: 0, '': 0, b: -1, bb: -2, '#': 1, '##': 2 }[m[1]];
  const num = parseInt(m[2], 10);
  const simple = ((num - 1) % 7) + 1;
  const oct = Math.floor((num - 1) / 7);
  let semi = INTERVAL_SEMI[simple] + acc + 12 * oct;
  // 7度の bb7 は dim7 (=6度と同音)
  return { num, simple, letterOffset: num - 1, semi };
}

/** 根音 + 音程 → 綴り付き音 */
export function transposeNote(root, interval) {
  const iv = typeof interval === 'string' ? parseInterval(interval) : interval;
  return spellFrom(LETTERS.indexOf(root.letter), iv.letterOffset, pcOf(root) + iv.semi);
}

// ---------- コードの種類 ----------
// intervals は音程の昇順。group はUIの分類。
export const CHORD_TYPES = [
  // トライアド
  { id: 'maj', group: 'トライアド', sym: '', alt: ['M'], name: 'メジャー', iv: ['1', '3', '5'] },
  { id: 'm', group: 'トライアド', sym: 'm', alt: ['-', 'min'], name: 'マイナー', iv: ['1', 'b3', '5'] },
  { id: 'dim', group: 'トライアド', sym: 'dim', alt: ['o', 'm(b5)'], name: 'ディミニッシュ', iv: ['1', 'b3', 'b5'] },
  { id: 'aug', group: 'トライアド', sym: 'aug', alt: ['+', '(#5)'], name: 'オーギュメント', iv: ['1', '3', '#5'] },
  // 四和音
  { id: 'maj7', group: '四和音', sym: 'maj7', alt: ['M7', '△7'], name: 'メジャーセブンス', iv: ['1', '3', '5', '7'] },
  { id: '7', group: '四和音', sym: '7', alt: ['dom7'], name: 'セブンス(属七)', iv: ['1', '3', '5', 'b7'] },
  { id: 'm7', group: '四和音', sym: 'm7', alt: ['-7', 'min7'], name: 'マイナーセブンス', iv: ['1', 'b3', '5', 'b7'] },
  { id: 'm7b5', group: '四和音', sym: 'm7(b5)', alt: ['ø', 'm7-5'], name: 'ハーフディミニッシュ', iv: ['1', 'b3', 'b5', 'b7'] },
  { id: 'dim7', group: '四和音', sym: 'dim7', alt: ['o7'], name: 'ディミニッシュセブンス', iv: ['1', 'b3', 'b5', 'bb7'] },
  { id: 'mM7', group: '四和音', sym: 'mM7', alt: ['m(maj7)', '-△7'], name: 'マイナーメジャーセブンス', iv: ['1', 'b3', '5', '7'] },
  { id: 'aug7', group: '四和音', sym: '7(#5)', alt: ['aug7', '+7'], name: 'オーギュメントセブンス', iv: ['1', '3', '#5', 'b7'] },
  // テンション・その他
  { id: 'sus4', group: 'テンション・その他', sym: 'sus4', alt: ['sus'], name: 'サスフォー', iv: ['1', '4', '5'] },
  { id: 'add9', group: 'テンション・その他', sym: 'add9', alt: ['add2'], name: 'アドナインス', iv: ['1', '3', '5', '9'] },
  { id: '6', group: 'テンション・その他', sym: '6', alt: [], name: 'シックス', iv: ['1', '3', '5', '6'] },
  { id: '69', group: 'テンション・その他', sym: '6/9', alt: ['69'], name: 'シックスナインス', iv: ['1', '3', '5', '6', '9'] },
  { id: '7sus4', group: 'テンション・その他', sym: '7sus4', alt: ['7sus'], name: 'セブンスサスフォー', iv: ['1', '4', '5', 'b7'] },
  { id: '5', group: 'テンション・その他', sym: '5', alt: ['(omit3)'], name: 'パワーコード', iv: ['1', '5'] },
  { id: 'sus2', group: 'テンション・その他', sym: 'sus2', alt: [], name: 'サスツー', iv: ['1', '2', '5'] },
  { id: 'm6', group: 'テンション・その他', sym: 'm6', alt: ['-6'], name: 'マイナーシックス', iv: ['1', 'b3', '5', '6'] },
  { id: 'madd9', group: 'テンション・その他', sym: 'm(add9)', alt: [], name: 'マイナーアドナインス', iv: ['1', 'b3', '5', '9'] },
  // 発展（ジャズ系テンション）
  { id: '9', group: '発展テンション', sym: '9', alt: [], name: 'ナインス', iv: ['1', '3', '5', 'b7', '9'] },
  { id: 'maj9', group: '発展テンション', sym: 'maj9', alt: ['M9', '△9'], name: 'メジャーナインス', iv: ['1', '3', '5', '7', '9'] },
  { id: 'm9', group: '発展テンション', sym: 'm9', alt: ['-9'], name: 'マイナーナインス', iv: ['1', 'b3', '5', 'b7', '9'] },
  { id: '7b9', group: '発展テンション', sym: '7(b9)', alt: [], name: 'セブンス・フラットナインス', iv: ['1', '3', '5', 'b7', 'b9'] },
  { id: '7#9', group: '発展テンション', sym: '7(#9)', alt: [], name: 'セブンス・シャープナインス', iv: ['1', '3', '5', 'b7', '#9'] },
  { id: 'm11', group: '発展テンション', sym: 'm11', alt: ['-11'], name: 'マイナーイレブンス', iv: ['1', 'b3', '5', 'b7', '9', '11'] },
  { id: '7#11', group: '発展テンション', sym: '7(#11)', alt: [], name: 'セブンス・シャープイレブンス', iv: ['1', '3', '5', 'b7', '9', '#11'] },
  { id: 'maj7#11', group: '発展テンション', sym: 'maj7(#11)', alt: ['△7(#11)'], name: 'リディアン・メジャーセブンス', iv: ['1', '3', '5', '7', '9', '#11'] },
  { id: '13', group: '発展テンション', sym: '13', alt: [], name: 'サーティーンス', iv: ['1', '3', '5', 'b7', '9', '13'] },
  { id: '7b13', group: '発展テンション', sym: '7(b13)', alt: [], name: 'セブンス・フラットサーティーンス', iv: ['1', '3', '5', 'b7', '9', 'b13'] },
];
export const CHORD_BY_ID = Object.fromEntries(CHORD_TYPES.map((c) => [c.id, c]));

/** 和音を構成する「骨格」：ピアノで弾くとき省略可能な音を判断するため */
export function chordRoles(typeId) {
  const t = CHORD_BY_ID[typeId];
  return t.iv.map((s) => {
    const iv = parseInterval(s);
    let role;
    if (iv.num === 1) role = 'root';
    else if (iv.simple === 3 || (iv.num === 4 && typeId.includes('sus')) || (iv.num === 2 && typeId === 'sus2')) role = 'third';
    else if (iv.num === 5) role = 'fifth';
    else if (iv.num === 7 || (iv.num === 6 && !typeId.includes('69'))) role = 'seventh';
    else role = 'tension';
    return { iv: s, role, semi: iv.semi };
  });
}

// ---------- コード ----------
/** {root:{letter,alter}, type:'m7', bass?:{letter,alter}} */
export function chordNotes(chord) {
  return CHORD_BY_ID[chord.type].iv.map((iv) => ({ ...transposeNote(chord.root, iv), iv }));
}
export function chordSymbol(chord, style = 'std') {
  const t = CHORD_BY_ID[chord.type];
  let s = noteDisplay(chord.root) + (style === 'std' ? t.sym : style);
  s = s.replace(/b(\d)/g, '♭$1').replace(/#(\d)/g, '♯$1');
  if (chord.bass) s += '/' + noteDisplay(chord.bass);
  return s;
}

/** 'Cmaj7', 'F#m7(b5)', 'Bb7/D' などのテキストをパース（ルートは綴りのまま） */
export function parseChordSymbol(text) {
  const m = /^([A-G](?:b|#)?)(.*?)(?:\/([A-G](?:b|#)?))?$/.exec(text.trim());
  if (!m) return null;
  const suffix = m[2];
  const t = CHORD_TYPES.find((c) => c.sym === suffix || c.alt.includes(suffix) || (suffix === '' && c.id === 'maj'));
  if (!t) return null;
  return { root: parseNote(m[1]), type: t.id, bass: m[3] ? parseNote(m[3]) : undefined };
}

// ---------- 調 ----------
export const MAJOR_KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
export const MINOR_KEYS = ['A', 'Bb', 'B', 'C', 'C#', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'G', 'G#'];
// pc → 実用的な長調名（転調先の綴り決定用）
const MAJOR_BY_PC = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const MINOR_BY_PC = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

export function makeKey(tonicName, mode = 'major') {
  return { tonic: parseNote(tonicName), mode };
}
export function keyFromPc(pc, mode = 'major', prefer) {
  const name = prefer || (mode === 'major' ? MAJOR_BY_PC : MINOR_BY_PC)[mod(pc, 12)];
  return makeKey(name, mode);
}
export function keyName(key) {
  return noteDisplay(key.tonic) + (key.mode === 'minor' ? 'm' : '');
}
export function keyNameJa(key) {
  const ja = { C: 'ハ', D: 'ニ', E: 'ホ', F: 'ヘ', G: 'ト', A: 'イ', B: 'ロ' }[key.tonic.letter];
  const acc = { '-1': '変', '1': '嬰', '0': '' }[key.tonic.alter] || '';
  return acc + ja + (key.mode === 'minor' ? '短調' : '長調');
}
/** VexFlow の調号指定文字列（短調は相対長調に変換） */
export function vexKeySpec(key) {
  if (key.mode === 'minor') return noteName(key.tonic) + 'm';
  return noteName(key.tonic);
}
/** 調号の数（#は正、♭は負） */
export function keySignatureCount(key) {
  let k = key;
  if (key.mode === 'minor') k = { tonic: transposeNote(key.tonic, 'b3'), mode: 'major' };
  const order = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];
  return order.indexOf(noteName(k.tonic)) - 7;
}

// ---------- ディグリー ----------
// 例: 'IVmaj7', 'VIm7', 'bVII', 'V7/V', 'I/III', '#IVm7b5', 'IIm7(b5)'
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const DEG_SUFFIX = {
  '': 'maj', m: 'm', '7': '7', maj7: 'maj7', M7: 'maj7', '△7': 'maj7', m7: 'm7', mM7: 'mM7',
  m7b5: 'm7b5', 'm7(b5)': 'm7b5', dim: 'dim', dim7: 'dim7', aug: 'aug', sus4: 'sus4', sus2: 'sus2',
  '7sus4': '7sus4', '6': '6', m6: 'm6', add9: 'add9', madd9: 'madd9', '69': '69', '9': '9', maj9: 'maj9',
  m9: 'm9', '7b9': '7b9', '5': '5', '7#9': '7#9', m11: 'm11', '13': '13', '7b13': '7b13', '7#11': '7#11', aug7: 'aug7',
};

function parseRomanHead(s) {
  const m = /^(b|#)?(VII|VI|V|IV|III|II|I)(.*)$/.exec(s);
  if (!m) throw new Error('bad degree ' + s);
  return { acc: m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0, deg: ROMAN.indexOf(m[2]), rest: m[3] };
}
/** 調の主音から度数で音を綴る（ディグリーは長音階基準。短調でも bIII, bVI を使う日本式） */
export function degreeNote(key, deg, acc) {
  const tonicIdx = LETTERS.indexOf(key.tonic.letter);
  return spellFrom(tonicIdx, deg, pcOf(key.tonic) + MAJOR_SCALE[deg] + acc);
}

/** ディグリー文字列 → 絶対コード */
export function degreeToChord(key, str) {
  let main = str, bassPart = null, secondary = null;
  // V7/V のような副次ドミナント  vs  I/III のような分数(ベース指定)。
  // 規則: スラッシュの左が "7系ドミナント" かつ右がローマ数字のみ → 副次ドミナント。それ以外はベース指定。
  if (str.includes('/')) {
    const [l, r] = str.split('/');
    const lh = parseRomanHead(l);
    if (/^(7|7b9|7#9|9|13|7sus4)$/.test(lh.rest) && lh.deg === 4 && lh.acc === 0 && /^(b|#)?(VII|VI|V|IV|III|II|I)$/.test(r)) {
      secondary = r; main = l;
    } else { main = l; bassPart = r; }
  }
  let k = key;
  if (secondary) {
    const t = parseRomanHead(secondary);
    k = { tonic: degreeNote(key, t.deg, t.acc), mode: 'major' };
  }
  const h = parseRomanHead(main);
  const type = DEG_SUFFIX[h.rest];
  if (type === undefined) throw new Error('unknown suffix ' + h.rest + ' in ' + str);
  const chord = { root: degreeNote(k, h.deg, h.acc), type, degree: str };
  if (bassPart) {
    const b = parseRomanHead(bassPart);
    chord.bass = degreeNote(key, b.deg, b.acc);
  }
  return chord;
}
export function degreeDisplay(str) {
  return str.replace(/maj7/g, '△7').replace(/m7b5/g, 'm7(♭5)').replace(/b(?=[IV])/g, '♭').replace(/#(?=[IV])/g, '♯')
    .replace(/7b9/, '7(♭9)').replace(/7#9/, '7(♯9)');
}

// ---------- MIDI ----------
/** 綴り + オクターブ → MIDI 番号 */
export function toMidi(n, octave) {
  return 12 * (octave + 1) + LETTER_PC[n.letter] + n.alter;
}
/** MIDI 番号と綴り(letter/alter) から科学的オクターブを求める */
export function octaveOf(n, midi) {
  return Math.round((midi - n.alter - LETTER_PC[n.letter]) / 12) - 1;
}
/** 綴りを保ったまま「この MIDI 以上で最も低い」その音 */
export function midiAtOrAbove(n, minMidi) {
  let m = mod(pcOf(n) - minMidi, 12) + minMidi;
  return m;
}
export function vexKey(n, midi) {
  return n.letter.toLowerCase() + ACC_STR[n.alter] + '/' + octaveOf(n, midi);
}
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
export function midiToFlatName(m) {
  return FLAT_NAMES[mod(m, 12)] + (Math.floor(m / 12) - 1);
}
export const isBlack = (m) => [1, 3, 6, 8, 10].includes(mod(m, 12));
