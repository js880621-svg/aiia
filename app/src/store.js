// 새로고침 전에 보던 자리와 시각을 이 탭에서만 기억한다.
const PROBE = 'aiia.probe';

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => {
      data.set(key, String(value));
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

/**
 * 쓸 저장소를 고른다. 브라우저 저장소를 읽고 쓸 수 있으면 그것을, 막혀 있으면(사생활 보호 모드, 저장 공간 없음 등)
 * 이번 방문 동안만 기억하는 저장소를 돌려준다. getStorage는 브라우저 저장소를 꺼내는 함수다(꺼내는 것부터 오류일 수 있다).
 */
export function pickStorage(getStorage) {
  try {
    const storage = getStorage();
    storage.setItem(PROBE, '1');
    storage.removeItem(PROBE);
    return storage;
  } catch {
    return memoryStorage();
  }
}

// ---------------------------------------------------------------- 보던 자리 (화면을 새로 읽은 뒤 돌아가기)
//
// 아래 함수의 storage는 탭이 열려 있는 동안만 남는 저장소(sessionStorage)다.

const RESUME_KEY = 'aiia.resume';
const RELOADED_KEY = 'aiia.reloadedAt';

/**
 * 화면을 새로 읽게 될 때를 대비해(새 버전 반영, 브라우저가 가려 둔 탭을 되살릴 때) 보던 화면과 자리를 적어 둔다.
 * key는 화면 이름(예: 'study/terms/2026-12'), y는 세로 위치(px).
 */
export function saveResume(storage, key, y) {
  try {
    storage.setItem(RESUME_KEY, JSON.stringify({ key, y: Math.max(0, Math.round(y)) }));
  } catch {
    // 적어 두지 못하면 새로 읽은 뒤 맨 위에서 시작할 뿐이다
  }
}

/** 적어 둔 자리를 꺼내고 지운다(한 번만 쓴다). 없거나 깨진 값이면 null. */
export function takeResume(storage) {
  try {
    const raw = storage.getItem(RESUME_KEY);
    storage.removeItem(RESUME_KEY);
    const saved = JSON.parse(raw);
    if (saved && typeof saved.key === 'string' && Number.isFinite(saved.y) && saved.y >= 0) return { key: saved.key, y: saved.y };
  } catch {
    // 저장소를 쓸 수 없거나 깨진 값
  }
  return null;
}

/** 화면을 스스로 새로 읽는 시각(now, ms)을 적는다. */
export function markReloaded(storage, now) {
  try {
    storage.setItem(RELOADED_KEY, String(now));
  } catch {
    // 적지 못해도 새로 읽기는 그대로 한다
  }
}

/** 스스로 새로 읽은 지 withinMs가 지나지 않았는가. 무언가 잘못되어 새로 읽기가 되풀이되는 것을 막는 데 쓴다. */
export function reloadedRecently(storage, now, withinMs) {
  try {
    const at = Number(storage.getItem(RELOADED_KEY));
    return Number.isFinite(at) && at > 0 && now >= at && now - at < withinMs;
  } catch {
    return false;
  }
}
