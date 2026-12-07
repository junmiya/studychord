// =============================================================
// score.js — 大譜表（ト音記号＋ヘ音記号）の描画。VexFlow 4 を使用
//  ・調号と臨時記号は自動（小節内の持続も考慮）
//  ・右手の指番号は上、左手の指番号は下に縦に並べて表示
//  ・コードネームとディグリーを譜表の上に表示
// =============================================================
import { vexKey, vexKeySpec } from './theory.js';

const VF = () => window.Vex.Flow;
const ROW_H_GRAND = 380, ROW_H_SINGLE = 240;
const TREBLE_Y = 96;
const BASS_Y = TREBLE_Y + 128;

function makeNote(evt, clef) {
  const F = VF();
  if (evt.rest) {
    const n = new F.StaveNote({ clef, keys: [clef === 'treble' ? 'b/4' : 'd/3'], duration: evt.dur.replace(/d?$/, (m) => m) + 'r' });
    if (evt.dur.endsWith('d')) F.Dot.buildAndAttach([n], { all: true });
    return n;
  }
  const sorted = evt.notes.map((x, i) => ({ x, f: evt.fingers[i] })).sort((a, b) => a.x.midi - b.x.midi);
  const keys = sorted.map(({ x }) => vexKey(x.n, x.midi));
  const n = new F.StaveNote({ clef, keys, duration: evt.dur, auto_stem: true });
  if (evt.dur.endsWith('d')) F.Dot.buildAndAttach([n], { all: true });
  n.__fingers = sorted.map((s) => s.f);
  return n;
}

/**
 * measures: [{ key, prevKey?, meter, chords:[{symbol, degree, sub?, beat}], rh:[ev], lh:[ev], label? }]
 * opts: { width, perRow, showFingers, showDegrees, timeSig, trebleOnly（リードシート用：ト音記号の段だけ） }
 */
export function renderScore(host, measures, opts = {}) {
  const F = VF();
  host.innerHTML = '';
  const cs = getComputedStyle(host);
  const inner = host.clientWidth - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0);
  const width = Math.max(320, opts.width || inner || 900);
  const perRow = opts.perRow || (width >= 1000 ? 4 : width >= 640 ? 2 : 1);
  const rows = Math.ceil(measures.length / perRow);
  const single = !!opts.trebleOnly;
  const ROW_H = single ? ROW_H_SINGLE : ROW_H_GRAND;
  const renderer = new F.Renderer(host, F.Renderer.Backends.SVG);
  renderer.resize(width, rows * ROW_H);
  const ctx = renderer.getContext();
  const svg = host.querySelector('svg');
  const out = { svg, measures: [] };
  const left = 12, right = 8;
  const last = { t: [], b: [] }; // 直近2つの押さえ方（同じ形や交互の連打は指番号を省略）

  for (let r = 0; r < rows; r++) {
    const rowMeasures = measures.slice(r * perRow, r * perRow + perRow);
    const y0 = r * ROW_H;
    // この段のコードネーム等の文字と、指番号・音符の最上端（重なり回避に使う）
    const rowText = [], rowHl = [];
    const track = { top: Infinity };
    // 1段目先頭は音部記号＋調号＋拍子でやや広く
    const extra = 70;
    const avail = width - left - right - extra;
    const mw = avail / perRow;
    let x = left;
    rowMeasures.forEach((m, j) => {
      const idx = r * perRow + j;
      const isRowStart = j === 0;
      const w = mw + (isRowStart ? extra : 0);
      const tre = new F.Stave(x, y0 + TREBLE_Y, w);
      const bas = single ? null : new F.Stave(x, y0 + BASS_Y, w);
      const both = (fn) => { fn(tre); if (bas) fn(bas); };
      const keySpec = vexKeySpec(m.key);
      const keyChanged = m.prevKey && vexKeySpec(m.prevKey) !== keySpec;
      if (isRowStart) {
        tre.addClef('treble'); if (bas) bas.addClef('bass');
      }
      if (isRowStart || keyChanged) {
        const cancel = keyChanged ? vexKeySpec(m.prevKey) : undefined;
        both((st) => st.addKeySignature(keySpec, cancel));
      }
      if (idx === 0 && opts.timeSig !== false) {
        both((st) => st.addTimeSignature(m.meter + '/4'));
      }
      if (idx === measures.length - 1 && opts.endBar !== false) {
        both((st) => st.setEndBarType(F.Barline.type.END));
      }
      both((st) => st.setContext(ctx).draw());
      if (bas && isRowStart) {
        new F.StaveConnector(tre, bas).setType(F.StaveConnector.type.BRACE).setContext(ctx).draw();
        new F.StaveConnector(tre, bas).setType(F.StaveConnector.type.SINGLE_LEFT).setContext(ctx).draw();
      }
      if (bas) new F.StaveConnector(tre, bas).setType(idx === measures.length - 1 && opts.endBar !== false ? F.StaveConnector.type.BOLD_DOUBLE_RIGHT : F.StaveConnector.type.SINGLE_RIGHT).setContext(ctx).draw();

      const tNotes = m.rh.map((e) => makeNote(e, 'treble'));
      const bNotes = bas ? m.lh.map((e) => makeNote(e, 'bass')) : [];
      const tv = new F.Voice({ num_beats: m.meter, beat_value: 4 }).setMode(F.Voice.Mode.SOFT).addTickables(tNotes);
      const bv = bas ? new F.Voice({ num_beats: m.meter, beat_value: 4 }).setMode(F.Voice.Mode.SOFT).addTickables(bNotes) : null;
      F.Accidental.applyAccidentals([tv], keySpec);
      if (bv) F.Accidental.applyAccidentals([bv], keySpec);
      const groups = m.meter === 3 ? [new F.Fraction(1, 4)] : [new F.Fraction(2, 8)];
      const tBeams = F.Beam.generateBeams(tNotes.filter((n) => !n.isRest()), { groups });
      const bBeams = F.Beam.generateBeams(bNotes.filter((n) => !n.isRest()), { groups });
      const startX = bas ? Math.max(tre.getNoteStartX(), bas.getNoteStartX()) : tre.getNoteStartX();
      both((st) => st.setNoteStartX(startX));
      if (bv) new F.Formatter().joinVoices([tv]).joinVoices([bv]).format([tv, bv], tre.getNoteEndX() - startX - 14);
      else new F.Formatter().joinVoices([tv]).format([tv], tre.getNoteEndX() - startX - 14);
      tv.draw(ctx, tre); if (bv) bv.draw(ctx, bas);
      tBeams.forEach((b) => b.setContext(ctx).draw());
      bBeams.forEach((b) => b.setContext(ctx).draw());

      // 小節ハイライト用の矩形（最背面へ）
      const hl = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      hl.setAttribute('x', x); hl.setAttribute('y', y0 + 4);
      hl.setAttribute('width', w); hl.setAttribute('height', ROW_H - 16);
      hl.setAttribute('class', 'mhl'); hl.setAttribute('rx', 8);
      svg.insertBefore(hl, svg.firstChild);

      const noteEls = [];
      const collect = (notes, evs) => {
        let beat = 0;
        notes.forEach((n, i) => {
          const elx = n.getSVGElement ? n.getSVGElement() : null;
          noteEls.push({ beat, el: elx });
          beat += evs[i].beats;
        });
      };
      collect(tNotes, m.rh); collect(bNotes, m.lh);

      // 指番号
      // 指番号（楽譜の慣例どおり、同じ押さえ方が続く間は省略。各段の頭では書き直す）
      if (opts.showFingers !== false) {
        const topLine = tre.getYForLine(0), botLine = bas ? bas.getYForLine(4) : 0;
        if (isRowStart || opts.eachFingers) { last.t = []; last.b = []; } // 辞典のように小節ごとに別の例なら毎回書く
        tNotes.forEach((n) => drawFingers(ctx, n, 'up', topLine, last.t, track));
        bNotes.forEach((n) => drawFingers(ctx, n, 'down', botLine, last.b));
      }
      tNotes.forEach((n) => { if (!n.isRest()) track.top = Math.min(track.top, n.getBoundingBox().getY()); });
      // コードネーム（拍位置の音符の x に合わせる）
      const noteXAtBeat = (beat) => {
        let b = 0;
        for (let i = 0; i < tNotes.length; i++) {
          if (Math.abs(b - beat) < 1e-6 || b > beat) return tNotes[i].getAbsoluteX();
          b += m.rh[i].beats;
        }
        return tNotes[0] ? tNotes[0].getAbsoluteX() : startX;
      };
      m.chords.forEach((c) => {
        const cx = noteXAtBeat(c.beat);
        rowText.push(text(svg, cx - 4, y0 + 42, c.symbol, 'csym'));
        if (opts.showDegrees !== false && c.degree) rowText.push(text(svg, cx - 4, y0 + 60, c.degree, 'cdeg'));
        if (c.sub) rowText.push(text(svg, cx - 4, y0 + 76, c.sub, 'csub'));
      });
      if (m.label) {
        const lx = x + (isRowStart ? extra - 10 : 8);
        rowText.push(fitText(text(svg, lx, y0 + 20, m.label, 'mlabel'), x + w - 6 - lx));
      }
      rowHl.push(hl);
      out.measures.push({ hl, noteEls });
      x += w;
    });
    // 指番号や高い音と重なる場合は、この段の文字をまとめて上へずらす
    if (rowText.length && track.top < Infinity) {
      const lowest = Math.max(...rowText.map((t) => +t.getAttribute('y')));
      const shift = Math.min(0, track.top - 8 - (lowest + 3));
      if (shift < 0) {
        rowText.forEach((t) => t.setAttribute('y', +t.getAttribute('y') + shift));
        rowHl.forEach((hl) => { hl.setAttribute('y', +hl.getAttribute('y') + shift); hl.setAttribute('height', +hl.getAttribute('height') - shift); });
      }
    }
  }
  // 余白をトリミング
  try {
    // ハイライト用の矩形は除いて実際の譜面の高さを測る（下の余白をなくす）
    const hls = out.measures.map((m) => m.hl);
    hls.forEach((r) => r.setAttribute('display', 'none'));
    const bb = svg.getBBox();
    hls.forEach((r) => r.removeAttribute('display'));
    const top = Math.min(0, Math.floor(bb.y - 6));
    const h = Math.ceil(bb.y + bb.height + 10);
    hls.forEach((r) => {
      const y = +r.getAttribute('y');
      if (y + +r.getAttribute('height') > h - 2) r.setAttribute('height', Math.max(0, h - 2 - y));
    });
    svg.setAttribute('viewBox', `0 ${top} ${width} ${h - top}`);
    svg.setAttribute('width', '100%');
    svg.removeAttribute('height');
    svg.style.width = '100%'; // VexFlow が付ける固定幅を解除（はみ出し防止）
    svg.style.height = 'auto';
  } catch (e) { /* not in DOM */ }
  return out;
}

function text(svg, x, y, s, cls) {
  const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  t.setAttribute('x', x); t.setAttribute('y', y); t.setAttribute('class', cls);
  t.textContent = s;
  svg.appendChild(t);
  return t;
}

/** 小節ラベルを幅に収める：「・」で2行に分け、それでも長ければ縮小、最後は省略記号 */
function fitText(t, maxW) {
  const len = () => { try { return t.getComputedTextLength(); } catch (e) { return 0; } };
  if (!(maxW > 0) || len() <= maxW) return t;
  const full = t.textContent;
  const parts = full.split('・');
  if (parts.length > 1) {
    const x = t.getAttribute('x');
    t.textContent = '';
    const a = parts[0], b = parts.slice(1).join('・');
    const s1 = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
    s1.setAttribute('x', x); s1.setAttribute('dy', '-12'); s1.textContent = a;
    const s2 = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
    s2.setAttribute('x', x); s2.setAttribute('dy', '12'); s2.textContent = b;
    t.append(s1, s2);
    const tsLen = () => Math.max(s1.getComputedTextLength(), s2.getComputedTextLength());
    let fs = 11;
    while (tsLen() > maxW && fs > 8) { fs -= 1; t.style.fontSize = fs + 'px'; }
    [s1, s2].forEach((sp) => { while (sp.getComputedTextLength() > maxW && sp.textContent.length > 1) sp.textContent = sp.textContent.slice(0, -2) + '…'; });
    return t;
  }
  let fs = 11;
  while (len() > maxW && fs > 8) { fs -= 1; t.style.fontSize = fs + 'px'; }
  while (len() > maxW && t.textContent.length > 1) t.textContent = t.textContent.slice(0, -2) + '…';
  return t;
}

function drawFingers(ctx, note, dir, staffEdgeY, hist, track) {
  const fs = note.__fingers;
  if (!fs || !fs.length || note.isRest()) return;
  const sig = note.getKeys().join(',') + '|' + fs.join(',');
  const seen = hist.includes(sig); // 同じ押さえ方の連打・2つの形の交互（トレモロ等）は省略
  hist.push(sig); if (hist.length > 2) hist.shift();
  if (seen) return;
  const svg = ctx.svg;
  const bb = note.getBoundingBox();
  const x = note.getAbsoluteX() + (note.getGlyphWidth ? note.getGlyphWidth() / 2 : 5);
  // 連桁のない音符は符頭のすぐ外側に書く（符尾は符頭の端にあるので重ならない）。
  // 連桁のある音符は連桁を避けて符尾の先の外側に書く。
  const ys = note.getYs();
  const beamed = !!note.beam;
  // 符尾側（上向きは右、下向きは左）から少し離す
  const stemUp = note.getStemDirection && note.getStemDirection() === 1;
  const hasStem = !/^w/.test(note.getDuration());
  const x0 = x + (beamed || !hasStem ? 0 : (dir === 'up' && stemUp ? -2 : dir === 'down' && !stemUp ? 2 : 0));
  if (dir === 'up') {
    const edge = beamed ? bb.getY() : Math.min(...ys) - 6;
    let y = Math.min(edge, staffEdgeY) - 6;
    fs.forEach((f) => { text(svg, x0, y, String(f), 'finger rh'); y -= 12; }); // 低音→高音の順に上へ
    if (track) track.top = Math.min(track.top, y + 12 - 10);
  } else {
    const edge = beamed ? bb.getY() + bb.getH() : Math.max(...ys) + 6;
    let y = Math.max(edge, staffEdgeY) + 14;
    fs.slice().reverse().forEach((f) => { text(svg, x0, y, String(f), 'finger lh'); y += 12; }); // 高音→低音の順に下へ
  }
}
