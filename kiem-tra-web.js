// Reads an HTML file as text and reports what is likely to break once it is online. Nothing in the file is run.
export function check(html, doc) {
  const out = [], add = (level, title, text, found) => out.push({ level, title, text, found: [...new Set(found || [])].slice(0, 5) });
  const scripts = [...doc.querySelectorAll('script:not([src])')].map(s => s.textContent).join('\n');
  const all = s => [...doc.querySelectorAll(s)], cut = s => (s || '').replace(/\s+/g, ' ').trim().slice(0, 70);
  if (!/<(!doctype|html|body|head|div|main|section|p|h1)\b/i.test(html)) return [{ level: 'fix', title: 'File này không giống trang web', text: 'Bạn nhờ Claude xuất trang hoàn chỉnh thành một file HTML rồi thử lại.', found: [] }];
  if (/^\s*(import\s.+from\s|export\s+default\s)/m.test(html) && !/<html/i.test(html)) return [{ level: 'fix', title: 'Đây là mã React, chưa phải trang hoàn chỉnh', text: 'Trình duyệt không mở thẳng được. Bạn nhờ Claude chuyển thành một file HTML, rồi kiểm tra lại file đó ở đây.', found: [] }];
  const keys = html.match(/\b(sk-ant-[\w-]{12,}|sk-(?:proj-|live_)?[A-Za-z0-9_]{20,}|sk_live_\w{12,}|ghp_\w{20,}|AKIA[0-9A-Z]{16})/g);
  if (keys) add('fix', 'Trang đang để lộ mã bí mật (API key)', 'Ai mở trang cũng đọc được và có thể tiêu tiền của bạn. Hãy hủy mã này ở nơi cấp, và đừng để mã mới trong trang.', keys.map(k => k.slice(0, 7) + '… (đã che)'));
  if (/window\.(storage|claude)\b/.test(scripts)) add('fix', 'Trang dùng chức năng chỉ có bên trong Claude', 'Phần lưu dữ liệu hoặc hỏi Claude sẽ ngừng chạy khi đưa ra ngoài. Cần làm lại phần đó theo cách khác.', scripts.match(/window\.(?:storage|claude)[\w.]*/g));
  const forms = all('form').filter(f => { const a = f.getAttribute('action'); return !a || a === '#'; });
  if (forms.length) {
    const sends = /\bfetch\s*\(|XMLHttpRequest|sendBeacon|emailjs/i.test(scripts);
    add(sends ? 'look' : 'fix', sends ? 'Hãy gửi thử biểu mẫu một lần' : 'Biểu mẫu có vẻ không gửi đi đâu cả', sends ? 'Trang có đoạn mã gửi dữ liệu nhưng công cụ không biết nó gửi tới đâu. Khi trang lên mạng, bạn tự gửi thử một tin.' : 'Không thấy địa chỉ nhận. Khách có thể thấy lời cảm ơn, còn bạn thì không nhận được gì.', forms.map(f => cut(f.querySelector('button,[type=submit]')?.textContent) || 'biểu mẫu không có chữ trên nút'));
  }
  const local = []; for (const e of all('img[src],script[src],link[rel~=stylesheet][href],video[src],source[src]')) { const u = e.getAttribute('src') || e.getAttribute('href'); if (u && !/^(https?:|\/\/|data:|blob:)/i.test(u)) local.push(u); }
  if (local.length) add('fix', 'Trang cần thêm file đi kèm', 'Bạn tải lên cùng với trang, đúng thư mục như cũ, nếu không sẽ bị thiếu.', local);
  if (/(src|href)\s*=\s*["']?(file:|[A-Z]:\\|blob:|https?:\/\/(localhost|127\.0\.0\.1))/i.test(html)) add('fix', 'Trang đang trỏ tới file trên máy của bạn', 'Khách không mở được các file đó. Hãy tải chúng lên và đổi địa chỉ.', html.match(/(?:file:|blob:|https?:\/\/(?:localhost|127\.0\.0\.1))[^"'\s>]*/gi));
  const dead = all('a').filter(a => { const h = a.getAttribute('href'); return !h || h === '#' || /^javascript:/i.test(h); }).filter(a => !a.hasAttribute('onclick') && !a.id);
  if (dead.length) add('look', dead.length + ' liên kết không dẫn tới đâu', 'Bạn gắn địa chỉ thật hoặc bỏ đi. Vài cái có thể do mã xử lý, nên hãy bấm thử từng cái.', dead.map(a => cut(a.textContent) || 'liên kết không có chữ'));
  const miss = all('a[href^="#"]').map(a => a.getAttribute('href').slice(1)).filter(h => h && h !== 'top' && !doc.getElementById(h) && !all('[name]').some(e => e.getAttribute('name') === h));
  if (miss.length) add('look', 'Vài mục trên menu trỏ tới phần không có trong trang', 'Bấm vào không có gì xảy ra.', miss.map(h => '#' + h));
  // Keep text from neighbouring blocks apart, so that words do not run together.
  const parts = [], walk = n => { for (const c of n.childNodes) { if (c.nodeType === 3) parts.push(c.data); else if (c.nodeType === 1 && !/^(script|style|template)$/i.test(c.tagName)) { const block = !/^(a|b|i|em|strong|span|small|u|mark|code)$/i.test(c.tagName); if (block) parts.push('\n'); walk(c); if (block) parts.push('\n'); } } };
  if (doc.body) walk(doc.body);
  const visible = parts.join('');
  const fake = [...(visible.match(/\b(?:Tên (?:công ty|doanh nghiệp|cửa hàng) của bạn|0123[ .]?456[ .]?789|Nguyễn Văn A)\b/gi) || []), ...(visible.match(/\bYour (?:Company|Business)(?: Name)?\b/g) || []), ...(visible.match(/lorem ipsum|\[[^\]\n]{3,30}\]|\(?555\)?[ -]?\d{3}[ -]?\d{4}|\(\d{3}\) 555-\d{4}/gi) || []), ...(html.match(/[\w.+-]+@(?:example|yourdomain|yourcompany|email)\.com/gi) || [])];
  if (fake.length) add('look', 'Có thể còn sót nội dung mẫu', 'Thay những chỗ không phải thông tin thật của bạn.', fake.map(cut));
  if (!/width\s*=\s*device-width/i.test(doc.querySelector('meta[name=viewport]')?.getAttribute('content') || '')) add('fix', 'Trang chưa chỉnh cho điện thoại', 'Thiếu một dòng ở đầu trang nên điện thoại sẽ thu nhỏ cả trang. Bạn nhờ Claude thêm thẻ viewport.');
  if (!cut(doc.title) || /^(document|untitled|website)$/i.test(cut(doc.title))) add('fix', 'Trang chưa có tiêu đề thật', 'Tiêu đề hiện trên thẻ trình duyệt và trong kết quả Google.');
  if (!cut(doc.querySelector('meta[name=description]')?.getAttribute('content'))) add('look', 'Chưa có phần mô tả cho Google', 'Một hai câu giới thiệu có thể hiện dưới liên kết của bạn khi có người tìm.');
  if (!doc.querySelector('meta[property="og:image"]')) add('look', 'Chưa có hình khi chia sẻ liên kết', 'Facebook, Zalo và các ứng dụng nhắn tin có thể chỉ hiện một ô trống.');
  const alt = all('img').filter(i => !i.hasAttribute('alt')); if (alt.length) add('look', `${alt.length} hình chưa có mô tả`, 'Người dùng trình đọc màn hình sẽ không biết đó là hình gì.');
  if (/cdn\.tailwindcss\.com|babel(\.min)?\.js|@babel\/standalone/i.test(html)) add('look', 'Trang tải công cụ chỉ nên dùng lúc làm thử', 'Trang vẫn chạy được nhưng mở chậm hơn.', html.match(/cdn\.tailwindcss\.com|@?babel[\w./-]*\.js/gi));
  return out.sort((a, b) => (a.level === 'fix' ? 0 : 1) - (b.level === 'fix' ? 0 : 1));
}
