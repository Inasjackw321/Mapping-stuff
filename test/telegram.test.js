import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseChannelPage } from '../src/telegram.js';

// Trimmed copy of the structure telegram.dog/s/<channel> serves.
const PAGE = `
<html><head><link rel="prev" href="/s/shin_persian?before=13565"></head><body>
<div class="tgme_widget_message_wrap js-widget_message_wrap"><div class="tgme_widget_message text_not_supported_wrap js-widget_message" data-post="shin_persian/13565">
  <div class="tgme_widget_message_bubble">
    <div class="tgme_widget_message_text js-message_text" dir="auto"><b>Shin ✓</b>  <code>@hey_itsmyturn</code><br/><br/>21:45 local | 1815Z<br/>Intense jet activity over Kuhestak &amp; Jask.<br/>Hormozgan Province, Iran<br/><br/><a href="https://fromiran.sh1n.org/incidents/x">https://fromiran.sh1n.org/incidents/x</a><br/><br/><blockquote>ترجمه خودکار فارسی<br/><br/>فعالیت شدید جنگنده‌ها</blockquote></div>
    <div class="tgme_widget_message_footer compact js-message_footer"><span class="tgme_widget_message_meta"><a class="tgme_widget_message_date" href="https://t.me/shin_persian/13565"><time datetime="2026-12-07T18:20:34+00:00" class="time">18:20</time></a></span></div>
  </div>
</div></div>
<div class="tgme_widget_message_wrap js-widget_message_wrap"><div class="tgme_widget_message js-widget_message" data-post="shin_persian/13566">
  <div class="tgme_widget_message_bubble">
    <a class="tgme_widget_message_reply user-color-default" href="https://t.me/shin_persian/13477">
      <div class="tgme_widget_message_author accent_color"><span class="tgme_widget_message_author_name" dir="auto">Shin | شین</span></div>
      <div class="tgme_widget_message_text js-message_reply_text" dir="auto">Shin ✓  @hey_itsmyturn  RECAP from Jask: 10:50 (0720Z): Explosion heard…</div>
    </a>
    <div class="tgme_widget_message_text js-message_text" dir="auto"><b>Shin ✓</b>  <code>@hey_itsmyturn</code><br/><br/>Explosion in Jask @ 0720Z <br/><br/>Hormozgan Province, Iran</div>
    <div class="tgme_widget_message_footer compact js-message_footer"><a class="tgme_widget_message_date" href="https://t.me/shin_persian/13566"><time datetime="2026-12-07T18:32:07+00:00" class="time">18:32</time></a></div>
  </div>
</div></div>
<div class="tgme_widget_message_wrap js-widget_message_wrap"><div class="tgme_widget_message js-widget_message" data-post="shin_persian/13567">
  <div class="tgme_widget_message_bubble">
    <a class="tgme_widget_message_photo_wrap" href="https://t.me/shin_persian/13567"><div class="tgme_widget_message_photo"></div></a>
    <div class="tgme_widget_message_footer compact js-message_footer"><a class="tgme_widget_message_date" href="https://t.me/shin_persian/13567"><time datetime="2026-12-07T18:40:00+00:00" class="time">18:40</time></a></div>
  </div>
</div></div>
</body></html>`;

test('parseChannelPage reads each post’s id, time, link and text', () => {
  const { messages } = parseChannelPage(PAGE, { channel: 'shin_persian', linkBase: 'https://telegram.dog' });
  const first = messages.find((m) => m.id === 13565);
  assert.equal(first.postedAt, '2026-12-07T18:20:34+00:00');
  assert.equal(first.url, 'https://telegram.dog/shin_persian/13565');
  assert.match(first.text, /^Shin ✓  @hey_itsmyturn\n\n21:45 local \| 1815Z\nIntense jet activity over Kuhestak & Jask\.\nHormozgan Province, Iran/);
  assert.match(first.text, /ترجمه خودکار فارسی/);
});

test('parseChannelPage takes a reply’s own text, not the quoted parent preview', () => {
  const { messages } = parseChannelPage(PAGE, { channel: 'shin_persian' });
  const reply = messages.find((m) => m.id === 13566);
  assert.match(reply.text, /Explosion in Jask @ 0720Z/);
  assert.doesNotMatch(reply.text, /RECAP/);
});

test('parseChannelPage skips posts with no text', () => {
  const { messages } = parseChannelPage(PAGE, { channel: 'shin_persian' });
  assert.deepEqual(messages.map((m) => m.id).sort(), [13565, 13566]);
});

test('parseChannelPage returns the cursor for the next older page', () => {
  assert.equal(parseChannelPage(PAGE, { channel: 'shin_persian' }).before, 13565);
  assert.equal(parseChannelPage('<html></html>', { channel: 'shin_persian' }).before, null);
});
