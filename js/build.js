// 進行・転調レシピ → 絶対コードの小節列
import { degreeToChord, makeKey, keyFromPc, pcOf, degreeDisplay, keyName, mod } from './theory.js';

export function progressionBars(prog, tonic) {
  const key = makeKey(tonic, prog.mode);
  return prog.bars.map((bar) => bar.map((d) => ({
    chord: degreeToChord(key, d), key, degree: d, degreeShort: degreeDisplay(d),
  })));
}

export function modulationBars(m, tonic) {
  const start = makeKey(tonic, 'major');
  const keyFor = (c) => {
    const mode = c.m ? 'minor' : (c.k !== 0 && m.targetMode ? m.targetMode : 'major');
    if (c.k === 0 && mode === 'major') return start;
    return keyFromPc(pcOf(start.tonic) + c.k, mode);
  };
  let prevKeyName = null;
  return m.bars.map((bar) => {
    let label;
    const items = bar.map((c) => {
      const key = keyFor(c);
      // 和音は「その和音が属する調」の長音階ディグリーで計算（短調でも長音階基準の日本式）
      const calcKey = { tonic: key.tonic, mode: 'major' };
      const chord = degreeToChord(calcKey, c.d);
      const kn = keyName(key);
      if (kn !== prevKeyName) { label = (prevKeyName ? '→ ' : '') + 'Key: ' + kn; prevKeyName = kn; }
      let sub;
      if (c.pivot) {
        const pk = keyFromPc(pcOf(start.tonic) + c.pivot.k, m.targetMode && c.pivot.k !== 0 ? m.targetMode : 'major');
        sub = `= ${keyName(pk)} の ${degreeDisplay(c.pivot.d)}`;
      }
      return { chord, key, degree: c.d, degreeShort: degreeDisplay(c.d), sub, label: undefined };
    });
    // 小節ラベル（キー変更）は小節の先頭に。小節内で変わる場合も同じ小節に表示
    // 調号は小節先頭の調。小節途中の転調は臨時記号で表す
    items[0].label = label;
    return items;
  });
}
export { mod };
