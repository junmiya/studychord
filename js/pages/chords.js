// コード辞典：根音 × 種類 × ベース音（転回） × 右手の形 × 左手の形 を自動生成
import { h, chips, setQuery, getQuery, legend, audioBadge, groupBy } from '../ui.js';
import { CHORD_TYPES, CHORD_BY_ID, parseNote, chordSymbol, noteDisplay, noteJa, makeKey } from '../theory.js';
import {
  tones, dictionaryInversions, inversionName, bassNote, voiceProgression, VOICING_FAMILIES, rhVariations, lhVariations,
} from '../voicing.js';
import { fingerChord, reachWarning } from '../fingering.js';
import { renderScore } from '../score.js';
import { createKeyboard, rangeFor } from '../keyboard.js';
import { playChord, getCtx, playNote, preload } from '../audio.js';
import { PROGRESSIONS } from '../data.js';
import { progressionBars } from '../build.js';

export const ROOTS = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const IV_NAME = { '1': 'R', b3: '♭3', '3': '3', '4': '4', '2': '2', b5: '♭5', '5': '5', '#5': '♯5', '6': '6', bb7: '𝄫7', b7: '♭7', '7': '7', '9': '9', b9: '♭9', '#9': '♯9', '11': '11', '#11': '♯11', '13': '13', b13: '♭13' };
const BASS_LABEL = { root: 'ルート・ベース（基本形）', third: '3度ベース（第1転回）', fifth: '5度ベース（第2転回）', seventh: '7度ベース（第3転回）' };

const C_KEY = makeKey('C');
const whole = (notes, fingers) => ({ dur: 'w', beats: 4, notes, fingers, rest: notes.length === 0 });

export function chordsPage(root) {
  const q = getQuery();
  const st = {
    root: ROOTS.includes(q.root) ? q.root : 'C',
    type: CHORD_BY_ID[q.type] ? q.type : 'maj',
    inv: +(q.inv || 0),
    bass: q.bass || 'root',
  };
  const side = h('aside', { class: 'side' });
  const main = h('section', { class: 'main' });
  root.append(h('div', { class: 'layout' }, side, main));
  let mainKbd = null;

  function renderSide() {
    side.innerHTML = '';
    side.append(h('h3', {}, '根音'), chips(ROOTS.map((r) => ({ value: r, label: noteDisplay(parseNote(r)) })), st.root, (v) => { st.root = v; st.inv = 0; render(); }, 'roots'));
    for (const [g, items] of groupBy(CHORD_TYPES, 'group')) {
      side.append(h('h3', {}, g), chips(items.map((t) => ({ value: t.id, label: (noteDisplay(parseNote(st.root)) + t.sym).replace(/b(\d)/g, '♭$1').replace(/#(\d)/g, '♯$1'), title: t.name })), st.type, (v) => { st.type = v; st.inv = 0; st.bass = 'root'; render(); }, 'types'));
    }
    side.append(h('p', { class: 'note' }, 'このページの組み合わせはすべて規則から生成されます。URL をブックマークすれば同じコードをすぐ開けます。'));
  }

  function render() {
    renderSide();
    main.innerHTML = '';
    const t = CHORD_BY_ID[st.type];
    const base = { root: parseNote(st.root), type: st.type };
    const ts = tones(base);
    const bassChoices = ts.filter((x) => BASS_LABEL[x.role] && !(x.role === 'seventh' && x.iv === '6'));
    if (!bassChoices.some((x) => x.role === st.bass)) st.bass = 'root';
    const bassTone = bassChoices.find((x) => x.role === st.bass);
    const chord = st.bass === 'root' ? base : { ...base, bass: bassTone.n };
    const invs = dictionaryInversions(base);
    if (st.inv >= invs.length) st.inv = 0;
    setQuery({ root: st.root, type: st.type, inv: st.inv, bass: st.bass === 'root' ? undefined : st.bass });
    const bass = bassNote(chord);
    const isInvBass = st.bass !== 'root';
    const lhNotes = isInvBass ? [{ ...bass, bass: true }] : [bass, { ...bass, midi: bass.midi + 12 }];
    const sym = chordSymbol(chord);

    // ---- 見出し ----
    main.append(h('header', { class: 'chord-head' },
      h('div', { class: 'big-sym' }, sym),
      h('div', {},
        h('div', { class: 'cname' }, `${noteDisplay(base.root)} ${t.name}`, isInvBass ? `（${BASS_LABEL[st.bass]}）` : ''),
        h('div', { class: 'alts' }, '別表記: ', [t.sym || 'M', ...t.alt].filter((x, i, a) => a.indexOf(x) === i).map((a) => h('code', {}, noteDisplay(base.root) + a + (isInvBass ? '/' + noteDisplay(bass.n) : '')))),
        h('table', { class: 'formula' },
          h('tr', {}, h('th', {}, '度数'), ts.map((x) => h('td', { class: 'role-' + x.role }, IV_NAME[x.iv] || x.iv))),
          h('tr', {}, h('th', {}, '音名'), ts.map((x) => h('td', {}, noteDisplay(x.n)))),
          h('tr', {}, h('th', {}, 'ドレミ'), ts.map((x) => h('td', { class: 'ja' }, noteJa(x.n)))),
          h('tr', {}, h('th', {}, '半音'), ts.map((x) => h('td', { class: 'dim' }, x.semi))),
        ),
        ts.length > 4 ? h('p', { class: 'note' }, `※ ${ts.length}音の和音は片手で全部押さえにくいため、右手は「ルート→5度」の順に省略して4音にしています（左手がルートを担当）。`) : null,
        st.type === '5' ? h('p', { class: 'note' }, '※ パワーコードは3度を含まない（長調・短調どちらでもない）響き。右手でルートをオクターブ上に重ねる弾き方も一般的です。') : null,
      )));

    // ---- メイン：ベース音 × 右手の転回形 ----
    const invSec = h('section', { class: 'card' }, h('h2', {}, '押さえ方（ベース音 × 右手の転回形）'));
    invSec.append(
      h('div', { class: 'axis' }, h('span', { class: 'lbl' }, 'ベース音（左手）'),
        chips(bassChoices.map((x) => ({ value: x.role, label: BASS_LABEL[x.role] + (x.role === 'root' ? '' : ` = ${chordSymbol({ ...base, bass: x.n })}`) })), st.bass, (v) => { st.bass = v; render(); })),
      h('div', { class: 'axis' }, h('span', { class: 'lbl' }, '右手の転回形'),
        chips(invs.map((v, i) => ({ value: i, label: inversionName(v, base) + '（' + v.map((x) => noteDisplay(x.n)).join('') + '）' })), st.inv, (v) => { st.inv = +v; render(); })),
    );
    const kbdHost = h('div', { class: 'kbd-wrap' });
    const v = invs[st.inv];
    const rhF = fingerChord(v.map((x) => x.midi), 'R');
    const lhF = fingerChord(lhNotes.map((x) => x.midi), 'L');
    const warn = reachWarning(v.map((x) => x.midi));
    const fingerLine = h('p', { class: 'fingers-text' });
    const showOnKbd = (rh, rf, lh, lf, label) => {
      mainKbd.set(rh.map((x, i) => ({ ...x, finger: rf[i] })), lh.map((x, i) => ({ ...x, finger: lf[i] })));
      fingerLine.innerHTML = '';
      fingerLine.append(label ? h('b', { class: 'vlabel' }, label + '　') : '',
        '右手: ', h('b', { class: 'rhc' }, rh.map((x, i) => `${noteDisplay(x.n)}(${rf[i]})`).join(' – ') || '—'),
        '　左手: ', h('b', { class: 'lhc' }, lh.map((x, i) => `${noteDisplay(x.n)}(${lf[i]})`).join(' – ') || '—'));
    };
    invSec.append(
      h('div', { class: 'kbd-head' }, legend(), audioBadge()),
      kbdHost, fingerLine,
      warn ? h('p', { class: 'warn' }, '⚠ ' + warn) : '',
      h('div', { class: 'btns' },
        h('button', { class: 'btn primary', onclick: () => playChord([...v, ...lhNotes].map((x) => x.midi), { dur: 1.8, spread: 0.01 }) }, '▶ 両手で和音'),
        h('button', { class: 'btn', onclick: () => playChord(v.map((x) => x.midi), { dur: 1.8 }) }, '右手だけ'),
        h('button', { class: 'btn', onclick: () => arpeggio([...lhNotes, ...v].map((x) => x.midi)) }, '分散（アルペジオ）'),
        h('button', { class: 'btn', onclick: () => playSeq(invs.map((iv) => [...iv, ...lhNotes])) }, '全転回形を順に'),
      ),
    );
    main.append(invSec);
    mainKbd = createKeyboard(kbdHost, { from: 36, to: 83 });
    showOnKbd(v, rhF, lhNotes, lhF);
    const scoreA = h('div', { class: 'score' });
    invSec.append(scoreA);
    renderScore(scoreA, invs.map((iv) => ({
      key: C_KEY, meter: 4, label: inversionName(iv, base),
      chords: [{ symbol: sym, beat: 0 }],
      rh: [whole(iv, fingerChord(iv.map((x) => x.midi), 'R'))],
      lh: [whole(lhNotes, lhF)],
    })), { timeSig: false, perRow: Math.min(4, invs.length), eachFingers: true });

    // ---- 右手バリエーション（メロディ＝トップノートから選ぶ） ----
    const vars = rhVariations(base);
    const vSec = h('section', { class: 'card' }, h('h2', {}, `右手の押さえ方バリエーション（${vars.length}種）`),
      h('p', {}, 'メロディ（いちばん上の音）がどのコード構成音かで押さえ方を選びます。「密集」は和音全体、「オクターブ」はメロディを厚く、「6度・3度」は2音で軽く。ボタンを押すと上の鍵盤に表示されます。'));
    const groups = groupBy(vars, 'top');
    for (const [top, items] of groups) {
      vSec.append(h('div', { class: 'vrow' }, h('span', { class: 'vtop' }, top === '9' ? 'add9' : `トップ ${top}度`), h('div', { class: 'vbtns' },
        items.map((x) => {
          const f = fingerChord(x.v.map((y) => y.midi), 'R');
          return h('button', { class: 'vbtn', title: x.v.map((y, i) => `${noteDisplay(y.n)}(${f[i]})`).join(' '), onclick: () => {
            showOnKbd(x.v, f, lhNotes, lhF, x.label);
            playChord([...x.v, ...lhNotes].map((y) => y.midi), { dur: 1.6, spread: 0.01 });
            kbdHost.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          } }, x.label.split('・')[1], h('small', {}, x.v.map((y) => noteDisplay(y.n)).join(' ')));
        }))));
    }
    const scoreV = h('div', { class: 'score' });
    vSec.append(scoreV);
    main.append(vSec);
    renderScore(scoreV, vars.map((x) => ({
      key: C_KEY, meter: 4, label: x.label, chords: [{ symbol: sym, beat: 0 }],
      rh: [whole(x.v, fingerChord(x.v.map((y) => y.midi), 'R'))], lh: [whole(lhNotes, lhF)],
    })), { timeSig: false, perRow: 4, eachFingers: true });

    // ---- 左手バリエーション ----
    const lv = lhVariations(chord);
    const lSec = h('section', { class: 'card' }, h('h2', {}, '左手のバリエーション'),
      h('p', {}, '左手は「ベースを支える」役。音を増やすほど厚く、低すぎる密集和音は濁るので C3 付近より上で。ジャンル別のリズムは「伴奏パターン」へ。'),
      h('div', { class: 'btns' }, lv.map((x) => {
        const f = fingerChord(x.v.map((y) => y.midi), 'L');
        return h('button', { class: 'vbtn', onclick: () => {
          showOnKbd(v, rhF, x.v, f, '左手: ' + x.label);
          playChord([...x.v, ...v].map((y) => y.midi), { dur: 1.6, spread: 0.01 });
          kbdHost.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        } }, x.label, h('small', {}, x.v.map((y, i) => `${noteDisplay(y.n)}(${f[i]})`).join(' ')));
      })));
    const scoreL = h('div', { class: 'score' });
    lSec.append(scoreL);
    main.append(lSec);
    renderScore(scoreL, lv.map((x) => ({
      key: C_KEY, meter: 4, label: x.label, chords: [{ symbol: sym, beat: 0 }],
      rh: [whole([], [])], lh: [whole(x.v, fingerChord(x.v.map((y) => y.midi), 'L'))],
    })), { timeSig: false, perRow: 3, eachFingers: true });

    // ---- スタイル別ボイシング ----
    const fsec = h('section', { class: 'card' }, h('h2', {}, 'スタイル別ボイシング（両手）'),
      h('p', {}, '同じコードでもジャンルによって音の配置が変わります。各小節の上がスタイル名です。'));
    const scoreF = h('div', { class: 'score' });
    const fams = VOICING_FAMILIES.filter((f) => f.id !== 'basic');
    const vv = fams.map((f) => ({ f, v: voiceProgression([chord], f.id)[0] }));
    fsec.append(h('div', { class: 'btns' }, vv.map(({ f, v: x }) => h('button', { class: 'btn', onclick: () => {
      showOnKbd(x.rh, x.rhF, x.lh, x.lhF, f.name);
      playChord([...x.rh, ...x.lh].map((y) => y.midi), { dur: 1.8, spread: 0.01 });
    } }, '▶ ' + f.name))), scoreF);
    main.append(fsec);
    renderScore(scoreF, vv.map(({ f, v: x }) => ({
      key: C_KEY, meter: 4, label: f.name, chords: [{ symbol: sym, beat: 0 }],
      rh: [whole(x.rh, x.rhF)], lh: [whole(x.lh, x.lhF)],
    })), { timeSig: false, perRow: 3, eachFingers: true });

    // ---- 全調一覧 ----
    const all = h('section', { class: 'card' }, h('h2', {}, `${t.name}（${t.sym || 'M'}）を全ての根音で`));
    const tbl = h('table', { class: 'grid' }, h('tr', {}, h('th', {}, 'コード'), h('th', {}, '構成音'), h('th', {}, '右手 基本形の指'), h('th', {}, '')));
    for (const r of ROOTS) {
      const c = { root: parseNote(r), type: st.type };
      const inv0 = dictionaryInversions(c)[0];
      const f = fingerChord(inv0.map((x) => x.midi), 'R');
      tbl.append(h('tr', { class: r === st.root ? 'on' : '' },
        h('td', {}, h('a', { href: `#/chords?root=${encodeURIComponent(r)}&type=${encodeURIComponent(st.type)}` }, chordSymbol(c))),
        h('td', {}, tones(c).map((x) => noteDisplay(x.n)).join(' ')),
        h('td', {}, f.join('-')),
        h('td', {}, h('button', { class: 'mini', onclick: () => playChord([...inv0.map((x) => x.midi), bassNote(c).midi], { dur: 1.2 }) }, '▶'))));
    }
    all.append(tbl);
    main.append(all);

    const used = PROGRESSIONS.filter((p) => progressionBars(p, 'C').flat().some((x) => x.chord.type === st.type));
    if (used.length) {
      main.append(h('section', { class: 'card' }, h('h2', {}, 'このタイプのコードが登場する進行'),
        h('ul', { class: 'links' }, used.map((p) => h('li', {}, h('a', { href: `#/progressions?id=${p.id}` }, p.name), ` — ${p.alias || ''}`)))));
    }
  }
  render();
}

async function arpeggio(midis) {
  await preload(midis);
  const t = getCtx().currentTime + 0.05;
  midis.slice().sort((a, b) => a - b).forEach((m, i) => playNote(m, t + i * 0.16, Math.max(0.5, 1.6 - i * 0.08), 0.7));
}
async function playSeq(list) {
  await preload(list.flat().map((x) => x.midi));
  const t = getCtx().currentTime + 0.05;
  list.forEach((v, i) => v.forEach((x) => playNote(x.midi, t + i * 0.9, 0.85, 0.65)));
}
