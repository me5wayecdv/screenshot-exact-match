/**
 * Pure helpers for the printable exam pack (student sheet, answer key,
 * bubble sheet). No React, no I/O: the print route feeds these the
 * questions from getBuilderData and renders the result.
 */

/** Arabic option letters. A bubble sheet holds at most this many options. */
export const OPTION_LETTERS = ["أ", "ب", "ج", "د", "هـ", "و"] as const;
export const MAX_BUBBLE_OPTIONS = OPTION_LETTERS.length;

export type PrintQuestionType = "mcq" | "true_false" | "short_answer" | "written";

export type PrintKey = {
  correct_answer: string;
  accepted_alternatives: string[];
  rubric: string;
  explanation: string;
} | null;

export type PrintQuestion = {
  id: string;
  type: PrintQuestionType;
  prompt: string;
  options: string[];
  marks: number;
  position: number;
  key: PrintKey;
};

export type KeyIssue = "not_found" | "ambiguous" | "too_many_options" | "missing_key";

export type AnswerKeyEntry =
  | { kind: "choice"; index: number; issue: KeyIssue | null }
  | { kind: "true_false"; value: boolean | null; issue: KeyIssue | null }
  | { kind: "text"; answer: string; alternatives: string[]; issue: KeyIssue | null }
  | { kind: "rubric"; rubric: string; issue: KeyIssue | null };

/** 1.5 -> "1.5", 2 -> "2", 1.504 -> "1.5". Never "1.50". */
export function formatMarks(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return String(Math.round(value * 100) / 100);
}

/** Letter for an option index, or "" when the index has no letter. */
export function optionLetter(index: number): string {
  return OPTION_LETTERS[index] ?? "";
}

/**
 * True when the question is answered by filling a bubble: true/false, or
 * an MCQ with 2..6 options. Anything else gets writing space instead.
 */
export function isBubbleQuestion(q: Pick<PrintQuestion, "type" | "options">): boolean {
  if (q.type === "true_false") return true;
  return q.type === "mcq" && q.options.length >= 2 && q.options.length <= MAX_BUBBLE_OPTIONS;
}

/**
 * Number of ruled lines to print for a non-bubble question. A short answer
 * gets 2. A written answer scales with its marks, clamped to 4..20.
 */
export function writingLines(q: Pick<PrintQuestion, "type" | "marks">): number {
  if (q.type === "short_answer") return 2;
  const wanted = Math.ceil((Number.isFinite(q.marks) ? q.marks : 0) * 2);
  return Math.min(20, Math.max(4, wanted));
}

/**
 * The answer-key entry for one question. The MCQ correct answer is stored
 * as the option TEXT (not its index), so it is matched against the options
 * after trimming. Two identical options make the key ambiguous and the
 * entry carries a flag so the print page can warn instead of guessing.
 */
export function answerKeyEntry(q: PrintQuestion): AnswerKeyEntry {
  const key = q.key;
  const correct = (key?.correct_answer ?? "").trim();

  if (q.type === "mcq") {
    if (!correct) return { kind: "choice", index: -1, issue: "missing_key" };
    const matches: number[] = [];
    q.options.forEach((option, i) => {
      if (option.trim() === correct) matches.push(i);
    });
    if (matches.length === 0) return { kind: "choice", index: -1, issue: "not_found" };
    const issue: KeyIssue | null =
      matches.length > 1
        ? "ambiguous"
        : q.options.length > MAX_BUBBLE_OPTIONS
          ? "too_many_options"
          : null;
    return { kind: "choice", index: matches[0] ?? -1, issue };
  }

  if (q.type === "true_false") {
    if (correct === "true") return { kind: "true_false", value: true, issue: null };
    if (correct === "false") return { kind: "true_false", value: false, issue: null };
    return { kind: "true_false", value: null, issue: "missing_key" };
  }

  if (q.type === "short_answer") {
    const alternatives = (key?.accepted_alternatives ?? []).map((a) => a.trim()).filter(Boolean);
    return {
      kind: "text",
      answer: correct,
      alternatives,
      issue: correct || alternatives.length > 0 ? null : "missing_key",
    };
  }

  const rubric = (key?.rubric ?? "").trim();
  return { kind: "rubric", rubric, issue: rubric ? null : "missing_key" };
}

/** Questions split for the sheets, original order kept inside each group. */
export function splitForPrint(questions: PrintQuestion[]): {
  bubble: PrintQuestion[];
  writing: PrintQuestion[];
} {
  const sorted = [...questions].sort((a, b) => a.position - b.position);
  return {
    bubble: sorted.filter((q) => isBubbleQuestion(q)),
    writing: sorted.filter((q) => !isBubbleQuestion(q)),
  };
}

/** Sum of marks, rounded like formatMarks. */
export function totalMarks(questions: Pick<PrintQuestion, "marks">[]): number {
  return Math.round(questions.reduce((s, q) => s + (Number(q.marks) || 0), 0) * 100) / 100;
}
