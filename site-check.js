// Reads an HTML file as text and reports what is likely to break once it is online. Nothing in the file is run.
export function check(html, doc) {
  const out = [], add = (level, title, text, found) => out.push({ level, title, text, found: [...new Set(found || [])].slice(0, 5) });
  const scripts = [...doc.querySelectorAll('script:not([src])')].map(s => s.textContent).join('\n');
  const all = s => [...doc.querySelectorAll(s)], cut = s => (s || '').replace(/\s+/g, ' ').trim().slice(0, 70);
  if (!/<(!doctype|html|body|head|div|main|section|p|h1)\b/i.test(html)) return [{ level: 'fix', title: 'This does not look like a web page', text: 'Ask Claude to give you the finished page as one HTML file, then try again.', found: [] }];
  if (/^\s*(import\s.+from\s|export\s+default\s)/m.test(html) && !/<html/i.test(html)) return [{ level: 'fix', title: 'This is a React component, not a finished page', text: 'A browser cannot open it directly. Ask Claude for a single HTML file, or have the project built first. Then check that file here.', found: [] }];
  const keys = html.match(/\b(sk-ant-[\w-]{12,}|sk-(?:proj-|live_)?[A-Za-z0-9_]{20,}|sk_live_\w{12,}|ghp_\w{20,}|AKIA[0-9A-Z]{16})/g);
  if (keys) add('fix', 'A secret key is written in the page', 'Anyone who opens the page can read it and may spend your money. Cancel this key with the service that issued it, and keep the new one out of the page.', keys.map(k => k.slice(0, 7) + '… (hidden)'));
  if (/window\.(storage|claude)\b/.test(scripts)) add('fix', 'It uses features that exist only inside Claude', 'Saving data or asking Claude from the page will stop working elsewhere. That part needs a replacement.', scripts.match(/window\.(?:storage|claude)[\w.]*/g));
  const forms = all('form').filter(f => { const a = f.getAttribute('action'); return !a || a === '#'; });
  if (forms.length) {
    const sends = /\bfetch\s*\(|XMLHttpRequest|sendBeacon|emailjs/i.test(scripts);
    add(sends ? 'look' : 'fix', sends ? 'Test your form with a real message' : 'Your form does not seem to send anywhere', sends ? 'The page has code that sends data, but I cannot tell where it ends up. Send yourself a test after it goes live.' : 'I found no address for it to send to. Visitors may see a thank-you message while you receive nothing.', forms.map(f => cut(f.querySelector('button,[type=submit]')?.textContent) || 'form without a button label'));
  }
  const local = []; for (const e of all('img[src],script[src],link[rel~=stylesheet][href],video[src],source[src]')) { const u = e.getAttribute('src') || e.getAttribute('href'); if (u && !/^(https?:|\/\/|data:|blob:)/i.test(u)) local.push(u); }
  if (local.length) add('fix', 'It needs other files next to it', 'Upload these together with the page, in the same folders, or they will be missing.', local);
  if (/(src|href)\s*=\s*["']?(file:|[A-Z]:\\|blob:|https?:\/\/(localhost|127\.0\.0\.1))/i.test(html)) add('fix', 'It points to something on your own computer', 'Visitors cannot reach those files. Upload them and change the address.', html.match(/(?:file:|blob:|https?:\/\/(?:localhost|127\.0\.0\.1))[^"'\s>]*/gi));
  const dead = all('a').filter(a => { const h = a.getAttribute('href'); return !h || h === '#' || /^javascript:/i.test(h); }).filter(a => !a.hasAttribute('onclick') && !a.id);
  if (dead.length) add('look', dead.length === 1 ? '1 link goes nowhere' : dead.length + ' links go nowhere', 'Give them a real address, or remove them. A few may be handled by code, so click each one.', dead.map(a => cut(a.textContent) || 'link without text'));
  const miss = all('a[href^="#"]').map(a => a.getAttribute('href').slice(1)).filter(h => h && h !== 'top' && !doc.getElementById(h) && !all('[name]').some(e => e.getAttribute('name') === h));
  if (miss.length) add('look', 'Some menu links point to a section that is missing', 'Clicking them does nothing.', miss.map(h => '#' + h));
  // Keep text from neighbouring blocks apart, so that words do not run together.
  const parts = [], walk = n => { for (const c of n.childNodes) { if (c.nodeType === 3) parts.push(c.data); else if (c.nodeType === 1 && !/^(script|style|template)$/i.test(c.tagName)) { const block = !/^(a|b|i|em|strong|span|small|u|mark|code)$/i.test(c.tagName); if (block) parts.push('\n'); walk(c); if (block) parts.push('\n'); } } };
  if (doc.body) walk(doc.body);
  const visible = parts.join('');
  const fake = [...(visible.match(/\bYour (?:Company|Business)(?: Name)?\b/g) || []), ...(visible.match(/lorem ipsum|\[[^\]\n]{3,30}\]|\(?555\)?[ -]?\d{3}[ -]?\d{4}|\(\d{3}\) 555-\d{4}/gi) || []), ...(html.match(/[\w.+-]+@(?:example|yourdomain|yourcompany|email)\.com/gi) || [])];
  if (fake.length) add('look', 'There may be placeholder text left', 'Replace anything here that is not really yours.', fake.map(cut));
  if (!/width\s*=\s*device-width/i.test(doc.querySelector('meta[name=viewport]')?.getAttribute('content') || '')) add('fix', 'It is not set up for phones', 'Without one line in the page head, phones shrink the whole page. Ask Claude to add a viewport tag.');
  if (!cut(doc.title) || /^(document|untitled|website)$/i.test(cut(doc.title))) add('fix', 'The page has no real title', 'The title shows in the browser tab and in Google results.');
  if (!cut(doc.querySelector('meta[name=description]')?.getAttribute('content'))) add('look', 'There is no description for Google', 'One or two sentences about what you do can show under your link in search results.');
  if (!doc.querySelector('meta[property="og:image"]')) add('look', 'No picture when someone shares your link', 'Facebook, LinkedIn and chat apps may show a plain box.');
  const alt = all('img').filter(i => !i.hasAttribute('alt')); if (alt.length) add('look', `${alt.length} picture${alt.length > 1 ? 's have' : ' has'} no description`, 'People using a screen reader will not know what is there.');
  if (/cdn\.tailwindcss\.com|babel(\.min)?\.js|@babel\/standalone/i.test(html)) add('look', 'It loads tools meant for building, not for a live site', 'It should still work, but the page opens more slowly.', html.match(/cdn\.tailwindcss\.com|@?babel[\w./-]*\.js/gi));
  return out.sort((a, b) => (a.level === 'fix' ? 0 : 1) - (b.level === 'fix' ? 0 : 1));
}
