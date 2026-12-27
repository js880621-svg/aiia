// 뉴스를 가져오는 RSS/Atom 피드 목록. 2026-12-24에 접속과 형식을 확인한 주소들이다.
//
// - tz:    날짜에 시간대가 없는 피드의 시간대 (예: "2026-12-24 15:50:22"는 한국 시각)
// - focus: 'ai'      → AI 전문 피드. 모든 기사가 후보가 된다.
//          'general' → 일반 기술·경제 피드. AI 관련 기사만 후보가 된다.
// - pools: 기사가 어느 탭의 후보가 되는가.
//          'world' → 해외 뉴스(세계 AI 소식), 'kr' → 국내 뉴스(한국에서의 AI 활용과 영향)
//
// 피드를 더하거나 빼려면 이 목록만 고치면 된다.

export const FEEDS = [
  // 세계 AI 소식 (영어)
  { id: 'openai', name: 'OpenAI', url: 'https://openai.com/news/rss.xml', lang: 'en', focus: 'ai', pools: ['world'] },
  { id: 'googleai', name: 'Google AI', url: 'https://blog.google/technology/ai/rss/', lang: 'en', focus: 'ai', pools: ['world'] },
  { id: 'deepmind', name: 'Google DeepMind', url: 'https://deepmind.google/blog/rss.xml', lang: 'en', focus: 'ai', pools: ['world'] },
  { id: 'huggingface', name: 'Hugging Face', url: 'https://huggingface.co/blog/feed.xml', lang: 'en', focus: 'ai', pools: ['world'] },
  { id: 'githubblog', name: 'GitHub Blog', url: 'https://github.blog/ai-and-ml/feed/', lang: 'en', focus: 'ai', pools: ['world'] },
  { id: 'techcrunch', name: 'TechCrunch', url: 'https://techcrunch.com/category/artificial-intelligence/feed/', lang: 'en', focus: 'ai', pools: ['world'] },
  { id: 'theverge', name: 'The Verge', url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml', lang: 'en', focus: 'ai', pools: ['world'] },
  { id: 'arstechnica', name: 'Ars Technica', url: 'https://arstechnica.com/ai/feed/', lang: 'en', focus: 'ai', pools: ['world'] },
  { id: 'thedecoder', name: 'The Decoder', url: 'https://the-decoder.com/feed/', lang: 'en', focus: 'ai', pools: ['world'] },
  { id: 'mittr', name: 'MIT Technology Review', url: 'https://www.technologyreview.com/topic/artificial-intelligence/feed', lang: 'en', focus: 'general', pools: ['world'] },
  { id: 'simonw', name: 'Simon Willison', url: 'https://simonwillison.net/atom/everything/', lang: 'en', focus: 'general', pools: ['world'] },

  // 한국어 AI 전문 매체: 세계 소식도, 국내 소식도 다룬다
  { id: 'aitimes', name: 'AI타임스', url: 'https://www.aitimes.com/rss/allArticle.xml', lang: 'ko', tz: '+09:00', focus: 'ai', pools: ['world', 'kr'] },
  { id: 'aitimeskr', name: '인공지능신문', url: 'https://www.aitimes.kr/rss/allArticle.xml', lang: 'ko', tz: '+09:00', focus: 'ai', pools: ['world', 'kr'] },
  { id: 'geeknews', name: 'GeekNews', url: 'https://news.hada.io/rss/news', lang: 'ko', focus: 'general', pools: ['world'] },

  // 국내 소식 (한국에서 AI가 어떻게 쓰이고 어떤 영향을 주는지)
  { id: 'newstheai', name: '더에이아이', url: 'https://www.newstheai.com/rss/allArticle.xml', lang: 'ko', tz: '+09:00', focus: 'ai', pools: ['kr'] },
  { id: 'aipost', name: 'AI포스트', url: 'https://www.aipostkorea.com/rss/allArticle.xml', lang: 'ko', tz: '+09:00', focus: 'ai', pools: ['kr'] },
  { id: 'aimatters', name: 'AI매터스', url: 'https://aimatters.co.kr/feed/', lang: 'ko', focus: 'ai', pools: ['kr'] },
  { id: 'etnews', name: '전자신문', url: 'https://rss.etnews.com/04.xml', lang: 'ko', focus: 'general', pools: ['kr'] },
  { id: 'zdnetkr', name: 'ZDNet Korea', url: 'https://feeds.feedburner.com/zdkorea', lang: 'ko', focus: 'general', pools: ['kr'] },
  { id: 'techm', name: '테크M', url: 'https://www.techm.kr/rss/allArticle.xml', lang: 'ko', tz: '+09:00', focus: 'general', pools: ['kr'] },
  { id: 'epnc', name: '테크월드', url: 'https://www.epnc.co.kr/rss/allArticle.xml', lang: 'ko', tz: '+09:00', focus: 'general', pools: ['kr'] },
  { id: 'yna', name: '연합뉴스', url: 'https://www.yna.co.kr/rss/industry.xml', lang: 'ko', focus: 'general', pools: ['kr'] },
  { id: 'hankyung', name: '한국경제', url: 'https://www.hankyung.com/feed/it', lang: 'ko', focus: 'general', pools: ['kr'] },
  { id: 'chosunbiz', name: '조선비즈', url: 'https://biz.chosun.com/arc/outboundfeeds/rss/category/it-science/?outputType=xml', lang: 'ko', focus: 'general', pools: ['kr'] },
  { id: 'byline', name: '바이라인네트워크', url: 'https://byline.network/feed/', lang: 'ko', focus: 'general', pools: ['kr'] },
  { id: 'inews24', name: '아이뉴스24', url: 'https://www.inews24.com/rss/news_it.xml', lang: 'ko', focus: 'general', pools: ['kr'] },
  { id: 'ciokr', name: 'CIO Korea', url: 'https://www.cio.com/kr/feed/', lang: 'ko', focus: 'general', pools: ['kr'] },
  { id: 'venturesquare', name: '벤처스퀘어', url: 'https://www.venturesquare.net/feed', lang: 'ko', focus: 'general', pools: ['kr'] },
  { id: 'platum', name: '플래텀', url: 'https://platum.kr/feed', lang: 'ko', focus: 'general', pools: ['kr'] },
  // 보안 전문 매체: AI를 악용한 해킹·사기, AI 서비스의 보안 사고처럼 "AI 때문에 입은 피해" 소식이 여기에 먼저 실린다
  { id: 'dailysecu', name: '데일리시큐', url: 'https://www.dailysecu.com/rss/allArticle.xml', lang: 'ko', tz: '+09:00', focus: 'general', pools: ['kr'] },
];

// 하루에 싣는 건수. 날마다 읽는 앱이라, 한 번에 다 읽을 수 있을 만큼만 싣는다.
// (학습 탭의 기초 상식·용어는 하루 3개씩이고, 그 수는 app/src/view.js의 BASICS_PER_DAY에 있다.)
export const DAILY = {
  news: 6, // 해외 뉴스
  newsKr: 5, // 국내 뉴스
  trends: 3, // 트렌드의 묶음(새로 뜨는 프로젝트, 도구)마다
};
