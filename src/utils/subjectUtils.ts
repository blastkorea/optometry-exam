import { Question } from '../types';
import { examPeriods } from '../data/questions';

export interface ChapterOption {
  period: 1 | 2 | 3;
  periodLabel: string;
  subjectGroup: string;
  name: string;
  key: string; // `${period}-${name}`
}

/**
 * Returns the fine-grained chapter/세부과목 list derived from examPeriods.
 * When chapters exist under a subject, each chapter becomes a selectable option.
 * When no chapters exist, the subject itself is the option.
 */
export function getChapterOptions(period?: 1 | 2 | 3): ChapterOption[] {
  const options: ChapterOption[] = [];
  const periods = period ? examPeriods.filter(p => p.period === period) : examPeriods;
  for (const p of periods) {
    for (const s of p.subjects) {
      const chapters = s.chapters ?? [];
      if (chapters.length > 0) {
        for (const ch of chapters) {
          options.push({
            period: p.period as 1 | 2 | 3,
            periodLabel: `${p.period}교시`,
            subjectGroup: s.name,
            name: ch.name,
            key: `${p.period}-${ch.name}`,
          });
        }
      } else {
        options.push({
          period: p.period as 1 | 2 | 3,
          periodLabel: `${p.period}교시`,
          subjectGroup: s.name,
          name: s.name,
          key: `${p.period}-${s.name}`,
        });
      }
    }
  }
  return options;
}

/**
 * Returns true when a question belongs to the given chapter key `"${period}-${chapterName}"`.
 * Checks both q.chapter and q.subject for backward compatibility with questions
 * that store the chapter name directly in the subject field.
 */
export function questionMatchesChapterKey(q: Question, key: string): boolean {
  const dashIdx = key.indexOf('-');
  if (dashIdx < 0) return false;
  const period = Number(key.slice(0, dashIdx));
  const name = key.slice(dashIdx + 1);
  if (q.examPeriod !== period) return false;
  return (q.chapter != null && q.chapter === name) || q.subject === name;
}
