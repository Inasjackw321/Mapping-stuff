// Reads a public Telegram channel through its web preview
// (https://telegram.dog/s/<channel>, the same page t.me/s/<channel> serves).

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, code) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[code.toLowerCase()] ?? m;
  });
}

function htmlToText(html) {
  return decodeEntities(
    html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/?blockquote[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function parseChannelPage(html, { channel, linkBase = 'https://telegram.dog' } = {}) {
  const messages = [];
  const blocks = html.split(/<div class="tgme_widget_message_wrap\b/).slice(1);
  for (const block of blocks) {
    const post = block.match(/data-post="([^"/]+)\/(\d+)"/);
    if (!post) continue;
    // A reply carries a preview of the parent post; drop it before reading.
    const own = block.replace(/<a class="tgme_widget_message_reply[\s\S]*?<\/a>/, '');
    const body = own.match(/<div class="tgme_widget_message_text js-message_text"[^>]*>([\s\S]*?)<\/div>/);
    const time = own.match(/<time datetime="([^"]+)"/);
    if (!body || !time) continue;
    const text = htmlToText(body[1]);
    if (!text) continue;
    const id = parseInt(post[2], 10);
    messages.push({ id, postedAt: time[1], text, url: `${linkBase}/${channel || post[1]}/${id}` });
  }
  const prev = html.match(/rel="prev" href="[^"]*[?&]before=(\d+)"/);
  return { messages, before: prev ? parseInt(prev[1], 10) : null };
}

// Fetch one page of the channel, newest first. `before` pages back in time.
// Tries each mirror in turn so one being blocked or down isn't fatal.
export function makeFetcher({ channel, mirrors = ['https://telegram.dog', 'https://t.me'], linkBase = mirrors[0], timeoutMs = 15000 } = {}) {
  return async function fetchPage(before = null) {
    let lastError;
    for (const base of mirrors) {
      const url = `${base}/s/${channel}${before ? `?before=${before}` : ''}`;
      try {
        const res = await fetch(url, {
          headers: { 'user-agent': 'Mozilla/5.0 (compatible; iran-reports-map/0.1)', accept: 'text/html' },
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!res.ok) throw new Error(`${url} answered ${res.status}`);
        const page = parseChannelPage(await res.text(), { channel, linkBase });
        if (!page.messages.length && !before) throw new Error(`${url} had no posts`);
        return page;
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError;
  };
}
