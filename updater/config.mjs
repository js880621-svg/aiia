// 뉴스를 가져오는 RSS/Atom 피드 목록. 2026-12-24에 접속과 형식을 확인한 주소들이다.
//
// - tz:    날짜에 시간대가 없는 피드의 시간대 (예: "2026-12-24 15:50:22"는 한국 시각)
// - focus: 'ai'      → AI 전문 피드. 모든 기사가 후보가 된다.
//          'general' → 일반 기술 피드. AI 관련 기사만 후보가 된다.
//
// 피드를 더하거나 빼려면 이 목록만 고치면 된다.

export const FEEDS = [
  { id: 'aitimes', name: 'AI타임스', url: 'https://www.aitimes.com/rss/allArticle.xml', lang: 'ko', tz: '+09:00', focus: 'ai' },
  { id: 'aitimeskr', name: '인공지능신문', url: 'https://www.aitimes.kr/rss/allArticle.xml', lang: 'ko', tz: '+09:00', focus: 'ai' },
  { id: 'geeknews', name: 'GeekNews', url: 'https://news.hada.io/rss/news', lang: 'ko', focus: 'general' },
  { id: 'openai', name: 'OpenAI', url: 'https://openai.com/news/rss.xml', lang: 'en', focus: 'ai' },
  { id: 'googleai', name: 'Google AI', url: 'https://blog.google/technology/ai/rss/', lang: 'en', focus: 'ai' },
  { id: 'deepmind', name: 'Google DeepMind', url: 'https://deepmind.google/blog/rss.xml', lang: 'en', focus: 'ai' },
  { id: 'huggingface', name: 'Hugging Face', url: 'https://huggingface.co/blog/feed.xml', lang: 'en', focus: 'ai' },
  { id: 'githubblog', name: 'GitHub Blog', url: 'https://github.blog/ai-and-ml/feed/', lang: 'en', focus: 'ai' },
  { id: 'techcrunch', name: 'TechCrunch', url: 'https://techcrunch.com/category/artificial-intelligence/feed/', lang: 'en', focus: 'ai' },
  { id: 'theverge', name: 'The Verge', url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml', lang: 'en', focus: 'ai' },
  { id: 'arstechnica', name: 'Ars Technica', url: 'https://arstechnica.com/ai/feed/', lang: 'en', focus: 'ai' },
  { id: 'thedecoder', name: 'The Decoder', url: 'https://the-decoder.com/feed/', lang: 'en', focus: 'ai' },
  { id: 'mittr', name: 'MIT Technology Review', url: 'https://www.technologyreview.com/topic/artificial-intelligence/feed', lang: 'en', focus: 'general' },
  { id: 'simonw', name: 'Simon Willison', url: 'https://simonwillison.net/atom/everything/', lang: 'en', focus: 'general' },
];
