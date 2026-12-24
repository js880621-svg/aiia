// Claude 연결 (Anthropic Messages API + 구조화 출력).
import Anthropic from '@anthropic-ai/sdk';

export const DEFAULT_ANTHROPIC_MODEL = 'claude-opus-5-6';

// 안전 분류기가 요청을 거절하면 서버가 같은 요청을 대체 모델로 다시 실행하게 하는 설정
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

const unavailable = (message, cause) => Object.assign(new Error(message), { unavailable: true, cause });

/**
 * apiKey를 주지 않으면 SDK가 환경에서 자격 증명을 찾는다
 * (ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN, `ant auth login` 프로필).
 */
export function createAnthropicProvider({ apiKey, model = DEFAULT_ANTHROPIC_MODEL, baseURL, client } = {}) {
  const anthropic = client ?? new Anthropic({ ...(apiKey ? { apiKey } : {}), ...(baseURL ? { baseURL } : {}) });

  // 다시 시도해도 소용없는 오류(자격 증명, 모델 이름)에는 "이번 실행에서는 못 씀" 표시를 붙인다.
  function classify(err) {
    if (err instanceof Anthropic.CredentialsError) {
      return unavailable('자격 증명 없음 (ANTHROPIC_API_KEY 또는 ant auth login)', err);
    }
    if (err instanceof Anthropic.AuthenticationError) {
      return unavailable(`API 키를 쓸 수 없음 (ANTHROPIC_API_KEY): ${err.message}`, err);
    }
    if (err instanceof Anthropic.NotFoundError) {
      return unavailable(`모델 "${model}"을(를) 쓸 수 없음 (ANTHROPIC_MODEL 확인): ${err.message}`, err);
    }
    return err;
  }

  async function request({ system, user, schema }) {
    try {
      return await anthropic.beta.messages.create({
        model,
        max_tokens: 16000,
        betas: [FALLBACK_BETA],
        fallbacks: 'default',
        thinking: { type: 'adaptive' },
        output_config: { effort: 'medium', format: { type: 'json_schema', schema } },
        system,
        messages: [{ role: 'user', content: user }],
      });
    } catch (err) {
      throw classify(err);
    }
  }

  return {
    id: 'anthropic',
    label: 'Claude',
    model,

    /** 과금 없는 모델 정보 조회로 자격 증명과 모델 이름이 유효한지 확인한다. */
    async check() {
      try {
        await anthropic.models.retrieve(model);
      } catch (err) {
        throw classify(err);
      }
    },

    async generate(task) {
      let lastProblem = '';
      // 형식이 안 맞았다는 응답은 다시 보내면 성공할 수 있어서 한 번만 더 시도한다.
      for (let attempt = 1; attempt <= 2; attempt += 1) {
        const message = await request(task);

        if (message.stop_reason === 'schema_enforcement_failed') {
          lastProblem = 'schema_enforcement_failed';
          continue;
        }
        if (message.stop_reason !== 'end_turn') {
          const category = message.stop_details?.category ? `, ${message.stop_details.category}` : '';
          throw new Error(`응답을 쓸 수 없음 (stop_reason: ${message.stop_reason}${category})`);
        }

        // 거절 후 대체 모델이 이어 쓴 경우 앞쪽에 잘린 글이 남을 수 있어서 마지막 글 블록을 읽는다.
        const last = message.content.filter((block) => block.type === 'text').at(-1);
        try {
          return { data: JSON.parse(last.text), model: message.model };
        } catch {
          lastProblem = '응답 본문이 JSON이 아님';
        }
      }
      throw new Error(`두 번 시도했지만 형식에 맞는 응답을 받지 못함 (${lastProblem})`);
    },
  };
}
