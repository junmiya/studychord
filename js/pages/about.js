// docs/research.md を読み込んで表示（調査レポートとサイト設計書を1ファイルで管理）
import { h } from '../ui.js';

/** 設計・調査メモ（非公開。ファイルが無い公開版では案内だけ出す） */
export async function aboutPage(root) {
  const box = h('article', { class: 'single doc' }, '読み込み中…');
  root.append(box);
  const res = await fetch('docs/research.md').catch(() => null);
  if (!res || !res.ok) {
    box.innerHTML = '';
    box.append(h('h1', {}, 'このページは公開していません'), h('p', {}, h('a', { href: '#/' }, 'トップへ戻る')));
    return;
  }
  box.innerHTML = mdToHtml(await res.text());
}

/** ライセンス表記と収録曲について（THIRD-PARTY-NOTICES.md） */
export async function licensesPage(root) {
  const box = h('article', { class: 'single doc' }, '読み込み中…');
  root.append(box);
  try {
    box.innerHTML = mdToHtml(await (await fetch('THIRD-PARTY-NOTICES.md')).text());
  } catch (e) {
    box.textContent = 'ライセンス表記を読み込めませんでした。';
  }
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function inline(s) {
  return esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, t, u) => `<a href="${u}"${u.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`);
}
/** 最小限の Markdown（見出し・段落・リスト・表・コード・引用） */
function mdToHtml(md) {
  const lines = md.split('\n');
  let html = '', i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (/^```/.test(l)) {
      let code = ''; i++;
      while (i < lines.length && !/^```/.test(lines[i])) code += lines[i++] + '\n';
      html += `<pre><code>${esc(code)}</code></pre>`; i++; continue;
    }
    const hm = /^(#{1,4})\s+(.*)/.exec(l);
    if (hm) { html += `<h${hm[1].length}>${inline(hm[2])}</h${hm[1].length}>`; i++; continue; }
    if (/^\|/.test(l)) {
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      html += '<div class="scroll-x"><table class="grid"><tr>' + cells(rows[0]).map((c) => `<th>${inline(c)}</th>`).join('') + '</tr>';
      rows.slice(2).forEach((r) => { html += '<tr>' + cells(r).map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>'; });
      html += '</table></div>'; continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      const ordered = /^\s*\d+\./.test(l);
      html += ordered ? '<ol>' : '<ul>';
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
        const sub = /^\s{2,}/.test(lines[i]);
        html += `<li${sub ? ' class="sub"' : ''}>${inline(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, ''))}</li>`; i++;
      }
      html += ordered ? '</ol>' : '</ul>'; continue;
    }
    if (/^>\s?/.test(l)) {
      let q = '';
      while (i < lines.length && /^>\s?/.test(lines[i])) q += lines[i++].replace(/^>\s?/, '') + ' ';
      html += `<blockquote>${inline(q)}</blockquote>`; continue;
    }
    if (/^---+$/.test(l)) { html += '<hr>'; i++; continue; }
    if (!l.trim()) { i++; continue; }
    let p = '';
    while (i < lines.length && lines[i].trim() && !/^(#|\||```|>|\s*([-*]|\d+\.)\s)/.test(lines[i])) p += lines[i++] + ' ';
    html += `<p>${inline(p)}</p>`;
  }
  return html;
}
