# AIIA

**AI Insight Academy** · 매일, AI를 읽다.

하루에 한 번 자동으로 갱신되는 개인 학습용 AI 앱입니다. 휴대폰 홈 화면에 설치해서 씁니다.

| 탭 | 내용 | 갱신 |
| --- | --- | --- |
| 국내 뉴스 | 지금 한국에서 AI가 어떻게 쓰이고 어떤 영향을 주는지 보여 주는 소식 최대 8건 | 매일 |
| 해외 뉴스 | 세계 AI 소식 최대 12건. 한국어 제목·요약·"왜 중요한가", 원문 링크 | 매일 |
| 트렌드 | **요즘 뜨는 것**: GitHub에 최근 공개되어 별을 빠르게 모으는 저장소와 흐름 그림<br>**꾸준히 쓰는 것**: 2010년부터 지금까지 많이 쓰인 도구 20개를 연도순으로 | 매일 (꾸준히 쓰는 것은 별 수만) |
| 학습 | 그림이 있는 기초 상식 5개 + 기초 용어 5개, 오늘의 개념 1개(퀴즈 포함), 기초 과정 10장, 지난 개념 모음 | 기초 과정만 고정, 나머지는 매일 |

맨 위 검색창은 앱 안의 용어·상식·학습 과정·뉴스·트렌드에서 찾습니다. 검색어는 기기 밖으로 보내지 않습니다. 결과 아래의 유튜브(조회수순)·GitHub(별순)·구글·네이버 링크를 눌렀을 때만 그 사이트가 열립니다.

## 어떻게 움직이나

```
매일 05:17 (한국 시간)                         언제든
GitHub Actions가 updater/run.mjs 실행          휴대폰에서 앱 열기
  1. 뉴스 피드 29곳 + GitHub 검색 수집            → app/data/latest.json 받아서 표시
  2. GPT·Claude가 한국어로 정리                   → 인터넷이 없으면 마지막으로 본 판 표시
  3. app/data/*.json 저장 후 GitHub Pages 배포
```

- 앱 안에는 API 키가 없습니다. AI는 하루 한 번, GitHub 쪽에서만 호출됩니다(과제 4개: 해외 뉴스, 국내 뉴스, 트렌드, 오늘의 개념).
- **해외 뉴스는 GPT, 국내 뉴스와 트렌드는 Claude**가 먼저 맡고, **오늘의 개념은 하루씩 번갈아** 맡습니다. 한쪽이 실패하면 다른 쪽이 이어받고, 둘 다 안 되면 원문 제목·발췌와 기본 사전으로 판을 만듭니다. 누가 썼는지는 항목마다 표시됩니다.
- 주소, 출처, 날짜, 별 개수 같은 사실은 항상 수집한 값을 씁니다. AI는 글만 씁니다.

## 내 컴퓨터에서 보기

Node.js 22.9 이상이 필요합니다.

```bash
npm install
npm run update     # 오늘 판 만들기 (키가 없어도 됩니다)
npm run serve      # http://localhost:5173 에서 보기
npm test           # 테스트
```

AI 요약까지 보려면 `.env.example`을 `.env`로 복사해 키를 넣고 `npm run update`를 다시 실행합니다.

- OpenAI 키: https://platform.openai.com/api-keys
- Claude: `ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart`

API 사용료는 ChatGPT·Claude 구독과 별개로 청구됩니다. 하루 4번 정도만 호출하므로 크지 않지만, 정확한 금액은 각 회사의 사용량 화면에서 확인하세요.

같은 와이파이의 휴대폰에서 미리 보려면 `npm run serve -- --lan`을 실행하고 표시되는 주소로 접속합니다. 이 주소(http)에서는 홈 화면 설치와 오프라인 저장이 되지 않습니다. 설치하려면 아래처럼 배포해야 합니다.

## 휴대폰에 설치해서 매일 받아 보기 (GitHub)

1. 이 폴더를 GitHub 저장소로 올립니다(기본 브랜치 이름은 `main`). 무료 계정에서 GitHub Pages를 쓰려면 저장소가 공개여야 하고, 앱 주소를 아는 사람은 누구나 볼 수 있습니다.
2. 저장소 **Settings → Pages → Source**를 **GitHub Actions**로 바꿉니다.
3. **Settings → Secrets and variables → Actions**에 `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`를 등록합니다(하나만 넣어도 되고, 없어도 요약 없이 동작합니다).
4. **Actions → 매일 업데이트 → Run workflow**로 첫 판을 만듭니다. 끝나면 `https://<계정>.github.io/<저장소>/`에서 열립니다.
5. 휴대폰에서 그 주소를 열고 **홈 화면에 추가**합니다(Android Chrome: 메뉴 → 홈 화면에 추가 또는 앱 설치, iPhone Safari: 공유 → 홈 화면에 추가).

이후에는 매일 새벽 자동으로 갱신됩니다.

알아 둘 점:

- GitHub의 예약 실행은 붐비는 시간에는 늦어지거나 드물게 건너뛸 수 있습니다. 앱은 30시간 넘게 새 판이 없으면 상단에 "새 판이 늦어지고 있습니다"라고 표시합니다.
- 공개 저장소는 60일 동안 활동이 없으면 예약 실행이 자동으로 꺼집니다. 꺼졌다면 Actions 탭에서 다시 켭니다.
- 수집이 전부 실패한 날은 작업이 실패로 끝나고, 앱에는 전날 판이 그대로 남습니다(빈 판으로 덮어쓰지 않습니다). 실패 여부는 Actions 탭에서 볼 수 있습니다.

## 설정 바꾸기

| 바꾸고 싶은 것 | 고칠 곳 |
| --- | --- |
| 뉴스를 가져오는 곳, 국내·해외 구분 | `updater/config.mjs`의 `FEEDS` (`pools`) |
| GitHub 검색어, 걸러 낼 저장소 | `updater/github.mjs`의 `buildTrendQueries`, `BLOCKLIST` |
| AI에게 주는 지시문 | `updater/tasks.mjs` |
| 어느 AI가 무엇을 먼저 맡는지 | `updater/pipeline.mjs`의 `NEWS_ORDER`, `KR_NEWS_ORDER`, `TRENDS_ORDER` |
| 모델 | 환경 변수 `OPENAI_MODEL`, `ANTHROPIC_MODEL` (GitHub에서는 Actions **Variables**) |
| 실행 시각 | `.github/workflows/daily.yml`의 `cron` (UTC 기준) |
| 기초 과정 내용 | `app/js/curriculum.js` |
| 매일 나오는 기초 상식·용어 (10일치가 차례로 돌아감) | `app/js/basics.js` |
| "꾸준히 쓰는 것" 목록 | `app/js/lineup.js` |
| AI 없이 쓸 때의 오늘의 개념 | `updater/glossary.mjs` |
| 앱 아이콘 | `scripts/make-icons.mjs` 수정 후 `node scripts/make-icons.mjs` |

기본 모델은 GPT `gpt-6.3-astra`, Claude `claude-opus-5-6`입니다. Claude Opus 5.6은 30일 데이터 보관이 설정된 조직에서만 쓸 수 있습니다(데이터를 보관하지 않도록 설정한 조직이라면 `ANTHROPIC_MODEL=claude-opus-5-5`). Claude 요청에는 안전 분류기가 요청을 거절했을 때 서버가 대체 모델로 다시 실행하는 설정(`fallbacks: "default"`)이 켜져 있습니다. 끄려면 `updater/providers/anthropic.mjs`에서 `betas`와 `fallbacks` 두 줄을 지웁니다.

## 폴더 구조

```
app/                 휴대폰에서 열리는 앱 (빌드 과정 없는 정적 파일)
  index.html, styles.css, sw.js, manifest.webmanifest
  js/main.js         화면 그리기
  js/view.js         무엇을 어떻게 보여 줄지 계산
  js/store.js        읽은 장 기록 (기기 안에만 저장)
  js/curriculum.js   기초 과정 10장
  js/basics.js       기초 상식 50개 + 기초 용어 50개
  js/lineup.js       꾸준히 쓰는 도구 목록
  js/picture.js      그림 규칙과 낭독용 설명
  js/icons.js        그림에 쓰는 아이콘 (Lucide)
  data/latest.json   오늘 판 (업데이트 작업이 씀)
  data/concepts.json 지금까지의 오늘의 개념
updater/             하루 한 번 실행되는 작업
  run.mjs            실행 시작점
  pipeline.mjs       수집 → 선별 → AI 정리 → 조립
  feeds.mjs, news.mjs, github.mjs, lineup.mjs   수집과 선별
  tasks.mjs          AI 과제(지시문, 출력 형식, 검증)
  llm.mjs            GPT·Claude 배정과 실패 시 넘기기
  providers/         GPT, Claude 연결
test/                테스트 (npm test)
scripts/             미리보기 서버, 아이콘 만들기
.github/workflows/   매일 실행 설정
```

## 한계

- AI가 쓴 요약과 소개는 틀릴 수 있습니다. 모든 항목에 원문 링크가 있으니 중요한 내용은 원문에서 확인하세요.
- 최대 하루 늦습니다. 속보용이 아닙니다.
- GitHub에는 공식 "트렌딩" API가 없어서, 최근 14~30일 안에 만들어진 저장소를 별 개수로 찾고 "하루 평균 별 수"로 순위를 매깁니다. GitHub 사이트의 Trending 목록과는 다를 수 있고, 별 수가 품질을 뜻하지도 않습니다.
- "꾸준히 쓰는 것"의 도구와 설명은 미리 골라 둔 고정 목록입니다. 매일 바뀌는 것은 별 수뿐입니다.
- 읽은 장 기록은 그 기기의 브라우저에만 저장됩니다. 기기를 바꾸면 이어지지 않습니다.

## 아이콘

[Lucide](https://lucide.dev)의 아이콘을 씁니다. 라이선스 전문은 `app/licenses/lucide.txt`에 있습니다.
