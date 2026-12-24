import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeEntities,
  stripHtml,
  truncate,
  spaceSentences,
  parseDate,
  canonicalUrl,
  parseFeed,
} from '../updater/feeds.mjs';

const AITIMES = { id: 'aitimes', name: 'AI타임스', lang: 'ko', tz: '+09:00', focus: 'ai' };
const TECHCRUNCH = { id: 'techcrunch', name: 'TechCrunch', lang: 'en', focus: 'ai' };
const GEEKNEWS = { id: 'geeknews', name: 'GeekNews', lang: 'ko', focus: 'general' };
const SIMONW = { id: 'simonw', name: 'Simon Willison', lang: 'en', focus: 'general' };
const HF = { id: 'huggingface', name: 'Hugging Face', lang: 'en', focus: 'ai' };

// ---------- parseDate ----------

test('parseDate: 시간대가 없는 날짜는 소스의 시간대로 해석한다', () => {
  assert.equal(parseDate('2026-12-24 15:50:22', '+09:00'), '2026-12-24T06:50:22.000Z');
});

test('parseDate: 시간대도 소스 설정도 없으면 UTC로 본다', () => {
  assert.equal(parseDate('2026-12-24 15:50:22'), '2026-12-24T15:50:22.000Z');
});

test('parseDate: RFC 822 날짜를 ISO로 바꾼다', () => {
  assert.equal(parseDate('Wed, 23 Dec 2026 22:19:38 +0000'), '2026-12-23T22:19:38.000Z');
});

test('parseDate: 오프셋이 붙은 ISO 날짜는 소스 시간대를 무시한다', () => {
  assert.equal(parseDate('2026-12-24T14:41:09+09:00', '-05:00'), '2026-12-24T05:41:09.000Z');
});

test('parseDate: 해석할 수 없으면 null', () => {
  assert.equal(parseDate('not a date'), null);
  assert.equal(parseDate(''), null);
  assert.equal(parseDate(undefined), null);
});

// ---------- 텍스트 정리 ----------

test('decodeEntities: 이름·10진·16진 엔티티를 문자로 바꾼다', () => {
  assert.equal(decodeEntities('&#8216;A&#8217; &amp; &#x2019;B&hellip; &lt;c&gt;'), '\u2018A\u2019 & \u2019B\u2026 <c>');
});

test('stripHtml: 태그와 script/style 내용을 지우고 글자만 남긴다', () => {
  assert.equal(
    stripHtml('<p>Hello <b>world</b></p><script>alert(1)</script><style>p{color:red}</style>'),
    'Hello world',
  );
});

test('stripHtml: 블록 태그는 띄어 쓰고 인라인 태그는 붙여 쓴다', () => {
  assert.equal(
    stripHtml('<ul><li>Neon은 <strong>요청 범위</strong>를 지켰음</li><li>완료율 상승</li></ul>'),
    'Neon은 요청 범위를 지켰음 완료율 상승',
  );
});

test('stripHtml: 엔티티를 풀고 공백을 하나로 줄인다', () => {
  assert.equal(stripHtml('more\n\n [&#8230;]  a&nbsp;b &amp; c'), 'more […] a b & c');
});

test('truncate: 길면 잘라서 말줄임표를 붙이고 전체 길이는 한도를 넘지 않는다', () => {
  assert.equal(truncate('가나다라마', 4), '가나다…');
});

test('truncate: 한도 이내면 그대로 둔다', () => {
  assert.equal(truncate('abc', 5), 'abc');
});

test('truncate: 잘린 끝의 공백은 지운다', () => {
  assert.equal(truncate('ab cdef', 4), 'ab…');
});

test('spaceSentences: 한국어 문장이 마침표 뒤에 붙어 있으면 띄운다', () => {
  assert.equal(
    spaceSentences('연동도 강화했다.오픈AI는 22일(현지시간) 발표했다.2026년에도 이어진다.'),
    '연동도 강화했다. 오픈AI는 22일(현지시간) 발표했다. 2026년에도 이어진다.',
  );
});

test('spaceSentences: 버전·주소·소수·말줄임표의 점은 건드리지 않는다', () => {
  const text = 'GPT-6.3은 v1.2.3과 naver.com에서 3.5배 빨라졌다...정말이다';
  assert.equal(spaceSentences(text), text);
});

// ---------- canonicalUrl ----------

test('canonicalUrl: utm 추적 파라미터와 # 뒤를 지운다', () => {
  assert.equal(
    canonicalUrl('https://news.hada.io/topic?id=39614&utm_source=geeknews&utm_medium=rss&utm_campaign=news'),
    'https://news.hada.io/topic?id=39614',
  );
  assert.equal(canonicalUrl('https://example.com/a/?utm_source=x#frag'), 'https://example.com/a/');
});

test('canonicalUrl: 앞뒤 공백을 지운다', () => {
  assert.equal(canonicalUrl('  https://example.com/x  '), 'https://example.com/x');
});

test('canonicalUrl: http(s)가 아니면 null', () => {
  assert.equal(canonicalUrl('javascript:alert(1)'), null);
  assert.equal(canonicalUrl('/relative/path'), null);
  assert.equal(canonicalUrl(''), null);
  assert.equal(canonicalUrl(undefined), null);
});

// ---------- parseFeed ----------

test('parseFeed: RSS 2.0 (CDATA 설명, 시간대 없는 한국 시각)', () => {
  const xml = `<?xml version="1.0" encoding="utf-8" ?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
<title>AI타임스</title>
<link>https://www.aitimes.com</link>
<item>
  <title>테슬라, 첫 '사이버캡' 개인 고객에 인도</title>
  <link>https://www.aitimes.com/news/articleView.html?idxno=218846</link>
  <description><![CDATA[테슬라가 운전대와 페달이 없는 전기차를 처음으로 개인 고객에게 인도했다.]]></description>
  <author><![CDATA[박찬 기자]]></author>
  <pubDate>2026-12-24 15:50:22</pubDate>
</item>
<item>
  <title>두 번째 기사</title>
  <link>https://www.aitimes.com/news/articleView.html?idxno=218845</link>
  <description><![CDATA[두 번째 설명.]]></description>
  <pubDate>2026-12-24 14:00:00</pubDate>
</item>
</channel>
</rss>`;
  assert.deepEqual(parseFeed(xml, AITIMES), [
    {
      title: "테슬라, 첫 '사이버캡' 개인 고객에 인도",
      url: 'https://www.aitimes.com/news/articleView.html?idxno=218846',
      publishedAt: '2026-12-24T06:50:22.000Z',
      snippet: '테슬라가 운전대와 페달이 없는 전기차를 처음으로 개인 고객에게 인도했다.',
      source: 'AI타임스',
      sourceId: 'aitimes',
      lang: 'ko',
      focus: 'ai',
    },
    {
      title: '두 번째 기사',
      url: 'https://www.aitimes.com/news/articleView.html?idxno=218845',
      publishedAt: '2026-12-24T05:00:00.000Z',
      snippet: '두 번째 설명.',
      source: 'AI타임스',
      sourceId: 'aitimes',
      lang: 'ko',
      focus: 'ai',
    },
  ]);
});

test('parseFeed: RSS 제목의 숫자 엔티티를 풀고 RFC 822 날짜를 읽는다', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
<title>AI News | TechCrunch</title>
<link>https://techcrunch.com/category/artificial-intelligence/</link>
<item>
  <title>Sam Altman says AI safety &#8216;requires the attention&#8217; of government</title>
  <link>https://techcrunch.com/2026/12/23/sam-altman-proposes-a-new-federal-agency/</link>
  <dc:creator><![CDATA[Amanda Silberling]]></dc:creator>
  <pubDate>Wed, 23 Dec 2026 22:19:38 +0000</pubDate>
  <category><![CDATA[AI]]></category>
  <category><![CDATA[sam altman]]></category>
  <guid isPermaLink="false">https://techcrunch.com/?p=3203388</guid>
  <description><![CDATA["Models are now smarter than people in some important ways," Altman wrote in a post on X.]]></description>
</item>
</channel></rss>`;
  assert.deepEqual(parseFeed(xml, TECHCRUNCH), [
    {
      title: 'Sam Altman says AI safety \u2018requires the attention\u2019 of government',
      url: 'https://techcrunch.com/2026/12/23/sam-altman-proposes-a-new-federal-agency/',
      publishedAt: '2026-12-23T22:19:38.000Z',
      snippet: '"Models are now smarter than people in some important ways," Altman wrote in a post on X.',
      source: 'TechCrunch',
      sourceId: 'techcrunch',
      lang: 'en',
      focus: 'ai',
    },
  ]);
});

test('parseFeed: Atom (CDATA 제목, 추적 파라미터가 붙은 링크, HTML 본문)', () => {
  const xml = `<?xml version='1.0' encoding='UTF-8'?>
<feed xmlns='http://www.w3.org/2005/Atom'>
<title>GeekNews - 개발/기술/스타트업 뉴스 서비스</title>
<link rel='alternate' type='text/html' href='https://news.hada.io' />
<entry>
  <title><![CDATA[Neon vs Opus: 벤치마크로는 알 수 없는 차이를 측정해 봤다]]></title>
  <link rel='alternate' type='text/html' href='https://news.hada.io/topic?id=39614&amp;utm_source=geeknews&amp;utm_medium=rss&amp;utm_campaign=news' />
  <id>https://news.hada.io/topic?id=39614</id>
  <updated>2026-12-24T14:41:09+09:00</updated>
  <published>2026-12-24T14:41:09+09:00</published>
  <author><name>neo</name><uri>https://news.hada.io/user/neo</uri></author>
  <content type='html' xml:lang='ko'><![CDATA[<div><ul><li>Devin의 실제 세션에서 Neon은 <strong>요청 범위</strong>를 더 잘 지켰음</li><li>작업 완료율은 4.8% 상승</li></ul></div>]]></content>
</entry>
</feed>`;
  assert.deepEqual(parseFeed(xml, GEEKNEWS), [
    {
      title: 'Neon vs Opus: 벤치마크로는 알 수 없는 차이를 측정해 봤다',
      url: 'https://news.hada.io/topic?id=39614',
      publishedAt: '2026-12-24T05:41:09.000Z',
      snippet: 'Devin의 실제 세션에서 Neon은 요청 범위를 더 잘 지켰음 작업 완료율은 4.8% 상승',
      source: 'GeekNews',
      sourceId: 'geeknews',
      lang: 'ko',
      focus: 'general',
    },
  ]);
});

test('parseFeed: Atom 링크가 여러 개면 alternate를 고르고, 이스케이프된 HTML 요약을 글자로 바꾼다', () => {
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<feed xml:lang="en-us" xmlns="http://www.w3.org/2005/Atom"><title>Simon Willison's Weblog</title><link href="http://simonwillison.net/" rel="alternate"/><link href="http://simonwillison.net/atom/everything/" rel="self"/>
<entry><title>Datasette Edit</title><link href="https://simonwillison.net/atom/self-link" rel="self"/><link href="https://simonwillison.net/2026/Dec/23/datasette-edit/" rel="alternate"/><published>2026-12-23T23:55:15+00:00</published><updated>2026-12-23T23:55:15+00:00</updated><id>https://simonwillison.net/2026/Dec/23/datasette-edit/</id><summary type="html">&lt;p&gt;&lt;strong&gt;&lt;a href="https://datasette.io/"&gt;Datasette Edit&lt;/a&gt;&lt;/strong&gt;&lt;/p&gt; A new way to clean SQLite files &amp;amp; more.</summary></entry></feed>`;
  assert.deepEqual(parseFeed(xml, SIMONW), [
    {
      title: 'Datasette Edit',
      url: 'https://simonwillison.net/2026/Dec/23/datasette-edit/',
      publishedAt: '2026-12-23T23:55:15.000Z',
      snippet: 'Datasette Edit A new way to clean SQLite files & more.',
      source: 'Simon Willison',
      sourceId: 'simonw',
      lang: 'en',
      focus: 'general',
    },
  ]);
});

test('parseFeed: 기사가 하나뿐이고 설명이 없어도 읽는다', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Hugging Face - Blog</title>
<item>
 <title>Up to 4.5x faster LFM3 on laptops</title>
 <pubDate>Mon, 21 Dec 2026 18:12:39 GMT</pubDate>
 <link>https://huggingface.co/blog/LiquidAI/lfm3-dflash2</link>
 <guid isPermaLink="false">https://huggingface.co/blog/LiquidAI/lfm3-dflash2</guid>
</item>
</channel></rss>`;
  assert.deepEqual(parseFeed(xml, HF), [
    {
      title: 'Up to 4.5x faster LFM3 on laptops',
      url: 'https://huggingface.co/blog/LiquidAI/lfm3-dflash2',
      publishedAt: '2026-12-21T18:12:39.000Z',
      snippet: '',
      source: 'Hugging Face',
      sourceId: 'huggingface',
      lang: 'en',
      focus: 'ai',
    },
  ]);
});

test('parseFeed: 링크가 없는 기사는 건너뛴다', () => {
  const xml = `<rss version="2.0"><channel><title>t</title>
<item><title>링크 없음</title><pubDate>Mon, 21 Dec 2026 18:12:39 GMT</pubDate></item>
<item><title>링크 있음</title><link>https://example.com/ok</link><pubDate>Mon, 21 Dec 2026 18:12:39 GMT</pubDate></item>
</channel></rss>`;
  assert.deepEqual(parseFeed(xml, HF).map((i) => i.title), ['링크 있음']);
});

test('parseFeed: 숫자로만 된 제목도 문자열로 유지한다', () => {
  const xml = `<rss version="2.0"><channel><title>t</title>
<item><title>2026</title><link>https://example.com/2026</link><pubDate>Mon, 21 Dec 2026 18:12:39 GMT</pubDate></item>
</channel></rss>`;
  assert.deepEqual(parseFeed(xml, HF).map((i) => i.title), ['2026']);
});

test('parseFeed: 기사가 없는 정상 피드는 빈 배열', () => {
  assert.deepEqual(parseFeed('<rss version="2.0"><channel><title>Empty</title></channel></rss>', HF), []);
});

test('parseFeed: RSS도 Atom도 아니면(예: 오류 HTML 페이지) 오류를 던진다', () => {
  const html = '<!DOCTYPE html><html><head><title>429 Too Many Requests</title></head><body><h1>Too Many Requests</h1></body></html>';
  assert.throws(() => parseFeed(html, HF), /RSS\/Atom/);
});

test('parseFeed: 발췌에서 붙어 버린 한국어 문장을 띄운다', () => {
  const xml = `<rss version="2.0"><channel><title>t</title>
<item><title>제목</title><link>https://example.com/a</link><description><![CDATA[첫 문장이다.둘째 문장이다.]]></description><pubDate>2026-12-24 10:00:00</pubDate></item>
</channel></rss>`;
  assert.equal(parseFeed(xml, AITIMES)[0].snippet, '첫 문장이다. 둘째 문장이다.');
});

test('parseFeed: 워드프레스 피드가 발췌 끝에 붙이는 "The post … appeared first on …" 꼬리말을 지운다', () => {
  const xml = `<rss version="2.0"><channel><title>t</title>
<item><title>MYSC, 나주 에너지 스타트업 육성</title><link>https://example.com/a</link><description><![CDATA[<p>기업 8개사를 선정했다. 나주시와 전남테 [&#8230;]</p>
<p>The post <a href="https://example.com/a">MYSC, 나주 에너지 스타트업 육성</a> appeared first on <a href="https://example.com">벤처스퀘어</a>.</p>]]></description><pubDate>2026-12-24 10:00:00</pubDate></item>
</channel></rss>`;
  assert.equal(parseFeed(xml, AITIMES)[0].snippet, '기업 8개사를 선정했다. 나주시와 전남테…');
});

test('parseFeed: 꼬리말이 아닌 본문 속 "The post"는 그대로 둔다', () => {
  const xml = `<rss version="2.0"><channel><title>t</title>
<item><title>Title</title><link>https://example.com/b</link><description>The post office now sorts mail with AI. It appeared first on TV.</description><pubDate>2026-12-24 10:00:00</pubDate></item>
<item><title>Title 2</title><link>https://example.com/c</link><description>A study of how readers react. The post was shared widely.</description><pubDate>2026-12-24 10:00:00</pubDate></item>
<item><title>Why</title><link>https://example.com/d</link><description>The post Why appeared first on our old blog in 2019, long before the current site existed, and it has been revised many times since then. Here is the update.</description><pubDate>2026-12-24 10:00:00</pubDate></item>
</channel></rss>`;
  const items = parseFeed(xml, AITIMES);
  assert.equal(items[0].snippet, 'The post office now sorts mail with AI. It appeared first on TV.');
  assert.equal(items[1].snippet, 'A study of how readers react. The post was shared widely.');
  // 제목까지 같아도 글의 맨 끝이 아니면 본문이다
  assert.match(items[2].snippet, /^The post Why appeared first on our old blog/);
});
