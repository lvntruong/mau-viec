import { check } from './kiem-tra-web.js';
const $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
function show(html, name) {
  const r = $('r'); r.replaceChildren();
  if (!html.trim()) { r.append(el('p', '', 'File này trống.')); return; }
  const l = check(html, new DOMParser().parseFromString(html, 'text/html')), n = l.filter(x => x.level === 'fix').length, m = l.length - n;
  r.append(el('h2', '', l.length ? `${name}: ${n} lỗi cần sửa, ${m} chỗ nên xem lại` : `${name}: không thấy lỗi nào`));
  if (!l.length) r.append(el('p', '', 'Không thấy lỗi thường gặp nào. Bạn vẫn nên mở thử trên điện thoại và tự gửi thử biểu mẫu nếu có.'));
  for (const x of l) { const a = el('article', x.level); a.append(el('p', 't', x.level === 'fix' ? 'Nên sửa trước khi lên mạng' : 'Nên xem lại'), el('h3', '', x.title), el('p', '', x.text)); for (const c of x.found) a.append(el('code', '', c)); r.append(a); }
  r.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
async function file(f) { if (!f) return; if (f.size > 2e7) { $('r').replaceChildren(el('p', '', 'File trên 20 MB, lớn quá nên không kiểm tra ở đây được.')); return; } show(await f.text(), f.name); }
$('f').onchange = e => { file(e.target.files[0]); e.target.value = ''; };
$('b').onclick = () => show($('p').value, 'Trang của bạn');
const d = $('d'); for (const t of ['dragover', 'dragleave', 'drop']) document.addEventListener(t, e => { e.preventDefault(); d.classList.toggle('on', t === 'dragover'); if (t === 'drop') file(e.dataTransfer.files[0]); });
