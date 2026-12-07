import { h } from '../ui.js';
import { CHORD_TYPES, MAJOR_KEYS, MINOR_KEYS, parseNote } from '../theory.js';
import { dictionaryInversions, VOICING_FAMILIES } from '../voicing.js';
import { PATTERNS } from '../patterns.js';
import { PROGRESSIONS, MODULATIONS } from '../data.js';
import { ROOTS } from './chords.js';
import { DRILL_SONGS, DRILL_STEPS } from '../melodies.js';
import { ORCH_PROGRESSIONS, TEXTURES } from '../orchestra.js';
import { WORLD_STYLES } from '../compose.js';

export function homePage(root) {
  const invCount = CHORD_TYPES.reduce((s, t) => s + dictionaryInversions({ root: parseNote('C'), type: t.id }).length, 0) * ROOTS.length;
  const progCount = PROGRESSIONS.reduce((s, p) => s + (p.mode === 'minor' ? MINOR_KEYS.length : MAJOR_KEYS.length), 0) * PATTERNS.length * VOICING_FAMILIES.length;
  const modCount = MODULATIONS.length * MAJOR_KEYS.length * PATTERNS.length * VOICING_FAMILIES.length;
  const fmt = (n) => n.toLocaleString('ja-JP');
  const card = (href, title, body, stat) => h('a', { class: 'card hcard', href }, h('h2', {}, title), h('p', {}, body), stat ? h('div', { class: 'stat' }, stat) : null);
  root.append(h('div', { class: 'single' },
    h('section', { class: 'hero' },
      h('h1', {}, 'ピアノのコード弾き大全'),
      h('p', { class: 'lead' }, '本では載せきれない「調 × コード × 転回形 × 伴奏パターン × 転調」の組み合わせを、音楽理論の規則から自動で生成します。すべての譜例に ', h('b', {}, '五線譜・鍵盤図・指番号・音'), ' が付いています。'),
      h('div', { class: 'stats' },
        h('div', {}, h('b', {}, fmt(invCount)), h('span', {}, 'コード×転回形')),
        h('div', {}, h('b', {}, fmt(progCount)), h('span', {}, '進行×調×パターン×ボイシング')),
        h('div', {}, h('b', {}, fmt(modCount)), h('span', {}, '転調の譜例')))),
    h('div', { class: 'hgrid' },
      card('#/chords', '① コード辞典', `${ROOTS.length}種の根音 × ${CHORD_TYPES.length}種のコード。全転回形の指番号、左手の押さえ方、スタイル別ボイシング、全調の一覧。`, `${CHORD_TYPES.length} types`),
      card('#/progressions', '② コード進行', `王道進行・丸サ進行・カノン進行からツーファイブ、ブルースまで ${PROGRESSIONS.length} 種。12調に移調し、伴奏パターンとボイシングを選んで再生。`, `${PROGRESSIONS.length} progressions`),
      card('#/patterns', '③ 伴奏パターン図鑑', `全音符から8ビート、アルペジオ、アルベルティ、ボサノバ、ストライドまで ${PATTERNS.length} 種。どの進行にも適用可能。`, `${PATTERNS.length} patterns`),
      card('#/inversions', '④ 転回形・指番号', '指番号の原則、転回形の全調練習、ボイスリーディングの比較（手の移動量を数値化）。'),
      card('#/modulation', '⑤ 転調', `ピボット・コード、平行調・同主調、ラストサビの半音上げ、3度転調など ${MODULATIONS.length} 型を全調で。`, `${MODULATIONS.length} methods`),
      card('#/drill', '⑥ 即伴奏ドリル', `メロディとコード譜だけを見て、その場で伴奏をつける練習。全${DRILL_STEPS.length}STEPを順に進めると、左手ルートだけ → 右手の和音 → 伴奏パターン → 弾き語り伴奏まで一歩ずつ上達。${DRILL_SONGS.length}曲・全調・答えは指番号つき。`, `${DRILL_SONGS.length} songs`),
      card('#/orchestra', '⑦ オーケストレーション', `映画・管弦楽に特有の ${ORCH_PROGRESSIONS.length} の進行を、弦・金管・木管・ハープなど ${TEXTURES.length} 種の配置でピアノに置き換えて鳴らす。低音の音程限界も自動チェック。`, `${ORCH_PROGRESSIONS.length} progressions`),
      card('#/compose', '⑧ 作曲', `世界 ${WORLD_STYLES.length} 地域・伝統のコード作曲法を比較。手元の進行に 7th・セカンダリー・裏コードなどを重ねて「色付け」して鳴らせる。`, `${WORLD_STYLES.length} traditions`),
      card('#/search', '⑨ 逆引き', '鍵盤で押さえた音からコード名を判定。コード進行を入力すると、似ている進行と推定キー・代表曲を表示。'),
      card('#/practice', '⑩ 練習ノート', '必須4進行×代表曲×学習要素の標準コース、全キー進捗、レッスン記録。データはブラウザ内に保存。'),
    ),
    h('section', { class: 'card howto' }, h('h2', {}, '使い方のおすすめ順'),
      h('ol', {},
        h('li', {}, h('b', {}, '必須4進行'), '（王道・カノン・小室・丸サ）から始める。「練習ノート」の標準コースが道しるべ。'),
        h('li', {}, h('b', {}, '辞典'), 'で進行に出てくるコードを、ベース音・転回形・トップノート別に確かめる。'),
        h('li', {}, h('b', {}, '転回形・指番号'), 'で「基本カデンツ」を基本形とボイスリーディングで聴き比べる。'),
        h('li', {}, h('b', {}, 'コード進行'), 'で 1564 進行 → 王道進行 を「全音符 → 4分刻み → 8ビート」の順に。'),
        h('li', {}, '慣れたら「転調ドリル」で実用キー6つ → 全12キーを巡回。譜面・指番号は自動で書き換わります。'),
        h('li', {}, h('b', {}, '即伴奏ドリル'), 'で、メロディ付きの曲に Lv1（左手ルート）から伴奏をつける。'),
        h('li', {}, 'ジャズに進むなら ツーファイブ を「ジャズ・シェル」「ルートレス」で。'),
        h('li', {}, h('b', {}, '作曲'), '・', h('b', {}, 'オーケストレーション'), 'で、進行に色を付けたり、オーケストラの響きで弾いたりして応用する。'))),
  ));
}
