# AIIA

**AI Insight Academy** · 매일, AI를 읽다.

하루에 한 번 자동으로 갱신되는 개인 학습용 AI 앱입니다. 휴대폰 홈 화면에 설치해서 씁니다.

| 탭 | 내용 | 갱신 |
| --- | --- | --- |
| 국내 뉴스 | 지금 한국에서 AI가 어떻게 쓰이고 어떤 영향을 주는지 보여 주는 소식 최대 8건 | 매일 |
| 해외 뉴스 | 세계 AI 소식 최대 12건. 한국어 제목·요약·"왜 중요한가", 원문 링크 | 매일 |
| 트렌드 | **요즘 뜨는 것**: GitHub에 최근 공개되어 별을 빠르게 모으는 저장소와 흐름 그림<br>**꾸준히 쓰는 것**: GitHub에 공개된 도구 가운데 2000년부터 지금까지 많이 쓰인 20개를 처음 공개된 해 순서로 | 매일 (꾸준히 쓰는 것은 별 수만) |
| 학습 | 그림이 있는 기초 상식 5개 + 기초 용어 5개, 오늘의 개념 1개(퀴즈 포함), 기초 과정 10장, 지난 개념 모음 | 기초 상식·용어는 10일치가 날마다 차례로, 오늘의 개념은 매일 새로, 기초 과정은 고정 |

맨 위 검색창은 앱 안의 용어·상식·오늘의 개념과 지난 개념·기초 과정·뉴스·트렌드에서 찾습니다. 검색어는 기기 밖으로 보내지 않습니다. 결과 아래의 유튜브(인기순)·GitHub(별순)·구글·네이버 링크를 눌렀을 때만 그 사이트가 열립니다.

## 어떻게 움직이나

```
매일 05:17 (한국 시간)                         언제든
GitHub Actions가 updater/run.mjs 실행          휴대폰에서 앱 열기
  1. 뉴스 피드 30곳 + GitHub 검색 수집            → app/data/latest.json 받아서 표시
  2. GPT·Claude가 한국어로 정리                   → 인터넷이 없으면 마지막으로 받은 판 표시
  3. app/data/*.json 저장 후 GitHub Pages 배포
```

- 앱 안에는 API 키가 없습니다. AI는 하루 한 번, GitHub 쪽에서만 호출됩니다(과제 4개: 국내 뉴스, 해외 뉴스, 트렌드, 오늘의 개념).
- **해외 뉴스는 GPT, 국내 뉴스와 트렌드는 Claude**가 먼저 맡고, **오늘의 개념은 하루씩 번갈아** 맡습니다. 한쪽이 실패하면 다른 쪽이 이어받습니다. 누가 썼는지는 항목마다 표시됩니다.
- 국내 뉴스를 먼저 고르고, 거기에 실린 기사를 뺀 나머지에서 해외 뉴스를 고릅니다. 그래서 같은 기사가 두 탭에 나오지 않습니다.
- 앞선 날의 판에 실린 기사는 다시 싣지 않습니다. 후보는 지난 36시간의 기사에서 고르므로, 이렇게 하지 않으면 어제 본 기사가 오늘도 나옵니다. 같은 사건을 다른 매체가 다시 쓴 기사는 주소가 달라 걸러지지 않으므로, 최근 이틀 동안 실린 제목을 AI에게 알려 주고 새 내용이 있을 때만 고르게 합니다. 같은 날 다시 실행할 때는 그날 실린 기사를 빼지 않습니다. 새 기사가 하나도 없는 날에는 탭을 비우지 않고 이미 실린 기사를 다시 싣습니다. 실린 기사의 기록은 일주일치가 `latest.json`의 `shown`에 남습니다.
- AI가 둘 다 안 되는 날은 원문 제목·발췌와 기본 사전으로 판을 만듭니다. 이때 국내·해외는 매체와 제목으로 어림잡아 나누고, 탭 맨 위에 그 사실을 적습니다. 트렌드의 그림은 종류(MCP, 에이전트, 플러그인)를 알아볼 수 있는 저장소에만 그 종류의 일반적인 그림을 붙이고, 나머지는 그림 없이 보여 줍니다(틀린 그림보다는 없는 편이 낫다고 보았습니다).
- 주소, 출처, 날짜, 별 개수 같은 사실은 항상 수집한 값을 씁니다. AI는 글만 씁니다.
- 앱을 열거나 앱으로 돌아온 순간에 연결이 끊겨 있거나 느리면(8초 안에 못 받으면), 저장해 둔 판을 먼저 보여 주고 맨 위 줄에 "저장해 둔 판"이라고 적습니다. 그 뒤 4초, 15초, 60초 뒤에, 그래도 못 받으면 5분마다 새 판을 다시 받아 보고, 연결이 돌아오거나 앱으로 다시 돌아올 때도 바로 받아 봅니다. 새 판을 받으면 화면이 그 판으로 바뀌고 표시가 사라집니다. 다만 아래로 내려가 읽는 중이면 목록을 바로 바꾸지 않고, 맨 위로 돌아오거나 다른 탭으로 가거나 앱을 나갔다 올 때 바꿉니다.
- 앱 파일(화면 코드)은 휴대폰에 한 벌로 저장되어 인터넷이 없어도 열립니다. 앱을 고쳐서 배포하면 다음에 열 때 뒤에서 새 한 벌을 통째로 받고, 화면이 한 번 새로 읽히면서 바뀝니다. 앱을 연 뒤 이미 화면을 누르거나 스크롤했다면, 읽는 데 방해되지 않도록 앱이 가려질 때(다른 앱이나 탭으로 갈 때) 바뀌고 보던 자리로 돌아옵니다.

## 내 컴퓨터에서 보기

Node.js 22.9 이상이 필요합니다.

```bash
npm install
npm run update     # 오늘 판 만들기 (키가 없어도 됩니다)
npm run serve      # http://localhost:5173 에서 보기
npm test           # 테스트
```

AI 요약까지 보려면 아래를 준비하고 `npm run update`를 다시 실행합니다. 하나만 있어도 됩니다.

- **GPT**: https://platform.openai.com/api-keys 에서 키를 만들어, `.env.example`을 복사한 `.env`의 `OPENAI_API_KEY`에 넣습니다.
- **Claude**: 내 컴퓨터에서는 키를 만들지 않고 로그인만 해 두어도 됩니다.

  ```bash
  ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
  ```

  키를 쓰고 싶으면 https://platform.claude.com/keys/api-keys 에서 만들어 `.env`의 `ANTHROPIC_API_KEY`에 넣습니다. 로그인해 둔 컴퓨터에서는 `.env`의 Claude 키를 비워 두어도 Claude가 호출됩니다.

API 사용료는 ChatGPT·Claude 구독과 별개로 청구됩니다. 하루 4번 정도만 호출하므로 크지 않지만, 정확한 금액은 각 회사의 사용량 화면에서 확인하세요.

같은 와이파이의 휴대폰에서 미리 보려면 `npm run serve -- --lan`을 실행하고 표시되는 주소로 접속합니다. 이 주소(http)에서는 홈 화면 설치와 오프라인 저장이 되지 않습니다. 설치하려면 아래처럼 배포해야 합니다.

## 휴대폰에 설치해서 매일 받아 보기 (GitHub)

1. 이 폴더를 GitHub 저장소로 올립니다(기본 브랜치 이름은 `main`). 무료 계정에서 GitHub Pages를 쓰려면 저장소가 공개여야 하고, 앱 주소를 아는 사람은 누구나 볼 수 있습니다.
2. 저장소 **Settings → Pages → Source**를 **GitHub Actions**로 바꿉니다.
3. **Settings → Secrets and variables → Actions**에 `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`를 등록합니다(하나만 넣어도 되고, 없어도 요약 없이 동작합니다). GitHub에는 내 컴퓨터의 로그인을 옮길 수 없으므로 Claude도 키가 필요합니다: https://platform.claude.com/keys/api-keys
4. **Actions → 매일 업데이트 → Run workflow**로 첫 판을 만듭니다. 끝나면 `https://<계정>.github.io/<저장소>/`에서 열립니다.
5. 휴대폰에서 그 주소를 열고 **홈 화면에 추가**합니다(Android Chrome: 메뉴 → 홈 화면에 추가 또는 앱 설치, iPhone Safari: 공유 → 홈 화면에 추가).

이후에는 매일 새벽 자동으로 갱신됩니다.

알아 둘 점:

- GitHub의 예약 실행은 붐비는 시간에는 늦어지거나 드물게 건너뛸 수 있습니다. 앱은 30시간 넘게 새 판이 없으면 상단에 "새 판이 늦어지고 있습니다"라고 표시합니다.
- 공개 저장소는 60일 동안 활동이 없으면 예약 실행이 자동으로 꺼집니다. 꺼졌다면 Actions 탭에서 다시 켭니다.
- 수집이 전부 실패한 날은 작업이 실패로 끝나고, 앱에는 전날 판이 그대로 남습니다(빈 판으로 덮어쓰지 않습니다). 실패 여부는 Actions 탭에서 볼 수 있습니다.
- 일부 매체는 GitHub에서 보내는 요청을 막습니다. 그런 곳은 앱의 "이 판에 대한 정보 → 수집하지 못한 곳"에 나오고, 나머지 매체로 판을 만듭니다.
- `app/`이나 `scripts/`를 고쳐서 `main`에 올리면 수집 없이 배포만 다시 합니다.
- 수집하는 몇 분 사이에 다른 커밋이 `main`에 올라오면, 그 커밋 위에 오늘 데이터를 통째로 다시 얹고 테스트를 한 번 더 통과한 뒤에 배포합니다.
- **Run workflow**를 `main`이 아닌 가지에서 실행하면 수집과 AI 정리만 해 보는 시험 실행이 됩니다. 결과는 실행 기록에서 보고, 저장소와 공개된 앱은 바뀌지 않습니다.

## 설정 바꾸기

| 바꾸고 싶은 것 | 고칠 곳 |
| --- | --- |
| 뉴스를 가져오는 곳, 국내·해외 구분 | `updater/config.mjs`의 `FEEDS` (`pools`) |
| AI 기사로 알아보는 낱말, AI 없이 국내·해외를 나눌 때 쓰는 이름 | `updater/news.mjs` |
| GitHub 검색어, 걸러 낼 저장소 | `updater/github.mjs`의 `buildTrendQueries`, `BLOCKLIST` |
| AI에게 주는 지시문 | `updater/tasks.mjs` |
| 어느 AI가 무엇을 먼저 맡는지 | `updater/pipeline.mjs`의 `NEWS_ORDER`, `KR_NEWS_ORDER`, `TRENDS_ORDER`, 오늘의 개념은 `updater/study.mjs`의 `conceptProviderOrder` |
| 모델 | 환경 변수 `OPENAI_MODEL`, `ANTHROPIC_MODEL` (GitHub에서는 Actions **Variables**) |
| 실행 시각 | `.github/workflows/daily.yml`의 `cron` (UTC 기준) |
| 기초 과정 내용 | `app/src/curriculum.js` |
| 매일 나오는 기초 상식·용어 (10일치가 차례로 돌아감) | `app/src/basics.js` |
| "꾸준히 쓰는 것" 목록 | `app/src/lineup.js` |
| AI 없이 쓸 때의 오늘의 개념 | `updater/glossary.mjs` |
| 앱 아이콘 | `scripts/make-icons.mjs` 수정 후 `node scripts/make-icons.mjs` |

기본 모델은 GPT `gpt-6.3-astra`, Claude `claude-opus-5-6`입니다. Claude Opus 5.6은 30일 데이터 보관이 설정된 조직에서만 쓸 수 있습니다(데이터를 보관하지 않도록 설정한 조직이라면 `ANTHROPIC_MODEL=claude-opus-5-5`). Claude 요청에는 안전 분류기가 요청을 거절했을 때 서버가 대체 모델로 다시 실행하는 설정(`fallbacks: "default"`)이 켜져 있습니다. 끄려면 `updater/providers/anthropic.mjs`에서 `betas`와 `fallbacks` 두 줄을 지웁니다.

## 폴더 구조

```
app/                 휴대폰에서 열리는 앱 (정적 파일. 배포할 때 sw.js에만 도장을 찍는다)
  index.html, manifest.webmanifest
  sw.js              오프라인 저장. 배포할 때 앱 파일 목록과 내용 지문("도장")이 찍힌다
  src/main.js        화면 그리기
  src/view.js        무엇을 어떻게 보여 줄지 계산
  src/store.js       읽은 장 기록, 새로 읽기 전에 보던 자리 (기기 안에만 저장)
  src/retry.js       새 판을 받지 못했을 때 다시 받아 보는 시간표
  src/curriculum.js  기초 과정 10장
  src/basics.js      기초 상식 50개 + 기초 용어 50개
  src/lineup.js      꾸준히 쓰는 도구 목록
  src/picture.js     그림 규칙과 낭독용 설명
  src/icons.js       그림에 쓰는 아이콘 (Lucide)
  src/styles.css     모양
  icons/             앱 아이콘
  licenses/          아이콘 라이선스 전문
  data/latest.json   오늘 판 (업데이트 작업이 씀)
  data/concepts.json 지금까지의 오늘의 개념
updater/             하루 한 번 실행되는 작업
  run.mjs            실행 시작점
  config.mjs         뉴스 피드 목록
  pipeline.mjs       수집 → 선별 → AI 정리 → 조립
  http.mjs, feeds.mjs, news.mjs, github.mjs, lineup.mjs   수집과 선별
  shown.mjs          지금까지의 판에 실린 기사 기록 (다음 날 다시 싣지 않기 위한 것)
  tasks.mjs          AI 과제(지시문, 출력 형식, 검증)
  llm.mjs            GPT·Claude 배정과 실패 시 넘기기
  providers/         GPT, Claude 연결
  study.mjs, glossary.mjs   오늘의 개념 (순서, AI 없이 쓸 기본 사전)
  redact.mjs         공개되는 오류 문구에서 키처럼 보이는 글자 가리기
scripts/
  serve.mjs          미리보기 서버 (npm run serve)
  shell.mjs, stamp.mjs   서비스 워커에 찍는 도장 (배포할 때 자동 실행)
  make-icons.mjs     앱 아이콘 만들기
test/                테스트 (npm test)
.github/workflows/   매일 실행·배포 설정
```

`app/sw.js`는 저장소 안에서는 도장이 없는 상태(`const SHELL = null;`)로 둡니다. 도장은 배포할 때 GitHub Actions가, 내 컴퓨터에서는 미리보기 서버가 찍습니다. `app/` 폴더를 다른 방법으로 그대로 올리면 앱은 열리지만 오프라인 저장이 되지 않습니다.

## 한계

- AI가 쓴 요약과 소개는 틀릴 수 있습니다. 모든 항목에 원문 링크가 있으니 중요한 내용은 원문에서 확인하세요.
- 최대 하루 늦습니다. 속보용이 아닙니다.
- 한 번 실린 기사는 다음 날 판에서 사라집니다(지난 판을 다시 보는 화면은 없습니다). 하루를 건너뛰면 그날 판의 기사는 보지 못합니다.
- 트렌드의 저장소는 며칠씩 같은 것이 나올 수 있습니다. "지금 인기 있는 것"을 보여 주는 목록이라, 순위가 바뀌지 않으면 내용도 바뀌지 않습니다.
- GitHub에는 공식 "트렌딩" API가 없어서, 최근 14~30일 안에 만들어진 저장소를 별 개수로 찾고 "하루 평균 별 수"로 순위를 매깁니다. GitHub 사이트의 Trending 목록과는 다를 수 있고, 별 수가 품질을 뜻하지도 않습니다.
- "꾸준히 쓰는 것"은 2026년 12월에 GitHub 저장소 가운데서 미리 골라 둔 고정 목록입니다(ChatGPT처럼 GitHub에 없는 서비스는 들어 있지 않습니다). 매일 바뀌는 것은 별 수뿐입니다.
- 기초 상식·용어는 10일치(각 50개)가 날마다 차례로 돌아옵니다. 11일째부터는 앞에서 본 묶음을 다시 봅니다.
- 검색 결과 아래의 유튜브 링크는 유튜브의 "인기순" 정렬로 열립니다. 조회수가 많은 영상이 앞에 오지만 정확한 조회수 순서는 아닙니다.
- 앱을 두 탭에서 동시에 여는 바로 그 순간에 새 버전으로 바뀌면, 늦게 뜨던 탭이 열리지 않을 수 있습니다. 그 탭을 다시 열면 됩니다.
- 읽은 장 기록은 그 기기의 브라우저에만 저장됩니다. 기기를 바꾸면 이어지지 않습니다.

## 아이콘

[Lucide](https://lucide.dev)의 아이콘을 씁니다. 라이선스 전문은 `app/licenses/lucide.txt`에 있습니다.
