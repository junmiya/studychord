// =============================================================
// fingering.js — 和音の指番号を「手の開き」から自動計算
//  教則本で共通する原則を数値化：
//   ・右手 基本形 1-3-5 / 第1転回 1-2-5 / 第2転回 1-3-5
//   ・左手 基本形 5-3-1 / 第1転回 5-3-1 / 第2転回 5-2-1
//   ・小指に隣接する音程が3度なら3の指、4度なら2の指
//   ・7th 和音は右 1-2-3-5、左 5-3-2-1 が基本
//  これらは下の「指ペアの快適な開き」表から全て導出される。
// =============================================================

// [最小, 最大] 半音。この範囲内ならコスト0（標準的な大人の手）
const SPAN = {
  '1-2': [1, 5], '1-3': [3, 7], '1-4': [5, 9], '1-5': [7, 12],
  '2-3': [1, 3], '2-4': [3, 5], '2-5': [5, 7],
  '3-4': [1, 2], '3-5': [3, 4],
  '4-5': [1, 3],
};
function pairCost(fa, fb, dist) {
  const [lo, hi] = SPAN[Math.min(fa, fb) + '-' + Math.max(fa, fb)];
  let c = 0;
  if (dist > hi) c += (dist - hi) * 1.0;
  if (dist < lo) c += (lo - dist) * 1.0;
  c += Math.abs(dist - (lo + hi) / 2) * 0.1; // 中央値への引力（同点の解消）
  return c;
}
function combos(n, k, start = 1, acc = [], out = []) {
  if (acc.length === k) { out.push(acc.slice()); return out; }
  for (let f = start; f <= n; f++) { acc.push(f); combos(n, k, f + 1, acc, out); acc.pop(); }
  return out;
}

/**
 * midis: 昇順の MIDI 番号（片手分）
 * hand: 'R' | 'L'
 * 戻り値: midis と同じ順の指番号配列
 */
export function fingerChord(midis, hand) {
  const n = midis.length;
  if (n === 0) return [];
  if (n === 1) return [hand === 'R' ? 1 : 5];
  if (n > 5) return midis.map(() => '?');
  let best = null, bestCost = Infinity;
  for (const fs of combos(5, n)) {
    // 右手: 低い音から 1→5 / 左手: 低い音から 5→1
    const ordered = hand === 'R' ? fs : fs.slice().reverse();
    let cost = 0;
    for (let i = 0; i < n - 1; i++) cost += pairCost(ordered[i], ordered[i + 1], midis[i + 1] - midis[i]);
    if (ordered.includes(4)) cost += 0.3;          // 4の指は弱いので軽いペナルティ
    if (n >= 3 && !ordered.includes(1)) cost += 0.6; // 和音は親指を使うのが基本
    if (n >= 3 && !ordered.includes(5) && midis[n - 1] - midis[0] >= 7) cost += 0.6;
    // 2音（3度・6度・5度など）は外側の指で：右手は上を5（メロディ）、左手は下を5（ベース）
    if (n === 2 && hand === 'R' && ordered[1] !== 5) cost += 0.35;
    if (n === 2 && hand === 'L' && ordered[0] !== 5) cost += 0.35;
    if (cost < bestCost) { bestCost = cost; best = ordered; }
  }
  return best;
}

/** 1オクターブ(12半音)を超える片手和音は届かない可能性を示す */
export function reachWarning(midis) {
  if (midis.length < 2) return null;
  const span = midis[midis.length - 1] - midis[0];
  if (span > 12) return `幅${span}半音: 手の小さい人は最低音をアルペジオ気味に`;
  if (span > 10) return '9度〜10度: 手が届かなければ省略可';
  return null;
}

/** 左手の単音音型（ルート・5度・オクターブ…）の指番号 */
export function lhFigureFingering(tokensUsed) {
  // 使われている最高位トークンで、親指を何に割り当てるか決める
  const order = ['R', '3', '5', '6', 'b7', '8', '10'];
  const top = tokensUsed.reduce((a, t) => (order.indexOf(t) > order.indexOf(a) ? t : a), 'R');
  const map = { R: 5 };
  if (top === '5') Object.assign(map, { '3': 3, '5': 1 });
  else if (top === '6' || top === 'b7') Object.assign(map, { '3': 3, '5': 2, '6': 1, 'b7': 1 });
  else if (top === '8') Object.assign(map, { '3': 3, '5': 2, '6': 1, 'b7': 1, '8': 1 });
  else if (top === '10') Object.assign(map, { '3': 3, '5': 2, '8': 1, '10': 2 }); // 10度は2の指で親指を越える
  else Object.assign(map, { '3': 3 });
  return map;
}

/**
 * 右手で「一番上の音（メロディ）の指」を固定したときの和音の指番号。
 * 戻り値 { fingers, cost }（不可能なら null）
 */
export function fingerChordTop(midis, topFinger) {
  const n = midis.length;
  if (n === 1) return { fingers: [topFinger], cost: 0 };
  if (n > topFinger) return null;
  let best = null, bestCost = Infinity;
  for (const fs of combos(topFinger, n)) {
    if (fs[n - 1] !== topFinger) continue;
    let cost = 0;
    for (let i = 0; i < n - 1; i++) cost += pairCost(fs[i], fs[i + 1], midis[i + 1] - midis[i]);
    if (fs.includes(4)) cost += 0.3;
    if (n >= 3 && !fs.includes(1)) cost += 0.6;
    if (cost < bestCost) { bestCost = cost; best = fs; }
  }
  return best ? { fingers: best, cost: bestCost } : null;
}

const BLACK = [1, 3, 6, 8, 10];
/** 旋律の2音間の指の運びのコスト（右手） */
function stepCost(a, b, from, to) {
  const d = to - from, ad = Math.abs(d);
  if (d === 0) return a === b ? 0 : 0.3 * Math.abs(a - b); // 同音連打の指替えは小さく
  // 上行で指番号が増える / 下行で減る = 自然な向き
  const natural = (d > 0 && b > a) || (d < 0 && b < a);
  if (natural) {
    const [lo, hi] = SPAN[Math.min(a, b) + '-' + Math.max(a, b)];
    let c = 0;
    if (ad > hi) c += (ad - hi) * 0.6;       // 手の移動が必要
    if (ad < lo) c += (lo - ad) * 0.5;       // 指が窮屈
    return c;
  }
  if (a === b) return 1.6 + ad * 0.05;       // 同じ指で隣へ（レガートが切れる）
  // 指くぐり（上行: 2-4 → 1）・指越え（下行: 1 → 2-4）
  if (d > 0 && b === 1 && a >= 2 && a <= 4) return 1.0 + Math.max(0, ad - 4) * 0.5;
  if (d < 0 && a === 1 && b >= 2 && b <= 4) return 1.0 + Math.max(0, ad - 4) * 0.5;
  return 3.5 + ad * 0.1;                     // それ以外の交差・5の指をまたぐ動き
}

/**
 * 右手の旋律の指番号（動的計画法で全体の運びが最も楽な組み合わせ）
 * items: [{ midis: 昇順（最上音が旋律）, restBefore: 直前が休符か }]
 * 戻り値: items と同じ順の、各 midis に対する指番号配列
 */
export function fingerMelody(items) {
  if (!items.length) return [];
  const F = [1, 2, 3, 4, 5];
  const local = (it, f) => {
    const top = it.midis[it.midis.length - 1];
    let c = 0;
    if (BLACK.includes(((top % 12) + 12) % 12) && f === 1) c += 0.8; // 黒鍵に親指は避ける
    if (it.midis.length > 1) {
      const r = fingerChordTop(it.midis, f);
      if (!r) return { c: Infinity };
      return { c: c + r.cost * 0.8, fingers: r.fingers };
    }
    return { c, fingers: [f] };
  };
  const tables = items.map((it) => F.map((f) => local(it, f)));
  // dp[i][f] = 最小コスト
  const dp = [F.map((f, j) => tables[0][j].c + (f === 4 ? 0.2 : 0))];
  const back = [];
  for (let i = 1; i < items.length; i++) {
    const prevTop = items[i - 1].midis[items[i - 1].midis.length - 1];
    const top = items[i].midis[items[i].midis.length - 1];
    const w = items[i].restBefore ? 0.35 : 1;
    const row = [], bk = [];
    F.forEach((b, j) => {
      let best = Infinity, arg = 0;
      F.forEach((a, k) => {
        const c = dp[i - 1][k] + stepCost(a, b, prevTop, top) * w;
        if (c < best) { best = c; arg = k; }
      });
      row.push(best + tables[i][j].c); bk.push(arg);
    });
    dp.push(row); back.push(bk);
  }
  let j = dp[dp.length - 1].indexOf(Math.min(...dp[dp.length - 1]));
  const pick = new Array(items.length);
  for (let i = items.length - 1; i >= 0; i--) {
    pick[i] = j;
    if (i > 0) j = back[i - 1][j];
  }
  return pick.map((k, i) => tables[i][k].fingers);
}
