// 오류 문구를 공개해도 되는 모양으로 다듬는다.
//
// 수집·AI 오류는 공개되는 데이터 파일(latest.json)에 실리고 앱의 "이 판에 대한 정보"에도 보인다.
// 바깥 서비스의 오류 문구에는 키의 일부("Incorrect API key provided: sk-proj-…")나 계정을 가리키는 번호
// ("in organization org-…")가 섞여 올 수 있으므로, 그렇게 보이는 글자는 가린다.

const MASK = '(가림)';

// 요청 헤더가 통째로 인용된 경우("Bearer sk-…"). 키에 줄바꿈이 섞여 있으면 아래의 키 모양 규칙은 줄바꿈 앞까지만
// 가리므로, 따옴표 안의 값 전체를 먼저 가린다.
const QUOTED_BEARER = /"Bearer\s[^"]*"/g;
const BARE_BEARER = /\bBearer\s+(?!\(가림\))\S+/g;
// 서비스가 가운데를 별표로 가려서 되돌려 준 키("OPENAI_A*********3xYz"). 남은 앞뒤 글자까지 통째로 가린다.
const STARRED = /\S*\*{3,}\S*/g;

const SECRET_LIKE = new RegExp(
  [
    'sk-[A-Za-z0-9_\\-*.]+', // OpenAI·Anthropic API 키
    'gh[pousr]_[A-Za-z0-9]{20,}', // GitHub 토큰
    'github_pat_[A-Za-z0-9_]{20,}',
    // 조직·프로젝트·사용자 번호. "user-friendly" 같은 보통 낱말은 건드리지 않도록 숫자나 대문자가 섞인 것만.
    '(?:org|proj|user)[-_](?=[A-Za-z0-9]*[0-9A-Z])[A-Za-z0-9]{6,}',
    'wrkspc_[A-Za-z0-9]+', // 작업 공간 번호
    // UUID 모양의 번호(조직 ID 등)
    '[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}',
  ]
    .map((pattern) => `\\b${pattern}`)
    .join('|'),
  'g',
);

const MAX_LENGTH = 240;

/** 키·토큰·계정 번호처럼 보이는 글자를 가린다. */
export function maskSecrets(text) {
  return String(text ?? '')
    .replace(QUOTED_BEARER, `"Bearer ${MASK}"`)
    .replace(BARE_BEARER, `Bearer ${MASK}`)
    .replace(STARRED, MASK)
    .replace(SECRET_LIKE, MASK);
}

/** 오류를 한 줄짜리 짧은 글로 바꾼다(가릴 것은 가리고, 줄바꿈은 없애고, 길면 자른다). */
export function briefError(err) {
  return maskSecrets(err?.message ?? err)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_LENGTH);
}
