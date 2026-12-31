// 발행 주마다 독립된 파일을 보관한다. 오늘 판에는 최신 주 본문과 날짜 목록만 넣는다.
import { mkdir, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { isIssueDate } from '../app/src/weekly.js';

export async function openArchive(dataDir, previous) {
  const dir = path.join(dataDir, 'trends');
  await mkdir(dir, { recursive: true });
  const weeks = (await readdir(dir))
    .filter((name) => name.endsWith('.json'))
    .map((name) => name.slice(0, -5))
    .filter(isIssueDate)
    .sort();
  const file = (week) => path.join(dir, `${week}.json`);
  const last = weeks.at(-1);
  // 배포 중 다른 커밋이 들어오면 기존 작업은 latest.json과 concepts.json만 다시 얹는다.
  // 최신호가 보관 파일보다 앞서면 그 본문을 재사용하고, 다음 저장 때 누락된 파일도 복원한다.
  const recover = isIssueDate(previous?.week) && previous.week > (last ?? '') && Array.isArray(previous.sections);
  const lastIssue = recover ? previous : last && JSON.parse(await readFile(file(last), 'utf8'));
  if (!recover && last && (lastIssue?.week !== last || !Array.isArray(lastIssue.sections))) {
    throw new Error(`${last} 주간 트렌드 파일을 확인하세요.`);
  }

  return {
    lastIssue,
    async publish(issue, writeJson) {
      for (const entry of recover ? [previous, issue] : [issue]) {
        const { week, date, sections } = entry;
        if (isIssueDate(week) && !weeks.includes(week)) {
          await writeJson(file(week), { week, date, sections });
          weeks.push(week);
        }
      }
      return { ...issue, weeks: [...weeks] };
    },
  };
}
