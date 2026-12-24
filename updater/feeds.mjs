// RSS/Atom 피드를 읽어 앱이 쓰는 기사 형태로 바꾼다.
import { XMLParser } from 'fast-xml-parser';

const SNIPPET_MAX = 500;

const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0',
  hellip: '\u2026', mdash: '\u2014', ndash: '\u2013', middot: '\u00b7', bull: '\u2022',
  lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201c', rdquo: '\u201d',
  laquo: '\u00ab', raquo: '\u00bb', copy: '\u00a9', reg: '\u00ae', trade: '\u2122',
};

/** HTML 엔티티(&amp; &#8216; &#x2019; …)를 한 번만 문자로 바꾼다. 모르는 이름은 그대로 둔다. */
export function decodeEntities(text) {
  return String(text ?? '').replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (match, body) => {
    if (body[0] === '#') {
      const isHex = body[1] === 'x' || body[1] === 'X';
      const code = isHex ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (!Number.isInteger(code) || code <= 0 || code > 0x10ffff) return match;
      return String.fromCodePoint(code);
    }
    const name = body.toLowerCase();
    return Object.hasOwn(NAMED_ENTITIES, name) ? NAMED_ENTITIES[name] : match;
  });
}

const BLOCK_TAG =
  /<\/?(?:p|div|li|ul|ol|br|hr|h[1-6]|tr|td|th|table|thead|tbody|blockquote|section|article|header|footer|pre|figure|figcaption|dl|dt|dd)\b[^>]*>/gi;

/** HTML에서 글자만 남긴다. 블록 태그 자리는 띄우고, 인라인 태그는 흔적 없이 지운다. */
export function stripHtml(html) {
  const withoutTags = String(html ?? '')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(BLOCK_TAG, ' ')
    .replace(/<\/?[a-zA-Z][^>]*>/g, '');
  return decodeEntities(withoutTags).replace(/\s+/g, ' ').trim();
}

/** 결과 길이가 max를 넘지 않도록 자르고 말줄임표를 붙인다. */
export function truncate(text, max) {
  const chars = Array.from(String(text ?? ''));
  if (chars.length <= max) return chars.join('');
  return `${chars.slice(0, max - 1).join('').trimEnd()}\u2026`;
}

/**
 * 일부 한국어 피드는 문단을 이어 붙이면서 문장 사이 띄어쓰기를 빼먹는다("강화했다.오픈AI는").
 * 한글 뒤의 마침표 바로 다음에 글자가 오면 띄운다. 버전·주소·소수(v1.2, naver.com, 3.5)는 건드리지 않는다.
 */
export function spaceSentences(text) {
  return String(text ?? '').replace(/([가-힣]\.)(?=[가-힣A-Za-z0-9])/g, '$1 ');
}

const CUT_MARK = /\s*\[(?:\u2026|\.{3})\]\s*$/;
const FOOTER_SITE_MAX = 80;

/**
 * 워드프레스 피드는 발췌 끝에 "The post 〈기사 제목〉 appeared first on 〈사이트〉."를 붙이고, 잘린 자리에 "[…]"를 남긴다.
 * 기사 내용이 아니라서 읽는 사람에게도 AI에게도 잡음이므로 지운다.
 * 본문에 우연히 같은 말이 나올 수 있으므로, 그 기사의 제목이 그대로 들어 있고 글의 맨 끝일 때만 꼬리말로 본다.
 */
export function dropFeedFooter(text, title) {
  let body = String(text ?? '');
  const marker = `The post ${title} appeared first on `;
  const at = title ? body.lastIndexOf(marker) : -1;
  if (at !== -1 && body.length - at - marker.length <= FOOTER_SITE_MAX) body = body.slice(0, at).trimEnd();
  return body.replace(CUT_MARK, '\u2026');
}

const NAIVE_DATE = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/;

/**
 * 피드의 날짜를 ISO(UTC) 문자열로 바꾼다.
 * "2026-12-24 15:50:22"처럼 시간대가 없는 날짜는 소스의 시간대(tz, 예: "+09:00")로 해석한다.
 * 그렇게 하지 않으면 실행하는 컴퓨터의 시간대에 따라 결과가 달라진다.
 */
export function parseDate(value, tz) {
  const text = String(value ?? '').trim();
  if (!text) return null;
  const naive = NAIVE_DATE.exec(text);
  const date = naive
    ? new Date(`${naive[1]}-${naive[2]}-${naive[3]}T${naive[4]}:${naive[5]}:${naive[6] ?? '00'}${tz ?? 'Z'}`)
    : new Date(text);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** 추적 파라미터(utm_*)와 # 뒤를 지운 http(s) 주소. 그 밖의 주소(javascript: 등)는 null. */
export function canonicalUrl(url) {
  let parsed;
  try {
    parsed = new URL(String(url ?? '').trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  for (const key of [...parsed.searchParams.keys()]) {
    if (/^utm_/i.test(key)) parsed.searchParams.delete(key);
  }
  parsed.hash = '';
  return parsed.toString();
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  parseTagValue: false, // "2026" 같은 제목이 숫자로 바뀌지 않게 한다
  parseAttributeValue: false,
  trimValues: true,
  processEntities: true,
});

const asArray = (value) => (value == null ? [] : Array.isArray(value) ? value : [value]);

function textOf(node) {
  if (node == null) return '';
  if (Array.isArray(node)) return textOf(node[0]);
  if (typeof node === 'object') return String(node['#text'] ?? '');
  return String(node);
}

function atomLink(entry) {
  const links = asArray(entry.link);
  const pick =
    links.find((link) => typeof link === 'object' && (link['@_rel'] ?? 'alternate') === 'alternate') ?? links[0];
  return typeof pick === 'object' && pick !== null ? pick['@_href'] : pick;
}

/**
 * RSS 2.0 또는 Atom 문서를 기사 목록으로 바꾼다.
 * 제목이나 주소가 없는 항목은 건너뛴다. RSS/Atom이 아니면 오류를 던진다
 * (접속 제한 때 오는 HTML 오류 페이지를 "기사 0건"으로 착각하지 않기 위해서다).
 */
export function parseFeed(xml, source) {
  let doc;
  try {
    doc = parser.parse(xml);
  } catch (err) {
    throw new Error(`RSS/Atom 형식이 아님 (${err.message})`);
  }

  let entries;
  if (doc?.rss !== undefined) {
    entries = asArray(doc.rss?.channel?.item).map((item) => ({
      title: textOf(item.title),
      link: textOf(item.link),
      date: textOf(item.pubDate) || textOf(item['dc:date']),
      body: textOf(item.description) || textOf(item['content:encoded']),
    }));
  } else if (doc?.feed !== undefined) {
    entries = asArray(doc.feed?.entry).map((entry) => ({
      title: textOf(entry.title),
      link: atomLink(entry),
      date: textOf(entry.published) || textOf(entry.updated),
      body: textOf(entry.summary) || textOf(entry.content),
    }));
  } else {
    throw new Error('RSS/Atom 형식이 아님');
  }

  const items = [];
  for (const entry of entries) {
    const title = stripHtml(entry.title);
    const url = canonicalUrl(decodeEntities(entry.link));
    if (!title || !url) continue;
    items.push({
      title,
      url,
      publishedAt: parseDate(entry.date, source.tz),
      snippet: truncate(spaceSentences(dropFeedFooter(stripHtml(entry.body), title)), SNIPPET_MAX),
      source: source.name,
      sourceId: source.id,
      lang: source.lang,
      focus: source.focus,
    });
  }
  return items;
}
