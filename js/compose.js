// =============================================================
// compose.js — 作曲コーナー：世界のコード作曲の考え方と、進行を「色付け」する変換
//  進行はディグリー（ローマ数字）の文字列のまま変換するので、全調で使える。
// =============================================================

/** 世界の伝統・地域ごとの、コードで曲を作るときの考え方 */
export const WORLD_STYLES = [
  { id: 'classic', region: 'ヨーロッパ（クラシック）', name: '機能和声とカデンツ',
    idea: '和音を「トニック（安定）・サブドミナント（広がり）・ドミナント（緊張）」の3つの働きで考え、T→S→D→T の流れ（カデンツ）で文を作る。18〜19世紀の作曲の土台で、今のポップスもこの文法の上にある。',
    tips: ['フレーズの終わりは V→I（完全終止）か IV→I（変格終止）', '途中で区切るときは V で止める（半終止）', 'V→VIm で「だまし」て、もう一度 V→I に向かう（偽終止）'],
    bars: [['I'], ['IV'], ['V7'], ['I']], mode: 'major', link: 'cadence' },
  { id: 'partimento', region: 'イタリア（ナポリ楽派）', name: 'パルティメントと「オクターヴの規則」',
    idea: '18世紀ナポリの音楽院では、ベースの線だけが書かれた譜（パルティメント）に即興で和音を付けて作曲を学んだ。「オクターヴの規則」は、音階を上がるベースの各音にどの和音を付けるかの定型。ベースから作曲する発想。',
    tips: ['ベースが音階を上がるとき、根音の位置の和音は I と V だけ。他は転回形', '3度の音のベースには I の第1転回形（I/III）', '6度の音のベースには IV の第1転回形（IV/VI）'],
    note: '本来は V の7の和音の転回形（V4/3・V6/5）を使う箇所を、ここでは三和音の転回形で簡略化して示しています。',
    bars: [['I', 'V/II'], ['I/III', 'IIm7/IV'], ['V', 'IV/VI'], ['V/VII', 'I']], mode: 'major' },
  { id: 'pop', region: 'アメリカ・イギリス（ポップス／ロック）', name: '4つのコードのループ',
    idea: '同じ4小節の進行を繰り返し、メロディとリズムで変化をつける。大規模な楽曲分析（Hooktheory）では I–V–VIm–IV が最も多い4コード進行で、I の次に来るコードは V が最多（約3割）。',
    tips: ['同じ4つでも始める位置を変えると印象が変わる（I–V–VIm–IV ⇔ VIm–IV–I–V）', 'IIIm の次はほぼ IV か VIm。IIIm→I はまれ', '迷ったら IV と V を多めに（統計上、I より多く現れる）'],
    bars: [['I'], ['V'], ['VIm'], ['IV']], mode: 'major', link: 'axis' },
  { id: 'nashville', region: 'アメリカ（ナッシュビル）', name: 'ナッシュビル・ナンバー・システム',
    idea: 'コードを音名ではなく音階の数字（1〜7）で書く譜面。歌手のキーに合わせてその場で移調できるので、スタジオ・ミュージシャンの共通語になった。このサイトのディグリー表記と同じ考え方。',
    tips: ['1, 4, 5 は長三和音、2, 3, 6 は短三和音（数字の後に − を付ける）', 'キーが変わっても譜面は書き換えない', '1–4–1–5 のような短い単位で覚えると全キーで弾ける'],
    bars: [['I'], ['IV'], ['I'], ['V']], mode: 'major' },
  { id: 'jazz', region: 'アメリカ（ジャズ）', name: 'ツーファイブと代理コード',
    idea: 'IIm7→V7→I を最小の単位（ツーファイブ・ワン）として、あらゆる和音の前に「その和音へのツーファイブ」を置いて進行を組み立てる。V7 は増4度離れた7の和音（裏コード）と入れ替えられる。',
    tips: ['どの和音の前にも、その和音の IIm7–V7 を挿入できる', 'V7 の代わりに ♭II7（裏コード）でベースが半音で下がる', '3度と7度（ガイド・トーン）が半音・全音で動くように並べる'],
    bars: [['IIm7'], ['V7'], ['Imaj7'], ['VIm7']], mode: 'major', link: '251' },
  { id: 'bossa', region: 'ブラジル（ボサノヴァ）', name: '半音で動くベースと柔らかい緊張',
    idea: 'ジャズの和声を穏やかなリズムに乗せる。IIm7 を長めに置き、セカンダリー・ドミナントや裏コードでベースを半音ずつ動かす。テンション（9th・13th）を常に含めて、浮遊感を作る。',
    tips: ['Imaj7 → VI7（IIm へのドミナント）→ IIm7 → ♭II7 → I', '裏コード（♭II7）でベースが D→D♭→C と半音で下がる', '和音はすべて7th以上にして、ルートを省いて弾くことも多い'],
    bars: [['Imaj7'], ['V7/II'], ['IIm7'], ['bII7']], mode: 'major' },
  { id: 'gospel', region: 'アメリカ（ゴスペル／ソウル）', name: '4度進行の循環とアーメン終止',
    idea: '根音が4度ずつ上がる（5度ずつ下がる）循環「1–4–7–3–6–2–5–1」で和音を連ね、各和音を7の和音にして教会的な厚みを出す。IV→I の変格終止（アーメン終止）が多い。',
    tips: ['ダイアトニックの7th を4度上行で全部つなぐ', '各和音を7の和音（ドミナント）に変えるとゴスペル色が強まる', '終わりは IV→I。IV/V（V の上に IV）も定番'],
    bars: [['Imaj7', 'IVmaj7'], ['VIIm7b5', 'IIIm7'], ['VIm7', 'IIm7'], ['V7', 'Imaj7']], mode: 'major' },
  { id: 'flamenco', region: 'スペイン（フラメンコ）', name: 'アンダルシア終止',
    idea: '短調の主和音から全音・半音で下がり、長三和音の V（フリギアの響き）で終わる。終わりの V がそのまま主和音のように聞こえるのが特徴。',
    tips: ['Im→♭VII→♭VI→V と下がるベース', 'V を長三和音にして、半音でぶつかる ♭II の響きを旋律に', 'ラテン、ロック、映画音楽でも使われる'],
    bars: [['Im'], ['bVII'], ['bVI'], ['V']], mode: 'minor', link: 'andalusian' },
  { id: 'jpop', region: '日本（J-POP）', name: '王道進行・サブドミナントマイナー・ラスサビ転調',
    idea: 'サビを IV（サブドミナント）から始めて浮遊感を出し、VIm で切なく着地する「王道進行」が象徴的。IVm の借用、セカンダリー・ドミナント、分数コードのベースライン、最後のサビの半音上げ転調など、色付けの技法を多く重ねる。',
    tips: ['Aメロは I から安定、Bメロは IV か VIm から緊張を溜め、サビは IV から', 'IV→IVm→I で切なさ（サブドミナントマイナー）', '最後のサビで半音〜全音上げる'],
    bars: [['IVmaj7'], ['V7'], ['IIIm7'], ['VIm']], mode: 'major', link: 'ohdo' },
  { id: 'kpop', region: '韓国（K-POP）', name: '6415のループとR&B的な和声',
    idea: '基本は欧米と同じ4コードのループ（特に VIm–IV–I–V）だが、80年代R&B・90年代ネオソウル由来の7th・9th、借用和音、プレコーラスのセカンダリー・ドミナント、場面ごとの大胆な転調を重ねる。',
    tips: ['ループの和音を7th・9th にしてR&B色を出す', 'プレコーラスで V7/VI などのセカンダリー・ドミナントを入れて盛り上げる', 'Vsus4→V で解決を引き延ばす'],
    bars: [['VIm7'], ['IVmaj7'], ['Imaj7'], ['V7sus4', 'V7']], mode: 'major' },
  { id: 'celtic', region: 'アイルランド・スコットランド（ケルト）／ロック', name: '♭VII を使うミクソリディアン',
    idea: '民謡の旋法（ミクソリディアン）に由来する ♭VII を、V の代わりに使う。導音が無いので素朴で開放的な響き。ロックのギター・リフにも多い。',
    tips: ['I–♭VII–IV–I', 'V を使わずに終わると民謡風', '♭VII を IV への「ドミナント的な」入口として使う'],
    bars: [['I'], ['bVII'], ['IV'], ['I']], mode: 'major' },
];

/** 曲の構成（日本のポップスでよく使われる区切りと、その役割） */
export const SONG_FORM = [
  ['イントロ', 'サビの進行や印象的なフレーズを先に見せる', 'サビの進行／I–IV の往復'],
  ['Aメロ', '物語の始まり。音域は低め、和音は安定', 'I から始める（I–V–VIm–IV、カノン進行など）'],
  ['Bメロ', '緊張を溜めてサビへ渡す', 'IV や VIm から始め、最後を V（または V7sus4→V7）で止める'],
  ['サビ', '曲の顔。音域の最高点とタイトルの言葉', 'IV から（王道進行）／I から（1564）。最後は I へ'],
  ['間奏', '耳を休ませる。サビの進行を楽器で', 'サビやイントロの進行'],
  ['Cメロ（大サビ）', 'それまでと違う景色。転調や新しい進行', 'VIm や ♭VI から／平行調・同主調へ'],
  ['ラスサビ', '最後の盛り上がり', '半音上・全音上へ転調して同じサビ'],
];

/** メロディを作るときの原則（世界の作曲指南に共通するもの） */
export const MELODY_TIPS = [
  ['強拍にはコードの音', '小節の頭や拍の頭には、その時のコードの構成音（ルート・3度・5度・7度）を置くと安定する。'],
  ['弱拍で動く', '弱拍には音階の隣の音（経過音・刺繍音）を置いて、コードの音どうしをつなぐ。'],
  ['短いモチーフを育てる', '2〜4音の動機を作り、繰り返し・高さを変える・リズムを変えるで展開する。'],
  ['ベースと反対に動かす', 'メロディが上がるときはベースを下げる（反行）と、立体的で濁らない。'],
  ['山（最高音）は1か所', '区間ごとに最高音を1回だけにすると、聴き手の耳がそこに集まる。サビに曲の最高音を。'],
  ['休符も旋律の一部', '息つぎの位置を作り、拍の裏から入る（弱起・シンコペーション）とリズムが生きる。'],
];

// ---------- 進行の「色付け」（ディグリー文字列の変換） ----------
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const SCALE = [0, 2, 4, 5, 7, 9, 11];
const SEMI_ROMAN = { 0: 'I', 1: 'bII', 2: 'II', 3: 'bIII', 4: 'III', 5: 'IV', 6: 'bV', 7: 'V', 8: 'bVI', 9: 'VI', 10: 'bVII', 11: 'VII' };
const DIATONIC_TRIAD = ['', 'm', 'm', '', '', 'm', 'dim'];
const DIATONIC_7TH = ['maj7', 'm7', 'm7', 'maj7', '7', 'm7', 'm7b5'];

function parse(d) {
  const m = /^(b|#)?(VII|VI|V|IV|III|II|I)([^/]*)(?:\/(.*))?$/.exec(d);
  if (!m) return null;
  return { acc: m[1] || '', deg: ROMAN.indexOf(m[2]), q: m[3], bass: m[4] || null };
}
const str = (p) => p.acc + ROMAN[p.deg] + p.q + (p.bass ? '/' + p.bass : '');
const isDiatonic = (p) => !p.acc && (p.q === DIATONIC_TRIAD[p.deg] || p.q === DIATONIC_7TH[p.deg]);
const headOf = (d) => { const p = parse(d); return p ? p.acc + ROMAN[p.deg] : null; };
const mapBars = (bars, fn) => bars.map((bar, bi) => bar.map((d, j) => fn(d, bi, j)));

export const TRANSFORMS = [
  { id: 'seventh', name: '7thコードにする', what: 'ダイアトニックの三和音に、その調の7度の音を足す（I→I△7, IIm→IIm7, V→V7 …）。響きが都会的・柔らかくなる。',
    apply: (bars) => mapBars(bars, (d) => { const p = parse(d); if (!p || p.acc || p.q !== DIATONIC_TRIAD[p.deg] || p.deg === 6) return d; return str({ ...p, q: DIATONIC_7TH[p.deg] }); }) },
  { id: 'tension', name: '9th（テンション）を足す', what: '△7 は △9、m7 は m9、7 は 9 に（IIIm7 は ♭9 になるので除く）。ボサノヴァやR&Bの浮遊感。',
    apply: (bars) => mapBars(bars, (d) => { const p = parse(d); if (!p || p.bass) return d; const t = { maj7: 'maj9', m7: 'm9', '7': '9' }[p.q]; if (!t || (p.q === 'm7' && p.deg === 2 && !p.acc)) return d; return str({ ...p, q: t }); }) },
  { id: 'secondary', name: 'セカンダリー・ドミナントを挟む', what: '次の和音へ向かう「その和音専用の V7」を、前の小節の後半に入れる（例: I | VIm → I III7 | VIm）。強く引き寄せられる推進力が出る。',
    apply: (bars) => bars.map((bar, bi) => {
      const next = bars[bi + 1]?.[0];
      if (bar.length !== 1 || !next) return bar;
      const p = parse(next);
      if (!p || p.acc || p.deg === 6 || p.deg === 0 && /^V7?$/.test(bar[0])) return bar;
      const dom = p.deg === 0 ? 'V7' : `V7/${ROMAN[p.deg]}`;
      if (headOf(bar[0]) === 'V' && p.deg === 0) return bar;
      return [bar[0], dom];
    }) },
  { id: 'twofive', name: 'V を ツーファイブ に分ける', what: '1小節の V（V7）を「IIm7 → V7」に分ける。ジャズの基本単位で、ベースが4度で動いて滑らかに。',
    apply: (bars) => bars.map((bar) => (bar.length === 1 && /^V7?$/.test(bar[0]) ? ['IIm7', 'V7'] : bar)) },
  { id: 'sdm', name: 'サブドミナントマイナー（IVm）', what: '1小節の IV を「IV → IVm」に分ける。同主短調から借りた IVm で6度の音が半音下がり、切なさが出る（J-POP の定番）。',
    apply: (bars) => bars.map((bar) => { if (bar.length !== 1) return bar; const p = parse(bar[0]); if (!p || p.acc || p.deg !== 3 || p.bass) return bar; return [bar[0], p.q === 'maj7' || p.q === 'maj9' ? 'IVm7' : 'IVm']; }) },
  { id: 'tritone', name: '裏コード（増4度の代理）', what: 'ドミナント7（V7 や V7/x）を、根音が増4度離れた7の和音に置き換える。3度と7度が共通なので機能は同じまま、ベースが半音で下がる。',
    apply: (bars) => {
      const flat = bars.flat();
      let i = -1;
      return mapBars(bars, (d) => {
        i++;
        const next = flat[(i + 1) % flat.length];
        const p = parse(d);
        if (!p) return d;
        // V7 は次が I のとき（本当に I へ解決するとき）だけ置き換える
        if (p.deg === 4 && !p.acc && p.q === '7' && !p.bass) return headOf(next) === 'I' ? 'bII7' : d;
        const m = /^V7\/(b|#)?(VII|VI|V|IV|III|II|I)$/.exec(d);
        if (m) { const t = ROMAN.indexOf(m[2]); return SEMI_ROMAN[(SCALE[t] + 1 + (m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0) + 12) % 12] + '7'; }
        return d;
      });
    } },
  { id: 'bassline', name: '転回形でベースを滑らかに（分数コード）', what: '各和音のベースを、ルート・3度・5度のうち前のベースに一番近い音にする（例: I – I/III – IV）。ベースが順次進行になり、カノン進行のような流れが生まれる。',
    apply: (bars) => {
      let prev = null;
      return mapBars(bars, (d) => {
        const p = parse(d);
        if (!p || p.bass || !isDiatonic(p) || p.q === '7' || p.q === '9') { if (p) prev = SCALE[p.deg] + (p.acc === 'b' ? -1 : p.acc === '#' ? 1 : 0); return d; }
        const opts = [0, 2, 4].map((k) => (p.deg + k) % 7);
        if (prev === null) { prev = SCALE[p.deg]; return d; }
        // 前のベースから順次（2度以内）なら基本形のまま。そうでなければ一番近い構成音をベースに（同じ音の連続は少し避ける）
        const dist = (deg) => { const x = Math.abs(SCALE[deg] - prev) % 12; return Math.min(x, 12 - x); };
        const cost = (deg) => (dist(deg) === 0 ? 1.5 : dist(deg)) - (deg === p.deg ? 0.6 : 0);
        let best = p.deg;
        if (dist(p.deg) > 2) opts.forEach((o) => { if (cost(o) < cost(best)) best = o; });
        prev = SCALE[best];
        return best === p.deg ? d : str({ ...p, bass: ROMAN[best] });
      });
    } },
];
export const TRANSFORM_BY_ID = Object.fromEntries(TRANSFORMS.map((t) => [t.id, t]));
/** 変換は決まった順に適用（7th → テンション → 2-5 → サブドミナントマイナー → セカンダリー → 裏コード → ベースライン） */
export const TRANSFORM_ORDER = ['seventh', 'tension', 'twofive', 'sdm', 'secondary', 'tritone', 'bassline'];
export function colorize(bars, ids) {
  let b = bars.map((x) => x.slice());
  for (const id of TRANSFORM_ORDER) if (ids.includes(id)) b = TRANSFORM_BY_ID[id].apply(b);
  return b;
}

/** 色付けの土台にする進行（長調） */
export const BASES = [
  { id: 'axis', name: '1564（I–V–VIm–IV）', bars: [['I'], ['V'], ['VIm'], ['IV']] },
  { id: 'fifties', name: '50年代進行（I–VIm–IV–V）', bars: [['I'], ['VIm'], ['IV'], ['V']] },
  { id: 'ohdo', name: '王道進行（IV–V–IIIm–VIm）', bars: [['IV'], ['V'], ['IIIm'], ['VIm']] },
  { id: 'komuro', name: '小室進行（VIm–IV–V–I）', bars: [['VIm'], ['IV'], ['V'], ['I']] },
  { id: 'cadence', name: 'カデンツ（I–IV–V–I）', bars: [['I'], ['IV'], ['V'], ['I']] },
  { id: 'circle', name: '4度上行の循環（I–IV–VIIm(♭5)–IIIm–VIm–IIm–V–I）', bars: [['I'], ['IV'], ['VIIm7b5'], ['IIIm'], ['VIm'], ['IIm'], ['V'], ['I']] },
];

export const COMPOSE_SOURCES = [
  ['Hooktheory: I analyzed the chords of 1300 popular songs', 'https://www.hooktheory.com/blog/i-analyzed-the-chords-of-1300-popular-songs-for-patterns-this-is-what-i-found/'],
  ['Hooktheory: 1300曲の分析 Part 2（コードの遷移）', 'https://www.hooktheory.com/blog/music-theory-analysis-1300-songs-for-songwriting-part2/index.html'],
  ['Secrets of Songwriting: Chords-first process', 'https://www.secretsofsongwriting.com/2018/08/13/writing-better-melodies-using-the-chords-first-process/'],
  ['MusicRadar: Using music theory to fit a melody to your chords', 'https://www.musicradar.com/how-to/songwriting-basics-using-music-theory-to-help-come-up-with-a-melody-to-fit-your-chords'],
  ['BMI: The Tune or the Chords — Which Comes First?', 'https://bmi.com/news/entry/the-tune-or-the-chords-which-comes-first'],
  ['Wikipedia: Rule of the octave（オクターヴの規則）', 'https://en.wikipedia.org/wiki/Rule_of_the_octave'],
  ['Open Music Theory: Galant schemas — The Rule of the Octave', 'https://human.libretexts.org/Bookshelves/Music/Music_Theory/Open_Music_Theory_2e_(Gotham_et_al.)/02%3A_Counterpoint_and_Galant_Schemas/2.13%3A_Galant_schemas__The_Rule_of_the_Octave_and_Harmonizing_the_Scale_with_Sequences'],
  ['Wikipedia: Nashville Number System', 'https://en.wikipedia.org/wiki/Nashville_Number_System'],
  ['Hooktheory: Tritone substitutions（裏コード）', 'https://www.hooktheory.com/blog/tritone-substitutions/'],
  ['PianoWithJonny: The Jobim chord progression', 'https://pianowithjonny.com/piano-lessons/the-jobim-chord-progression/'],
  ['Learn Jazz Standards: Bossa nova chord progressions', 'https://learnjazzstandards.com/blog/bossa-nova-chord-progressions'],
  ['flat.io: K-pop chord progressions', 'https://blog.flat.io/kpop-chord-progressions/'],
  ['Stereogum: Jung Kook「Standing Next To You」の和声分析', 'https://www.stereogum.com/2246045/jung-kook-standing-next-to-you/columns/in-theory/'],
  ['UtaTen: 代理コード', 'https://utaten.com/live/substitute-chord/'],
  ['UtaTen: セカンダリードミナント', 'https://utaten.com/live/secondary-dominant/'],
  ['RAG MusicPiano: セカンダリードミナント', 'https://www.ragnet.co.jp/secondary-dominant'],
];
