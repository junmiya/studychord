// =============================================================
// orchestra.js — オーケストレーション・コーナー
//  ・オーケストラ／映画音楽に特有の進行（このコーナー独自の進行集）
//  ・オーケストラの響きをピアノで再現する「配置（テクスチャ）」
//  ・低音域の音程限界（Low Interval Limits）のチェック
// =============================================================
import { tones, reduceTones, chooseVoicing, bassNote } from './voicing.js';
import { fingerChord } from './fingering.js';
import { pcOf, mod, midiToFlatName } from './theory.js';

// ---------- 進行集（ディグリー表記。短調も長音階基準の日本式: ♭III, ♭VI, ♭VII） ----------
export const ORCH_PROGRESSIONS = [
  { id: 'epic', name: 'エピック・マイナー', alias: 'Im–♭VI–♭III–♭VII', mode: 'minor', mood: '壮大・悲壮・決戦',
    bars: [['Im'], ['bVI'], ['bIII'], ['bVII']],
    desc: '映画の予告編やゲームの戦闘曲で定番の、短調のエオリアン進行。属和音（V）を使わないので、終止感より「うねり」が続く。',
    orch: '低弦とホルンが根音、トゥッティの和音を「3+3+2」のリズムで刻むと一気に映画的になる。' },
  { id: 'hero', name: 'ヒーローのテーマ（リディアン）', alias: 'I–II–IV–I', mode: 'major', mood: '冒険・希望・飛翔',
    bars: [['I'], ['II'], ['IV'], ['I']],
    desc: 'II を長三和音にすると、主音から見て増4度（リディアンの♯4）が現れ、浮き上がるような明るさが出る。冒険映画の主題でおなじみの色。',
    orch: '金管（トランペット・ホルン）で旋律、弦は全音符のパッドで支える。' },
  { id: 'mediant', name: 'クロマチック・メディアント', alias: 'I–♭VI–I–III', mode: 'major', mood: '神秘・驚き・場面転換',
    bars: [['I'], ['bVI'], ['I'], ['III']],
    desc: '根音が長3度・短3度で動き、調の外の長三和音へ飛ぶ。共通音が1つ残るので、突飛なのに自然につながる。映画音楽で「世界が開ける」瞬間の定番。',
    orch: '共通音（例: C→A♭ の C）を高音の弦で保ち、他の声部を半音・全音で動かすと効果的。' },
  { id: 'minorplagal', name: 'マイナー・プラガル（郷愁）', alias: 'I–IV–IVm–I', mode: 'major', mood: '郷愁・余韻・宇宙',
    bars: [['I'], ['IV'], ['IVm'], ['I']],
    desc: 'IV を同主短調の IVm に変える「サブドミナント・マイナー」。6度の音が半音下がり、明るい I に戻るとき切なさが残る。',
    orch: 'IVm で6度（例: A→A♭）を半音下げる声部を、ホルンやチェロに歌わせる。' },
  { id: 'fantasy', name: 'ファンタジーの4度（ドリアン）', alias: 'Im–IV–Im–IV', mode: 'minor', mood: '魔法・異世界・不思議',
    bars: [['Im'], ['IV'], ['Im'], ['IV']],
    desc: '短調の主和音から長三和音の IV へ。短調なのに明るい IV が出るドリアンの響きで、日常から幻想の世界へ移る場面に使われる。',
    orch: 'ハープのアルペジオと高弦のトレモロが似合う。' },
  { id: 'picardy', name: 'ピカルディの3度', alias: 'Im–IVm–V7–I', mode: 'minor', mood: '救い・夜明け・終幕',
    bars: [['Im'], ['IVm'], ['V7'], ['I']],
    desc: '短調の曲を同主長調の I で終える、バロック以来の終止法。最後の3度が半音上がるだけで、悲しみが救いに変わる。',
    orch: '最後の和音は金管のコラールで、3度の音をはっきり聴かせる。' },
  { id: 'neapolitan', name: 'ナポリの6度', alias: 'Im–♭II/IV–V7–Im', mode: 'minor', mood: '悲劇・劇的な終止',
    bars: [['Im'], ['bII/IV'], ['V7'], ['Im']],
    desc: '♭II の第1転回形（ベースは4度の音）。V7 の直前に置くと、半音下がる2度の音が劇的な緊張を生む。ロマン派の悲劇的な終止の定番。',
    orch: 'ベースの4度（例: Cm なら F）を低弦で強く。♭II の根音から主音への半音下行を旋律に。' },
  { id: 'lament', name: 'ラメント・バス', alias: 'Im–Vm/♭VII–IVm/♭VI–V', mode: 'minor', mood: '嘆き・葬送',
    bars: [['Im', 'Vm/bVII'], ['IVm/bVI', 'V']],
    desc: 'ベースが主音から属音まで半音・全音で4つ下がる「嘆きのバス」。バロックのオペラから現代の映画まで、悲しみの象徴として使われる。',
    orch: '下降するベースをチェロとコントラバスのユニゾンで。上声は和音を保つ。' },
  { id: 'pedal', name: 'ペダル・ポイント（保続音）', alias: 'I–IV/I–V/I–I', mode: 'major', mood: '期待・高揚・開始',
    bars: [['I'], ['IV/I'], ['V/I'], ['I']],
    desc: 'ベースを主音に固定したまま上の和音だけを動かす。緊張と安定が同時に鳴り、序曲の冒頭やクライマックス前の盛り上げに使う。',
    orch: '主音の保続をティンパニのロールやコントラバスで。上の和音は弦・木管。' },
  { id: 'mixolydian', name: 'ミクソリディアン終止', alias: 'I–♭VII–IV–I', mode: 'major', mood: '雄大・凱旋・ロック的',
    bars: [['I'], ['bVII'], ['IV'], ['I']],
    desc: '属和音の代わりに ♭VII を使う。導音が無いので終止が柔らかく、雄大で開放的に響く。',
    orch: '金管のユニゾンとオクターブ重ねのトゥッティで。' },
  { id: 'phrygian', name: 'フリギアの半音（サスペンス）', alias: 'Im–♭II–Im–♭II', mode: 'minor', mood: '不穏・サスペンス・異国',
    bars: [['Im'], ['bII'], ['Im'], ['bII']],
    desc: '主和音と半音上の長三和音を往復する。根音が半音でぶつかり合い、追跡・恐怖・砂漠の場面などに使われる。',
    orch: '低弦の16分音符の刻み（トレモロ）と組み合わせると緊張感が増す。' },
  { id: 'ger6', name: '増6の和音（♭VI7）→ V', alias: 'Im–♭VI7–V–Im', mode: 'minor', mood: '劇的な半終止',
    bars: [['Im'], ['bVI7'], ['V'], ['Im']],
    desc: '♭VI7 はドイツの増6の和音と同じ音（異名同音）。外声が半音ずつ外へ広がって V に着く。クラシックでは7度の音を増6度（例: Cm なら F♯）と綴る。',
    orch: 'ベースの ♭6→5 と上声の ♯4→5 を、低弦と高弦で反対方向に動かす。' },
];
export const ORCH_PROG_BY_ID = Object.fromEntries(ORCH_PROGRESSIONS.map((p) => [p.id, p]));

// ---------- 低音域の音程限界（Low Interval Limits） ----------
// 下の音がこれより低いと濁って聞こえる、という編曲上の目安（商業・ジャズ編曲の教本で広く使われる値）
export const LOW_INTERVAL_LIMITS = [
  { semi: 1, name: '短2度', low: 52 },  // E3
  { semi: 2, name: '長2度', low: 51 },  // E♭3
  { semi: 3, name: '短3度', low: 48 },  // C3
  { semi: 4, name: '長3度', low: 46 },  // B♭2
  { semi: 5, name: '完全4度', low: 46 }, // B♭2
  { semi: 6, name: '増4度', low: 47 },  // B2
  { semi: 7, name: '完全5度', low: 34 }, // B♭1
  { semi: 8, name: '短6度', low: 41 },  // F2
  { semi: 9, name: '長6度', low: 41 },  // F2
  { semi: 10, name: '短7度', low: 41 }, // F2
  { semi: 11, name: '長7度', low: 41 }, // F2
];
/** 隣り合う2音の音程が、その音域で濁らないか */
export function checkLowIntervals(midis) {
  const s = midis.slice().sort((a, b) => a - b);
  const bad = [];
  for (let i = 0; i < s.length - 1; i++) {
    const iv = s[i + 1] - s[i];
    if (iv >= 12) continue;
    const lim = LOW_INTERVAL_LIMITS.find((l) => l.semi === iv);
    if (lim && s[i] < lim.low) bad.push({ lower: s[i], upper: s[i + 1], name: lim.name, limit: midiToFlatName(lim.low) });
  }
  return bad;
}

// ---------- 配置（テクスチャ）：オーケストラのどの響きをピアノで真似るか ----------
function finish(chord, rh, lh, lc) {
  return {
    chord, rh, lh, lc: lc || lh,
    rhF: fingerChord(rh.map((x) => x.midi), 'R'),
    lhF: fingerChord(lh.map((x) => x.midi), 'L'),
    lcF: fingerChord((lc || lh).map((x) => x.midi), 'L'),
  };
}

/** 各テクスチャ = 声部配置（voicer）＋ リズム（pattern） */
export const TEXTURES = [
  { id: 'strings', name: '弦楽パッド', inst: 'ヴァイオリン・ヴィオラ・チェロ・コントラバス',
    desc: '低弦はベースをオクターブで重ね、ヴァイオリンとヴィオラは中高音に密集。全員が同じ強さで伸ばす均一な響き。ペダルでつなぎ、打鍵は柔らかく。',
    pattern: { id: 'o-whole', meter: 4, rh: [['w', 'C']], lh: [['w', 'B']] },
    voice(chords) {
      let prev = null;
      return chords.map((chord) => {
        const b = bassNote(chord, 36);
        const lh = [b, { ...b, midi: b.midi + 12 }]; // チェロ＋コントラバスのオクターブ
        const rh = chooseVoicing(reduceTones(tones(chord), 4, true), prev, { lo: 62, hi: 74, target: 70, topMax: 84 });
        prev = rh;
        return finish(chord, rh, lh);
      });
    } },
  { id: 'brass', name: '金管コラール', inst: 'ホルン・トロンボーン・テューバ',
    desc: 'テューバとトロンボーンは低音に完全5度（低くても濁らない音程）、ホルンは中音域に3和音。音域を低めにまとめ、2分音符でたっぷり。',
    pattern: { id: 'o-half', meter: 4, rh: [['h', 'C'], ['h', 'C']], lh: [['h', 'B'], ['h', 'B']] },
    voice(chords) {
      let prev = null;
      return chords.map((chord) => {
        const b = bassNote(chord, 34);
        // ベースの完全5度上が和音の音ならそれを重ね（低くても濁らない）、無ければオクターブ
        const f = tones(chord).find((t) => mod(t.pc - pcOf(b.n), 12) === 7);
        const lh = f ? [b, { n: f.n, midi: b.midi + 7 }] : [b, { ...b, midi: b.midi + 12 }];
        const triad = tones(chord).filter((t) => ['root', 'third', 'fifth'].includes(t.role));
        const rh = chooseVoicing(triad.length >= 2 ? triad : tones(chord), prev, { lo: 53, hi: 64, target: 60, topMax: 72 });
        prev = rh;
        return finish(chord, rh, lh);
      });
    } },
  { id: 'tutti', name: 'トゥッティ（全合奏）', inst: '全楽器',
    desc: 'ベースはオクターブ、最上音をオクターブ下でも重ね、その間を和音で埋める。打楽器のような「3+3+2」のリズムで刻むと映画の予告編風。',
    pattern: { id: 'o-synco', meter: 4, rh: [['qd', 'C'], ['qd', 'C'], ['q', 'C']], lh: [['qd', 'B'], ['qd', 'B'], ['q', 'B']] },
    voice(chords) {
      let prev = null;
      return chords.map((chord) => {
        const b = bassNote(chord, 31);
        const lh = [b, { ...b, midi: b.midi + 12 }];
        const ts = reduceTones(tones(chord), 3, true);
        const core = chooseVoicing(ts, prev, { lo: 64, hi: 72, target: 69, topMax: 84 });
        prev = core;
        const top = core[core.length - 1];
        const rh = [{ ...top, midi: top.midi - 12 }, ...core.filter((x) => x.midi > top.midi - 12)];
        return finish(chord, rh, lh);
      });
    } },
  { id: 'winds', name: '木管の4声体', inst: 'フルート・オーボエ・クラリネット・ファゴット',
    desc: 'ファゴットのベースに、上3声を密集で。和声の教科書どおりの声部の動き（共通音を保ち、他は近くへ）で、各声部をレガートに弾き分ける。',
    pattern: { id: 'o-quarter', meter: 4, rh: [['h', 'C'], ['q', 'C'], ['q', 'C']], lh: [['h', 'B'], ['h', 'B']] },
    voice(chords) {
      let prev = null;
      return chords.map((chord) => {
        const b = bassNote(chord, 43);
        let ts = reduceTones(tones(chord), 4, true);
        if (ts.length > 3) ts = ts.filter((t) => !(t.role === 'fifth' && t.iv === '5'));
        if (ts.length > 3) ts = ts.filter((t) => t.role !== 'root');
        const rh = chooseVoicing(ts.slice(0, 3), prev, { lo: 60, hi: 72, target: 67, topMax: 81 });
        prev = rh;
        return finish(chord, rh, [b]);
      });
    } },
  { id: 'harp', name: 'ハープのアルペジオ', inst: 'ハープ（＋弦のパッド）',
    desc: '左手は ルート→5度→オクターブ→10度 と広く上がり、右手が続きを分散する。ペダルを踏みっぱなしにして響きを重ねるのがコツ。',
    pattern: { id: 'o-harp', meter: 4, rh: 'ARP', lh: [['8', 'R'], ['8', '5'], ['8', '8'], ['8', '10'], ['8', 'R'], ['8', '5'], ['8', '8'], ['8', '10']], lhFingers: { R: 5, 5: 3, 8: 2, 10: 1 } },
    voice(chords) {
      let prev = null;
      return chords.map((chord) => {
        const b = bassNote(chord, 36);
        const rh = chooseVoicing(reduceTones(tones(chord), 4, true), prev, { lo: 60, hi: 72, target: 67, topMax: 84 });
        prev = rh;
        return finish(chord, rh, [b]);
      });
    } },
  { id: 'tremolo', name: 'ティンパニのロール＋弦', inst: 'ティンパニ・低弦トレモロ・高弦',
    desc: '左手はベースとオクターブ上を16分音符で交互に（ティンパニのロールや低弦のトレモロ）。右手は高音で和音を伸ばす。緊張・クライマックス前に。',
    pattern: { id: 'o-trem', meter: 4, rh: [['w', 'C']], lh: Array.from({ length: 16 }, (_, i) => ['16', i % 2 ? '8' : 'R']), lhFingers: { R: 5, 8: 1 } },
    voice(chords) {
      let prev = null;
      return chords.map((chord) => {
        const b = bassNote(chord, 33);
        const rh = chooseVoicing(reduceTones(tones(chord), 4, true), prev, { lo: 64, hi: 76, target: 72, topMax: 88 });
        prev = rh;
        return finish(chord, rh, [b]);
      });
    } },
];
export const TEXTURE_BY_ID = Object.fromEntries(TEXTURES.map((t) => [t.id, t]));

/** 楽器の役割 → ピアノでの置き換え（表示用） */
export const ROLE_MAP = [
  ['ベース（コントラバス・チェロ・テューバ）', '左手の小指。オクターブで重ねると太く、5度を足すと低くても濁らない'],
  ['和声のパッド（ヴィオラ・ホルン・クラリネット）', '右手の内声。中音域に密集で、音量は控えめに均一'],
  ['旋律（ヴァイオリン・フルート・トランペット）', '右手の最上音。和音より一段強く、レガートで歌わせる'],
  ['対旋律（チェロ・ホルン）', '左手の親指側か右手の親指。旋律と反対方向に動かすと立体的'],
  ['リズム（打楽器・刻み）', '左手のオクターブの刻み、右手の和音の連打（トゥッティ）'],
  ['持続音（ペダル・ポイント）', 'ダンパー・ペダルと、左手の長い音で保つ'],
];

/**
 * 声部の進め方の禁止事項（クラシックの和声・管弦楽法の基本）と、その例外。
 *  [題, 何がダメか, なぜ, 例外の配列]
 */
export const ORCH_RULES = [
  ['連続5度・連続8度（平行5度・8度）',
    '2つの声部（パート）が、完全5度・完全8度（ユニゾン含む）の間隔のまま、同じ方向へ動く。',
    '2つのパートが1本に溶けてしまい、声部の独立が失われる。5度は響きが空っぽに聞こえる。',
    ['旋律やベースをオクターブで重ねる「ダブリング」は、1つのパートの補強なので OK（オーケストラの基本）。',
      '和音が変わらず、配置だけを変える場合（同じ和音の中の動き）。',
      'ロックのパワーコードや、ドビュッシー以降の平行和音（プレーニング）は、様式として意図的に使う。',
      '反行の5度・8度（5度→12度など）は、厳格な課題では避けるが、自由な書法では許される。']],
  ['隠伏5度・隠伏8度（並達）',
    '外声（いちばん上の声部とベース）が同じ方向に跳躍して、完全5度・8度に入る。',
    '途中の音を補って聞こえるため、連続5度・8度に近く聞こえる。',
    ['上の声部が2度で動く（順次進行）なら OK。',
      '内声どうし、内声とベースの間は問題にしない。',
      '2本のホルンの定型（ホルン5度）。']],
  ['共通音は同じパートで保留する',
    '前後の和音に共通する音を、別のパートへ移したり、跳躍させたりする（原則は「同じパートで伸ばしたまま、他のパートを近い音へ動かす」）。',
    'パートがなめらかにつながり、演奏者にとっても自然。ピアノでは指を動かさずに済む。',
    ['旋律（いちばん上の声部）は、旋律の形を優先して動いてよい。',
      'ベースが2度で動く（IV→V など）と共通音がないので、上の3声をベースと反対方向へ動かす。',
      'IIm7→V7 のように7度の半音下行を優先したい場合（3度と7度を入れ替えて進む）。',
      '同じ和音を繰り返すときに配置を変える場合。',
      'オーケストラでは、息継ぎ・弓の返しのために、共通音を別の楽器へ受け渡す（音は途切れさせない）。']],
  ['導音は主音へ上がる',
    'V（V7）の第3音＝導音（キーCなら B）を、次の I で主音以外へ動かす。',
    '半音上の主音へ引き寄せられる力が、終止感そのもの。',
    ['内声にある導音は、I の5度へ3度下がってよい（完全な I の和音を作るため。バッハのコラールでも多い）。',
      '下行する音階の途中（7→6→5）にある導音。',
      '偽終止（V→VIm）でも導音は主音へ上がり、VIm では3度を重ねる。']],
  ['7度の音は2度下がって解決する',
    '7th コード（特に V7）の7度の音を、上行させたり跳躍させたりする（V7 の F は I の E へ）。',
    '7度は不協和音程なので、2度下がることで緊張がほどける。',
    ['V⁴₃→I⁶ のようにベースが上行する場合は、7度が上行してもよい。',
      '次の和音に同じ音があれば保留し、その次で解決する（遅れた解決）。',
      'ジャズ・ポップスの I△7・IIm7 などの7度は「色」として扱い、解決させなくてよい。']],
  ['導音（と7度の音）を重ねない',
    '4声体で導音を2つのパートに置く。',
    'どちらも主音へ上がろうとして連続8度になるか、片方が不自然な動きになる。',
    ['旋律全体をオクターブで重ねるオーケストラのダブリングは OK（和声の内声では重ねない）。']],
  ['声部の交差・超越を避ける',
    '下のパートが上のパートより高くなる（交差）、前の和音の上のパートの音を越える（超越）。',
    'どの音がどのパートか聞き分けにくくなる。',
    ['音色の違う楽器どうし（木管と弦など）は交差しても聞き分けられるので、意図的に使う（チェロがヴィオラより上で歌う等）。']],
  ['旋律の増2度・増4度の跳躍を避ける',
    '短調の ♭6→♯7（Am なら F→G♯）のような増音程で旋律を動かす。',
    '歌いにくく、響きが唐突になる。',
    ['旋律的短音階を使う（上行では6度も半音上げる）。',
      '異国情緒（ジプシー音階・中東風）を出したい場面では、あえて使う。']],
  ['間隔：上の声部は密に、低音は広く',
    '上の3声の隣どうしを1オクターブ以上空ける／低い音域で3度・2度を密集させる。',
    '自然の倍音列は「下ほど広く、上ほど狭く」並ぶ。逆にすると濁る（低音域の音程限界）。',
    ['ベースとそのすぐ上の声部の間は広くてよい。',
      '恐怖・不安を表すクラスター（意図的な濁り）、ティンパニなどの打楽器、ごく短い経過音。']],
  ['第2転回形（6/4の和音）を自由に使わない',
    '5度の音がベースに来る和音（C/G など）を、普通の和音と同じように使う。',
    'ベースと上の音が4度になり、不安定に聞こえる。',
    ['終止の6/4（I/V → V。ケーデンスの直前）。',
      '経過の6/4（ベースが順次進行で通り抜ける）。',
      '保続の6/4（ペダル・ポイントの上。このページの「ペダル・ポイント」進行はこれ）。']],
  ['対斜を避ける',
    'あるパートの音と、次の和音の別のパートの半音変化した音（F と F♯ など）を続けて鳴らす。',
    '調がどちらなのか一瞬わからなくなり、ぶつかって聞こえる。',
    ['同じパートの中で半音変化する（F→F♯）なら OK。',
      'クロマチック・メディアント（C→A♭ など）の映画的な響きでは、色として意図的に生じる。']],
  ['楽器の音域・奏法の限界を超えない',
    '楽器が出せない音（ヴァイオリンは G3 より下が出ない等）、金管の高音の長い持続、息継ぎのない長いフレーズ。',
    '物理的に演奏できない、または音色が崩れる。',
    ['例外なし（物理的な限界）。ピアノに置き換えるときは、片手が届く幅（約1オクターブ）が「楽器の音域」に当たる。']],
];
