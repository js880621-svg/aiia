// 읽은 장 기록. 이 기기의 브라우저 저장소(localStorage)에만 남는다.

const KEY = 'aiia.done';

/** 읽은 장의 id 목록. 저장된 값이 없거나 깨졌거나 저장소를 쓸 수 없으면 빈 목록. */
export function loadDone(storage) {
  try {
    const parsed = JSON.parse(storage.getItem(KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/** 장의 읽음 표시를 뒤집고 새 목록을 돌려준다. */
export function toggleDone(storage, id) {
  const current = loadDone(storage);
  const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
  try {
    storage.setItem(KEY, JSON.stringify(next));
  } catch {
    // 사생활 보호 모드 등으로 저장할 수 없으면 이번 방문 동안만 기억한다(호출한 쪽이 반환값을 들고 있다).
  }
  return next;
}
