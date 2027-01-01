import { check } from './site-check.js';
const $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
function show(html, name) {
  const r = $('r'); r.replaceChildren();
  if (!html.trim()) { r.append(el('p', '', 'That file is empty.')); return; }
  const l = check(html, new DOMParser().parseFromString(html, 'text/html')), n = l.filter(x => x.level === 'fix').length, m = l.length - n;
  r.append(el('h2', '', l.length ? `${name}: ${n} to fix, ${m} to look at` : `${name}: nothing found`));
  if (!l.length) r.append(el('p', '', 'I found none of the usual problems. Still test it on a phone and send yourself a message through any form.'));
  for (const x of l) { const a = el('article', x.level); a.append(el('p', 't', x.level === 'fix' ? 'Fix before it goes live' : 'Worth a look'), el('h3', '', x.title), el('p', '', x.text)); for (const c of x.found) a.append(el('code', '', c)); r.append(a); }
  r.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
async function file(f) { if (!f) return; if (f.size > 2e7) { $('r').replaceChildren(el('p', '', 'That file is over 20 MB, too large to check here.')); return; } show(await f.text(), f.name); }
$('f').onchange = e => { file(e.target.files[0]); e.target.value = ''; };
$('b').onclick = () => show($('p').value, 'Your page');
const d = $('d'); for (const t of ['dragover', 'dragleave', 'drop']) document.addEventListener(t, e => { e.preventDefault(); d.classList.toggle('on', t === 'dragover'); if (t === 'drop') file(e.dataTransfer.files[0]); });
