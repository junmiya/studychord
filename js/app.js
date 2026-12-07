import { homePage } from './pages/home.js';
import { chordsPage } from './pages/chords.js';
import { progressionsPage } from './pages/progressions.js';
import { patternsPage } from './pages/patterns.js';
import { inversionsPage } from './pages/inversions.js';
import { modulationPage } from './pages/modulation.js';
import { aboutPage, licensesPage } from './pages/about.js';
import { practicePage } from './pages/practice.js';
import { searchPage } from './pages/search.js';
import { drillPage } from './pages/drill.js';
import { orchestraPage } from './pages/orchestra.js';
import { composePage } from './pages/compose.js';
import { transport } from './player.js';

const ROUTES = {
  '/': homePage,
  '/chords': chordsPage,
  '/progressions': progressionsPage,
  '/patterns': patternsPage,
  '/inversions': inversionsPage,
  '/modulation': modulationPage,
  '/about': aboutPage, // 設計・調査メモ（非公開。公開版には docs/research.md を含めない）
  '/licenses': licensesPage,
  '/practice': practicePage,
  '/search': searchPage,
  '/drill': drillPage,
  '/orchestra': orchestraPage,
  '/compose': composePage,
};

let current = null;
function route() {
  const path = (location.hash.slice(1).split('?')[0] || '/');
  if (path === current) return; // 同じページ内のクエリ変更は各ページが処理
  current = path;
  transport.stop();
  const view = document.getElementById('view');
  view.innerHTML = '';
  document.querySelectorAll('nav a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + path));
  (ROUTES[path] || homePage)(view);
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', () => {
  const path = (location.hash.slice(1).split('?')[0] || '/');
  if (path !== current) route();
  else { current = null; route(); }
});
// 横スクロールするチップ列・一覧（スマホ・タブレット）では、選択中の項目が見えるように寄せる
function centerActive() {
  document.querySelectorAll('#view .chips, #view .navlist').forEach((box) => {
    if (box.scrollWidth <= box.clientWidth + 2) return;
    const on = box.querySelector('.on');
    if (!on) return;
    const b = box.getBoundingClientRect(), o = on.getBoundingClientRect();
    box.scrollLeft += (o.left + o.width / 2) - (b.left + b.width / 2);
  });
}
new MutationObserver((recs) => {
  const added = recs.some((r) => [...r.addedNodes].some((n) => n.nodeType === 1 && (n.matches('.chips, .navlist') || n.querySelector?.('.chips, .navlist'))));
  if (added) requestAnimationFrame(centerActive);
}).observe(document.getElementById('view'), { childList: true, subtree: true });

// replaceState はイベントを発火しないので、ページ内リンク（同じパス・別クエリ）だけ hashchange で再描画される
route();
