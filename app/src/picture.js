// "그림": 용어·상식·저장소를 한눈에 이해시키는 작은 도식.
// 그림은 데이터(형태 + 짧은 글자 + 아이콘 이름)로만 적고, 화면에 그리는 일은 main.js가 한다.
// 이 파일은 DOM을 쓰지 않으므로 Node에서도 테스트할 수 있고, 업데이트 작업(AI 출력 검증)도 함께 쓴다.
//
// 형태 다섯 가지:
//   flow    { type, steps: [{ icon, label }] }            순서대로 이어지는 2~4단계 (A → B → C)
//   cycle   { type, steps: [{ icon, label }] }            되풀이되는 3~4단계 (… → 다시 처음)
//   compare { type, left: { icon, title, points[] }, right: {…} }   둘을 나란히 비교 (요점 1~3개씩)
//   nest    { type, layers: [바깥, …, 안쪽] }               큰 것 안에 작은 것 (2~4겹)
//   pieces  { type, whole, parts[] }                      하나를 조각으로 나눔 (2~7조각)
// 모든 형태에 caption(그림 아래 한 줄 설명)을 붙일 수 있다.

export const PICTURE_TYPES = ['flow', 'cycle', 'compare', 'nest', 'pieces'];

// 390px 화면에서 줄이 넘치지 않게 하는 글자 수 한도
const MAX = { stepLabel: 14, title: 12, point: 18, layer: 12, whole: 24, part: 8, caption: 40 };

const length = (text) => Array.from(text).length;

function textProblem(value, max, what) {
  if (typeof value !== 'string' || value.trim() === '') return `${what}: 글자가 비어 있음`;
  if (length(value) > max) return `${what}: 너무 길다 (최대 ${max}자)`;
  return null;
}

function stepsProblem(steps, min, max, iconNames) {
  if (!Array.isArray(steps) || steps.length < min || steps.length > max) return `단계는 ${min}~${max}개여야 함`;
  for (const step of steps) {
    if (!iconNames.includes(step?.icon)) return `없는 아이콘: ${step?.icon}`;
    const problem = textProblem(step.label, MAX.stepLabel, '단계 이름');
    if (problem) return problem;
  }
  return null;
}

function sideProblem(side, iconNames) {
  if (!side || typeof side !== 'object') return '비교할 두 쪽이 모두 있어야 함';
  if (!iconNames.includes(side.icon)) return `없는 아이콘: ${side.icon}`;
  const titleProblem = textProblem(side.title, MAX.title, '비교 제목');
  if (titleProblem) return titleProblem;
  if (!Array.isArray(side.points) || side.points.length < 1 || side.points.length > 3) return '요점은 1~3개여야 함';
  for (const point of side.points) {
    const problem = textProblem(point, MAX.point, '요점');
    if (problem) return problem;
  }
  return null;
}

function listProblem(list, min, max, itemMax, what) {
  if (!Array.isArray(list) || list.length < min || list.length > max) return `${what}은 ${min}~${max}개여야 함`;
  for (const item of list) {
    const problem = textProblem(item, itemMax, what);
    if (problem) return problem;
  }
  return null;
}

/** 그림 데이터가 규칙에 맞는지 본다. 맞으면 null, 아니면 이유. */
export function checkPicture(picture, iconNames) {
  if (!picture || typeof picture !== 'object' || !PICTURE_TYPES.includes(picture.type)) return '알 수 없는 그림 형태';
  if (picture.caption !== undefined) {
    const problem = textProblem(picture.caption, MAX.caption, '설명');
    if (problem) return problem;
  }
  switch (picture.type) {
    case 'flow':
      return stepsProblem(picture.steps, 2, 4, iconNames);
    case 'cycle':
      return stepsProblem(picture.steps, 3, 4, iconNames);
    case 'compare':
      return sideProblem(picture.left, iconNames) ?? sideProblem(picture.right, iconNames);
    case 'nest':
      return listProblem(picture.layers, 2, 4, MAX.layer, '겹');
    default:
      return textProblem(picture.whole, MAX.whole, '전체') ?? listProblem(picture.parts, 2, 7, MAX.part, '조각');
  }
}

// "…를/을": 앞 글자에 받침이 있으면 '을'
function objectParticle(word) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0 ? '을' : '를';
}

/** 화면을 볼 수 없는 사람(화면 낭독기)을 위한 그림의 글자 설명. */
export function describePicture(picture) {
  let text;
  switch (picture.type) {
    case 'flow':
      text = picture.steps.map((step) => step.label).join(' → ');
      break;
    case 'cycle':
      text = `${picture.steps.map((step) => step.label).join(' → ')} → 다시 ${picture.steps[0].label} (반복)`;
      break;
    case 'compare': {
      const side = (s) => `${s.title}(${s.points.join(', ')})`;
      text = `${side(picture.left)} 대 ${side(picture.right)}`;
      break;
    }
    case 'nest':
      text = picture.layers.map((layer, index) => (index === 0 ? layer : `${index === 1 ? '안에' : ', 그 안에'} ${layer}`)).join(' ').replace(/ ,/g, ',');
      break;
    default:
      text = `"${picture.whole}"${objectParticle(picture.whole)} 조각으로 나누면 ${picture.parts.join(' / ')}`;
  }
  return `그림: ${text}${picture.caption ? `. ${picture.caption}` : ''}`;
}

function clip(text, max) {
  const chars = Array.from(text);
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join('').trimEnd()}…`;
}

/**
 * AI가 만든 "흐름 그림"을 다듬는다. AI에게는 단계 목록만 받는다: { steps: [{ icon, label }] }.
 * 모르는 아이콘은 상자로 바꾸고, 빈 단계는 버리고, 글자는 한도에서 자른다.
 * 쓸 수 있는 단계가 둘보다 적으면 그림을 만들지 않는다(null).
 */
export function cleanFlow(raw, iconNames) {
  if (!raw || !Array.isArray(raw.steps)) return null;
  const steps = [];
  for (const step of raw.steps) {
    const label = typeof step?.label === 'string' ? step.label.trim() : '';
    if (!label) continue;
    steps.push({ icon: iconNames.includes(step.icon) ? step.icon : 'box', label: clip(label, MAX.stepLabel) });
    if (steps.length === 4) break;
  }
  return steps.length >= 2 ? { type: 'flow', steps } : null;
}
