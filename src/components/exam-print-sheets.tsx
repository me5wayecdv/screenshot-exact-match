/**
 * Printable exam pack — rendered into the report page but visible only
 * when printing (the wrapper is `hidden print:block`). Two parts in one
 * print job: the student sheet (from listReportQuestions data, NEVER any
 * key) and the answer key (from getBuilderData's q.key), separated by a
 * forced page break.
 *
 * No server call lives here: the report page passes both already-fetched
 * data sets down as props. The student sheet and the answer key take
 * SEPARATE prop types on purpose, so a key can never reach the student
 * sheet by construction — StudentPrintQuestion has no `key` field at all.
 */
import { useI18n } from "@/lib/i18n";
import { usePilotText } from "@/lib/i18n-pilot";
import {
  answerKeyEntry,
  formatMarks,
  isBubbleQuestion,
  optionLetter,
  totalMarks,
  writingLines,
  type PrintQuestion,
} from "@/lib/print-exam";

/** Student-sheet question: no key field exists on this type at all. */
export type StudentPrintQuestion = {
  id: string;
  position: number;
  type: PrintQuestion["type"];
  prompt: string;
  options: string[];
  marks: number;
};

export type ExamPrintSheetsProps = {
  title: string;
  gradeLevel: string;
  instructions: string;
  /** From listReportQuestionsD1 — keyless by construction. */
  studentQuestions: StudentPrintQuestion[];
  /** From getBuilderDataD1 — carries q.key for the answer sheet only. */
  answerQuestions: PrintQuestion[];
};

/** One empty bubble. A plain bordered span, so print never needs a font. */
function Bubble() {
  return (
    <span
      aria-hidden="true"
      className="inline-block size-4 shrink-0 rounded-full border border-black align-middle"
    />
  );
}

function RuledLines({ count }: { count: number }) {
  return (
    <div className="mt-2 space-y-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="border-b border-black/40" />
      ))}
    </div>
  );
}

function StudentQuestion({ q, index }: { q: StudentPrintQuestion; index: number }) {
  const { t } = useI18n();
  const bubble = isBubbleQuestion(q);
  return (
    <div className="break-inside-avoid border-b border-black/20 py-3">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold">
          {index + 1}. {q.prompt}
        </p>
        <span className="shrink-0 text-xs">
          ({formatMarks(q.marks)} {t("marks")})
        </span>
      </div>
      {q.type === "mcq" && bubble && (
        <div className="mt-2 space-y-1.5">
          {q.options.map((opt, oi) => (
            <div key={oi} className="flex items-center gap-2 text-sm">
              <Bubble />
              <span className="font-medium">{optionLetter(oi)})</span>
              <span>{opt}</span>
            </div>
          ))}
        </div>
      )}
      {q.type === "mcq" && !bubble && (
        <div className="mt-2 space-y-1.5">
          {q.options.map((opt, oi) => (
            <div key={oi} className="flex items-center gap-2 text-sm">
              <span
                aria-hidden="true"
                className="inline-block size-4 shrink-0 border border-black"
              />
              <span>{opt}</span>
            </div>
          ))}
        </div>
      )}
      {q.type === "true_false" && (
        <div className="mt-2 flex gap-6 text-sm">
          <span className="flex items-center gap-2">
            <Bubble /> {t("trueLabel")}
          </span>
          <span className="flex items-center gap-2">
            <Bubble /> {t("falseLabel")}
          </span>
        </div>
      )}
      {(q.type === "short_answer" || q.type === "written") && (
        <RuledLines count={writingLines(q)} />
      )}
    </div>
  );
}

function AnswerRow({ q, index }: { q: PrintQuestion; index: number }) {
  const { t } = useI18n();
  const p = usePilotText();
  const entry = answerKeyEntry(q);
  const issueText =
    entry.issue === "not_found"
      ? p("printKeyNotFound")
      : entry.issue === "ambiguous"
        ? p("printKeyAmbiguous")
        : entry.issue === "too_many_options"
          ? p("printKeyTooMany")
          : entry.issue === "missing_key"
            ? p("printKeyMissing")
            : null;

  let answer = "—";
  if (entry.kind === "choice" && entry.index >= 0) {
    answer = `${optionLetter(entry.index)}) ${q.options[entry.index] ?? ""}`;
  } else if (entry.kind === "true_false" && entry.value !== null) {
    answer = entry.value ? t("trueLabel") : t("falseLabel");
  } else if (entry.kind === "text") {
    answer = [entry.answer, ...entry.alternatives].filter(Boolean).join(" / ") || "—";
  } else if (entry.kind === "rubric") {
    answer = entry.rubric || "—";
  }

  return (
    <div className="break-inside-avoid border-b border-black/20 py-2">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm">
          <span className="font-semibold">{index + 1}.</span> {q.prompt}
        </p>
        <span className="shrink-0 text-xs">({formatMarks(q.marks)})</span>
      </div>
      <p className="mt-1 text-sm font-semibold">
        {p("printAnswerLabel")}: {answer}
      </p>
      {issueText ? <p className="mt-0.5 text-xs italic">⚠ {issueText}</p> : null}
    </div>
  );
}

export function ExamPrintSheets({
  title,
  gradeLevel,
  instructions,
  studentQuestions,
  answerQuestions,
}: ExamPrintSheetsProps) {
  const { t } = useI18n();
  const p = usePilotText();
  const students = [...studentQuestions].sort((a, b) => a.position - b.position);
  const answerOrdered = [...answerQuestions].sort((a, b) => a.position - b.position);
  const total = totalMarks(students);

  return (
    <div className="exam-print-root hidden text-black print:block">
      {/* Part 1 — student sheet. No answer key field can reach this
          section: StudentPrintQuestion does not carry one. */}
      <section className="exam-print-page">
        <header className="border-b-2 border-black pb-3">
          <h1 className="text-lg font-bold">{title}</h1>
          <div className="mt-1 flex flex-wrap justify-between gap-2 text-sm">
            <span>{p("printStudentName")}: ________________________</span>
            <span>
              {gradeLevel ? `${gradeLevel} · ` : ""}
              {t("totalMarks")}: {formatMarks(total)}
            </span>
          </div>
          {instructions ? <p className="mt-2 whitespace-pre-wrap text-sm">{instructions}</p> : null}
        </header>
        <div>
          {students.map((q, i) => (
            <StudentQuestion key={q.id} q={q} index={i} />
          ))}
        </div>
      </section>

      {/* Part 2 — answer key, forced to a new page so the student sheet
          is never handed out with the key attached. */}
      <section className="exam-print-page exam-print-break">
        <header className="border-b-2 border-black pb-3">
          <h1 className="text-lg font-bold">
            {title} — {p("printAnswerKeyTitle")}
          </h1>
          <p className="mt-1 text-sm font-semibold">{p("printAnswerKeyTeacherOnly")}</p>
        </header>
        <div>
          {answerOrdered.map((q, i) => (
            <AnswerRow key={q.id} q={q} index={i} />
          ))}
        </div>
      </section>
    </div>
  );
}
