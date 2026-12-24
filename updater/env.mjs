// 환경 변수로 받은 키 다듬기.

/**
 * names에 적힌 환경 변수를 다듬는다.
 * - 빈 값은 지운다: GitHub Actions에서 등록하지 않은 secret은 빈 문자열로 들어온다.
 * - 공백과 줄바꿈을 떼어 낸다: 키에는 공백이 없다. 붙여 넣다 줄바꿈이 섞이면 요청 헤더가 깨져 모든 호출이 실패하고,
 *   그때의 오류 문구에 키의 일부가 그대로 실려 나올 수 있다.
 */
export function cleanSecrets(env, names) {
  for (const name of names) {
    if (typeof env[name] !== 'string') continue;
    const value = env[name].replace(/\s+/g, '');
    if (value === '') delete env[name];
    else env[name] = value;
  }
  return env;
}
