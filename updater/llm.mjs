// GPT와 Claude 중 누구에게 과제를 맡길지 정하고, 실패하면 다른 쪽으로 넘긴다.
//
// provider: { id, label, model, check?(), generate(task) → { data, model } }
// task:     { name, system, user, schema, validate(data) → 정리된 data (쓸 수 없으면 예외) }
//
// provider가 던지는 오류에 unavailable: true가 붙어 있으면 "이번 실행에서는 아예 못 쓴다"는 뜻이다
// (키 없음, 키 만료, 없는 모델 이름). 그런 AI는 한 번만 경고하고 다시 부르지 않는다.

// 경고는 공개되는 데이터 파일(latest.json)에 실린다. API 회사의 오류 문구에는 키의 일부가
// 섞여 올 수 있으므로("Incorrect API key provided: sk-proj-…"), 키처럼 보이는 글자는 가린다.
const SECRET_LIKE = /\b(?:sk-[A-Za-z0-9_\-*.]+|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/g;

const describe = (err) =>
  String(err?.message ?? err)
    .replace(SECRET_LIKE, '(가림)')
    .replace(/\s+/g, ' ')
    .slice(0, 240);

export function createLlm(providers = {}) {
  const warnings = [];
  const disabled = new Set();
  const usable = (id) => (providers[id] && !disabled.has(id) ? providers[id] : null);

  function disable(id, provider, err) {
    if (disabled.has(id)) return; // 동시에 여러 과제가 같은 이유로 실패해도 경고는 한 번만
    disabled.add(id);
    warnings.push(`${provider.label}: ${describe(err)} → 이번 실행에서는 쓰지 않음`);
  }

  /**
   * 과제를 맡기기 전에 각 AI를 쓸 수 있는지(키, 모델 이름) 확인하고, 못 쓰는 AI는 미리 뺀다.
   * 네트워크 오류처럼 일시적인 문제로는 빼지 않는다(실제 과제에서 다시 드러난다).
   */
  async function preflight() {
    await Promise.all(
      Object.entries(providers).map(async ([id, provider]) => {
        if (typeof provider?.check !== 'function') return;
        try {
          await provider.check();
        } catch (err) {
          if (err?.unavailable) disable(id, provider, err);
        }
      }),
    );
  }

  /**
   * order 순서대로 시도해 처음 성공한 결과 { data, by }를 돌려준다. 모두 실패하면 null.
   * 실패 이유는 warnings에 남긴다.
   */
  async function run(order, task) {
    for (const id of order) {
      const provider = usable(id);
      if (!provider) continue;
      try {
        const { data, model } = await provider.generate(task);
        return { data: task.validate(data), by: model };
      } catch (err) {
        if (err?.unavailable) disable(id, provider, err);
        else warnings.push(`${task.name}: ${provider.label} 실패 (${describe(err)})`);
      }
    }
    return null;
  }

  return {
    preflight,
    run,
    warnings,
    models: () => ({
      openai: usable('openai')?.model ?? null,
      anthropic: usable('anthropic')?.model ?? null,
    }),
    available: () => Object.keys(providers).some((id) => usable(id) !== null),
  };
}
