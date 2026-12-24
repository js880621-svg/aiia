// GPT 연결 (OpenAI Responses API + 구조화 출력).
import OpenAI from 'openai';

export const DEFAULT_OPENAI_MODEL = 'gpt-6.3-astra';

const unavailable = (message, cause) => Object.assign(new Error(message), { unavailable: true, cause });

/** 키가 없으면 null을 돌려준다(GPT 없이 진행). */
export function createOpenAIProvider({ apiKey, model = DEFAULT_OPENAI_MODEL, baseURL } = {}) {
  if (!apiKey) return null;
  const client = new OpenAI({ apiKey, ...(baseURL ? { baseURL } : {}) });

  // 다시 시도해도 소용없는 오류(키, 모델 이름)에는 "이번 실행에서는 못 씀" 표시를 붙인다.
  // 정확한 이유(틀림, 만료, 권한 없음)는 OpenAI가 보낸 문구에 들어 있다.
  function classify(err) {
    if (err instanceof OpenAI.AuthenticationError) {
      return unavailable(`API 키를 쓸 수 없음 (OPENAI_API_KEY): ${err.message}`, err);
    }
    if (err instanceof OpenAI.NotFoundError) {
      return unavailable(`모델 "${model}"을(를) 쓸 수 없음 (OPENAI_MODEL 확인): ${err.message}`, err);
    }
    return err;
  }

  return {
    id: 'openai',
    label: 'GPT',
    model,

    /** 과금 없는 모델 정보 조회로 키와 모델 이름이 유효한지 확인한다. */
    async check() {
      try {
        await client.models.retrieve(model);
      } catch (err) {
        throw classify(err);
      }
    },

    async generate({ name, system, user, schema }) {
      let response;
      try {
        response = await client.responses.create({
          model,
          reasoning: { effort: 'low' },
          instructions: system,
          input: user,
          text: { format: { type: 'json_schema', name, strict: true, schema } },
        });
      } catch (err) {
        throw classify(err);
      }

      if (response.status !== 'completed') {
        throw new Error(`응답이 완료되지 않음: ${response.status} (${response.incomplete_details?.reason ?? '이유 없음'})`);
      }
      try {
        return { data: JSON.parse(response.output_text), model };
      } catch {
        throw new Error('응답 본문이 JSON이 아님');
      }
    },
  };
}
