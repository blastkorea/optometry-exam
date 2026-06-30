/**
 * National Exam (국가고시) question parser.
 *
 * Supports:
 *  - Area 1: question + options text (with optional [그림] placeholders)
 *  - Area 2: answer key table (various Korean exam formats)
 *  - Pattern A: bold markup on correct option (<strong>, <b>, **text**)
 *  - Pattern B: answer annotated between question text and options
 *  - Pattern C: answer annotated after ⑤ option
 *  - Fallback: answer = 0 with answerConfirmed = false
 *
 * ANSWER MATCHING RULE (strict):
 *  The answer key map is keyed by the QUESTION NUMBER extracted from the answer
 *  key text — never by sequential position. answerKey.get(N) is looked up only
 *  for question block whose num === N. If the key was provided but N is absent,
 *  answerSource is set to 'keyMissing' and a console.warn is emitted.
 */

export interface ParsedQuestion {
  num: number;
  questionText: string;
  options: string[];        // 5 items, cleaned (bold removed)
  answer: number;           // 0-4; defaults to 0 when undetected
  answerConfirmed: boolean; // false → professor must verify in dashboard
  answerSource: 'answerKey' | 'patternA' | 'patternB' | 'patternC' | 'keyMissing' | 'none';
  hasImagePlaceholder: boolean;
}

// ── Constants ────────────────────────────────────────────────────────────────

const CIRCLES = ['①', '②', '③', '④', '⑤'] as const;
const CIRCLE_TO_IDX: Record<string, number> = {
  '①': 0, '②': 1, '③': 2, '④': 3, '⑤': 4,
};

function toIdx(raw: string): number {
  if (CIRCLE_TO_IDX[raw] !== undefined) return CIRCLE_TO_IDX[raw];
  const n = parseInt(raw, 10);
  return n >= 1 && n <= 5 ? n - 1 : -1;
}

// ── Option text utilities ────────────────────────────────────────────────────

function hasBold(text: string): boolean {
  return /<strong[\s>]/i.test(text) ||
    /<\/strong>/i.test(text) ||
    /<b[\s>]/i.test(text) ||
    /<\/b>/i.test(text) ||
    /\*\*.+\*\*/.test(text);
}

function stripBold(text: string): string {
  return text
    .replace(/<\/?strong[^>]*>/gi, '')
    .replace(/<\/?b[^>]*>/gi, '')
    .replace(/\*\*(.+?)\*\*/gs, '$1')
    .trim();
}

// ── Inline answer pattern removal ───────────────────────────────────────────

const INLINE_ANS_STRIP = [
  /[([（【]\s*(?:정답|답)\s*[:：]?\s*[①②③④⑤1-5]\s*(?:번)?\s*[)\]）】]/g,
  /정답\s*[:：]\s*[①②③④⑤1-5]/g,
  /답\s*[:：]\s*[①②③④⑤1-5]/g,
  /\[정답\s*[①②③④⑤1-5]\s*번?\]/g,
];

function removeInlineAnswerAnnotations(text: string): string {
  let t = text;
  for (const p of INLINE_ANS_STRIP) t = t.replace(p, '');
  return t.trim();
}

// ── Inline answer detection (Patterns B & C) ────────────────────────────────

const INLINE_ANS_PATTERNS = [
  /[([（【]\s*(?:정답|답)\s*[:：]?\s*([①②③④⑤1-5])\s*(?:번)?\s*[)\]）】]/,
  /정답\s*[:：]\s*([①②③④⑤1-5])/,
  /답\s*[:：]\s*([①②③④⑤1-5])/,
  /\[정답\s*([①②③④⑤1-5])\s*번?\]/,
  /정답\s+([①②③④⑤1-5])번/,
];

function detectPatternBC(
  questionText: string,
  lastOptionText: string,
): { idx: number; source: 'patternB' | 'patternC' } | null {
  for (const p of INLINE_ANS_PATTERNS) {
    const m = questionText.match(p);
    if (m) {
      const idx = toIdx(m[1]);
      if (idx >= 0) return { idx, source: 'patternB' };
    }
  }
  for (const p of INLINE_ANS_PATTERNS) {
    const m = lastOptionText.match(p);
    if (m) {
      const idx = toIdx(m[1]);
      if (idx >= 0) return { idx, source: 'patternC' };
    }
  }
  return null;
}

// ── Answer key parser ────────────────────────────────────────────────────────

/**
 * Parses a variety of Korean answer-key formats into a map of
 * questionNumber (1-based) → answerIndex (0-based, 0-4).
 *
 * Supported formats:
 *   "1번 ③  2번 ①  ..."
 *   "1. ③  2. ①  ..."
 *   "1③ 2① ..."
 *   Two-line table:
 *     "1   2   3   4   5"
 *     "③  ①  ④  ②  ⑤"
 *   Numeric answers: "1번 3  2번 1  ..."
 */
export function parseAnswerKey(text: string): Map<number, number> {
  const map = new Map<number, number>();
  if (!text.trim()) return map;

  // Inline circle format (highest priority): "N번 ③" or "N. ③" or "N③"
  const circlePattern = /(\d+)\s*[번호\.]?\s*([①②③④⑤])/g;
  let m: RegExpExecArray | null;
  while ((m = circlePattern.exec(text)) !== null) {
    const qNum = parseInt(m[1], 10);
    const idx = CIRCLE_TO_IDX[m[2]];
    if (qNum > 0 && idx !== undefined) map.set(qNum, idx);
  }
  if (map.size > 0) return map;

  // Inline numeric answer format: "N번 3" or "N. 3"
  const numAnsPattern = /(\d+)\s*[번호\.]?\s+([1-5])(?=\s|$|[,。]|\t)/g;
  while ((m = numAnsPattern.exec(text)) !== null) {
    const qNum = parseInt(m[1], 10);
    const idx = parseInt(m[2], 10) - 1;
    if (qNum > 0 && idx >= 0 && idx <= 4) map.set(qNum, idx);
  }
  if (map.size > 0) return map;

  // Two-line table format:
  //   "1  2  3  4  5  ..."
  //   "③ ①  ④  ②  ⑤ ..."
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  for (let i = 0; i < lines.length - 1; i++) {
    const numTokens = [...lines[i].matchAll(/\d+/g)].map(x => parseInt(x[0], 10));
    const ansCircles = [...lines[i + 1].matchAll(/[①②③④⑤]/g)].map(x => CIRCLE_TO_IDX[x[0]]);
    if (numTokens.length >= 3 && numTokens.length === ansCircles.length) {
      numTokens.forEach((num, j) => { if (num > 0) map.set(num, ansCircles[j]); });
      if (map.size > 0) return map;
    }

    // Same but numeric answers on second line
    const ansNums = [...lines[i + 1].matchAll(/\b([1-5])\b/g)].map(x => parseInt(x[1], 10) - 1);
    if (numTokens.length >= 3 && numTokens.length === ansNums.length) {
      numTokens.forEach((num, j) => { if (num > 0 && ansNums[j] >= 0) map.set(num, ansNums[j]); });
      if (map.size > 0) return map;
    }
  }

  return map;
}

// ── Question + options parser ────────────────────────────────────────────────

/**
 * Parses question blocks from Area 1 text.
 * Flexible: tolerates [그림] markers, irregular blank lines, multi-line options.
 */
function parseQuestionsArea(text: string): Array<{
  num: number;
  questionRaw: string;
  optionSegments: { idx: number; raw: string }[];
}> {
  const result: Array<{ num: number; questionRaw: string; optionSegments: { idx: number; raw: string }[] }> = [];

  const lines = text.split('\n');
  let currentNum: number | null = null;
  let questionLines: string[] = [];
  let optSegments: { idx: number; raw: string }[] = [];
  let inOptions = false;

  const flush = () => {
    if (currentNum === null) return;
    result.push({
      num: currentNum,
      questionRaw: questionLines.join(' ').trim(),
      optionSegments: [...optSegments],
    });
    currentNum = null;
    questionLines = [];
    optSegments = [];
    inOptions = false;
  };

  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;

    // Option line: starts with ①-⑤
    const optMatch = t.match(/^([①②③④⑤])\s*(.*)/);
    if (optMatch && currentNum !== null) {
      const idx = CIRCLE_TO_IDX[optMatch[1]];
      optSegments.push({ idx, raw: optMatch[2] });
      inOptions = true;
      continue;
    }

    // Question number line: "N." or "N)" at start
    // Relaxed: allow 1-3 digits, followed by . ) 、。or just a space+word
    const qMatch = t.match(/^(\d{1,3})[.)、。]\s*(.*)/);
    if (qMatch) {
      const num = parseInt(qMatch[1], 10);
      // Sanity: new question number should be ≥ current or start fresh
      if (num > 0 && (currentNum === null || num >= currentNum)) {
        flush();
        currentNum = num;
        const rest = qMatch[2].trim();
        questionLines = rest ? [rest] : [];
        inOptions = false;
        continue;
      }
    }

    // Continuation
    if (currentNum !== null) {
      if (inOptions && optSegments.length > 0) {
        // Append to last option (multi-line option)
        optSegments[optSegments.length - 1].raw += ' ' + t;
      } else {
        // Part of question text (includes [그림], descriptive sentences, etc.)
        questionLines.push(t);
      }
    }
  }

  flush();
  return result;
}

// ── Main export ──────────────────────────────────────────────────────────────

/**
 * Full parse pipeline:
 * 1. Parse answer key from Area 2.
 * 2. Parse questions + options from Area 1.
 * 3. Detect answers via priority chain:
 *    answerKey (strict number match) > Pattern A (bold) > Pattern B/C (inline) > none/keyMissing
 *
 * When an answer key is provided (Area 2 non-empty) but question N is absent
 * from the key, no fallback to a different key entry is ever attempted.
 * Instead answerSource is set to 'keyMissing' and a console.warn is fired.
 */
export function parseQuestionsAndMerge(
  questionsText: string,
  answerKeyText: string,
): ParsedQuestion[] {
  const answerKey = parseAnswerKey(answerKeyText);
  const answerKeyProvided = answerKey.size > 0;
  const rawBlocks = parseQuestionsArea(questionsText);
  const result: ParsedQuestion[] = [];

  for (const block of rawBlocks) {
    const { num, questionRaw, optionSegments } = block;

    // Build 5-slot option array
    const rawOptions: string[] = new Array(5).fill('');
    for (const seg of optionSegments) {
      if (seg.idx >= 0 && seg.idx < 5) rawOptions[seg.idx] = seg.raw;
    }

    // Clean options (strip bold markup)
    const cleanOptions = rawOptions.map(stripBold);

    // Image placeholder detection
    const hasImagePlaceholder = /\[그림\]|\[fig\]|\[이미지\]|<그림>|\[image\]/i.test(
      questionRaw + rawOptions.join(' ')
    );

    // Answer detection — strict priority chain
    let answer = 0;
    let answerConfirmed = false;
    let answerSource: ParsedQuestion['answerSource'] = 'none';

    // 1. Explicit answer key — STRICT number match only.
    //    Never match by sequential position. answerKey.get(num) is used
    //    only when the key literally contains an entry for this question number.
    if (answerKeyProvided) {
      if (answerKey.has(num)) {
        answer = answerKey.get(num)!;
        answerConfirmed = true;
        answerSource = 'answerKey';
      } else {
        // Key was provided but this question number is absent from it.
        // Fall through to inline patterns; if those also fail, mark as keyMissing.
        answerSource = 'keyMissing';
        console.warn(`[QuestionParser] ${num}번 정답 매칭 실패 — 정답지에 ${num}번 항목 없음`);
      }
    }

    // 2–4. Inline patterns — run when key miss or no key at all.
    if (!answerConfirmed) {
      // 2. Pattern A: bold option
      const boldIdx = rawOptions.findIndex(opt => hasBold(opt));
      if (boldIdx >= 0) {
        answer = boldIdx;
        answerConfirmed = true;
        answerSource = 'patternA';
      } else {
        // 3. Patterns B & C: inline annotations
        const lastOptRaw = rawOptions[4] ?? '';
        const bc = detectPatternBC(questionRaw, lastOptRaw);
        if (bc) {
          answer = bc.idx;
          answerConfirmed = true;
          answerSource = bc.source;
        }
        // 4. All sources exhausted — keep 'keyMissing' if key was provided,
        //    else 'none'. answer stays 0, answerConfirmed stays false.
        if (!answerConfirmed && !answerKeyProvided) {
          answerSource = 'none';
        }
      }
    }

    // Clean question text: strip inline answer annotations
    const questionText = removeInlineAnswerAnnotations(questionRaw);

    // Clean pattern C annotation from last option
    const finalOptions = cleanOptions.map((opt, i) =>
      i === 4 ? removeInlineAnswerAnnotations(opt) : opt
    );

    result.push({
      num,
      questionText,
      options: finalOptions,
      answer,
      answerConfirmed,
      answerSource,
      hasImagePlaceholder,
    });
  }

  return result;
}
