/**
 * AiGradeSuggestion — per-written-answer "suggest grade" control for the
 * /grading page (slice 1).
 *
 * Behaviour (teacher-final-word, unchanged release gate):
 *  - Renders only for written answers (the parent guards q.type === "written").
 *  - "Suggest" calls the server function suggestGrade; the AI key never
 *    touches this component — the server resolves the teacher's session
 *    from the HttpOnly cookie and re-checks role + assessment ownership.
 *    No token is sent from the browser (D1 port, Phase 2b).
 *  - On success it shows suggested score + Arabic feedback + confidence,
 *    with Accept / Edit / Reject.
 *  - Accept fills the parent's teacher score/feedback fields via onAccept.
 *    It does NOT save to Supabase and does NOT release anything: the teacher
 *    still presses the page's existing "save" / "release" buttons, and the
 *    existing release gate (every question needs a teacher score) is
 *    untouched.
 *  - Edit lets the teacher change score/feedback before applying; Reject
 *    discards the suggestion and returns to the idle button.
 *  - If the server reports AI_NOT_CONFIGURED (or the status probe says the
 *    provider is not configured), the button becomes disabled with a clear
 *    "AI not configured" note instead of failing silently.
 *  - Mockup 2 (2026-12-06): a blank student answer shows a grey "Blank
 *    answer" pill next to the disabled Suggest button, a low-confidence
 *    suggestion shows a bronze-outlined pill, and an empty AI feedback on
 *    a NON-blank answer shows "No additional feedback" instead of the
 *    blank-answer message it used to borrow.
 *
 * Parent wiring (see NOTES.md): render with key={answerId} so switching
 * submissions never leaks one answer's suggestion into another's card.
 * The grading page passes the suggestion persisted for this answer
 * (answers.ai_suggestion, read back by getGradingDetailD1) as
 * `initialSuggestion`: it renders on mount exactly like a fresh
 * suggestion, so a generated suggestion survives a reload. It stays
 * advisory — Accept only fills the parent's score/feedback fields, the
 * teacher still saves and releases. Regenerating replaces the saved
 * suggestion (the server overwrites answers.ai_suggestion).
 */

import { useEffect, useState, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n";
import { usePilotText } from "@/lib/i18n-pilot";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  getAiGradingStatus,
  suggestGrade,
  type AiGradeSuggestion as ServerSuggestion,
} from "@/server/ai-grade";

export type AiGradeAcceptValue = {
  score: number;
  feedback: string;
};

export type AiGradeSuggestionProps = {
  /** answers.id — used as the React key by the parent; see header note. */
  answerId: string;
  questionPrompt: string;
  /** question_keys.rubric (empty string when none). */
  rubric: string;
  /** question_keys.accepted_alternatives (empty array when none). */
  acceptedAlternatives: string[];
  /** answers.response. */
  studentAnswer: string;
  /** questions.marks / answers.max_marks. */
  maxMarks: number;
  /** submissions.assessment_id — enables the server-side ownership check. */
  assessmentId?: string;
  /**
   * The suggestion persisted for this answer (answers.ai_suggestion),
   * already parsed + validated server-side. When present it renders on
   * mount, so a generated suggestion survives a reload. Absent when no
   * suggestion was ever generated (or the stored JSON was unusable).
   */
  initialSuggestion?: ServerSuggestion;
  /**
   * AI-F4 usage linkage: the grading page's question/submission ids.
   * Forwarded to suggestGrade so the usage event is logged with the
   * question it belongs to (previously question_id was always NULL).
   */
  questionId?: string;
  submissionId?: string;
  /**
   * Called on Accept (or on applying an edited suggestion). The parent
   * writes these into its existing score/feedback state, e.g.:
   *   setScores((p) => ({ ...p, [answerId]: String(v.score) }));
   *   setFeedbacks((p) => ({ ...p, [answerId]: v.feedback }));
   * Nothing is saved to Supabase here.
   */
  onAccept: (value: AiGradeAcceptValue) => void;
};

type Phase =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "suggested"; suggestion: ServerSuggestion }
  | { kind: "editing"; suggestion: ServerSuggestion; score: string; feedback: string }
  | { kind: "accepted" }
  | { kind: "needsKey" }
  | { kind: "error"; message: string };

function formatScore(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 100) / 100);
}

/**
 * Local status pill (Mockup 2). Outline only, no fill: the meaning is in
 * the text, the colour only reinforces it.
 * - "blank": neutral grey, a fact about the student's answer.
 * - "low": bronze outline (the sidebar-primary token, the one real bronze
 *   mark in the system), a cue for the teacher to look closer.
 */
function StatusPill({ tone, children }: { tone: "blank" | "low"; children: ReactNode }) {
  const toneClass =
    tone === "low"
      ? "border-sidebar-primary text-foreground"
      : "border-border text-muted-foreground";
  return (
    <span
      className={`inline-flex items-center rounded-sm border px-1.5 py-0.5 text-[0.7rem] font-medium ${toneClass}`}
    >
      {children}
    </span>
  );
}

export function AiGradeSuggestion({
  answerId,
  questionPrompt,
  rubric,
  acceptedAlternatives,
  studentAnswer,
  maxMarks,
  assessmentId,
  initialSuggestion,
  questionId,
  submissionId,
  onAccept,
}: AiGradeSuggestionProps) {
  const { t } = useI18n();
  const p = usePilotText();
  // A persisted suggestion renders on mount exactly like a fresh one;
  // without one the card starts idle. The parent keys by answerId, so a
  // different answer never inherits this state.
  const [phase, setPhase] = useState<Phase>(() =>
    initialSuggestion ? { kind: "suggested", suggestion: initialSuggestion } : { kind: "idle" },
  );
  const blank = !studentAnswer.trim();

  // Probe once: if the server has no AI provider configured, show the
  // disabled state up front — unless a persisted suggestion exists, which
  // stays visible (it was generated when AI was configured). A probe
  // failure is ignored on purpose — the Suggest click will surface the
  // real error instead of disabling a working button.
  useEffect(() => {
    let cancelled = false;
    void getAiGradingStatus({ data: {} })
      .then((res) => {
        if (!cancelled && !res.configured && !initialSuggestion) setPhase({ kind: "needsKey" });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // Probe once per answer card (keyed by answerId upstream); the dep
    // only re-runs the probe if the persisted suggestion itself changes.
  }, [initialSuggestion]);

  async function handleSuggest() {
    setPhase({ kind: "loading" });
    try {
      const result = await suggestGrade({
        data: {
          questionPrompt,
          rubric,
          acceptedAlternatives,
          studentAnswer,
          maxMarks,
          assessmentId,
          // AI-F4: the server persists the suggestion into
          // answers.ai_suggestion for this row (ownership verified
          // server-side); the server resolves submission/question from
          // the answer row, and cross-checks any ids passed below.
          answerId,
          // AI-F4 usage linkage: the grading page passes these so the
          // usage event carries the question it belongs to. The server
          // cross-checks them against the answer row before persisting.
          ...(questionId ? { questionId } : {}),
          ...(submissionId ? { submissionId } : {}),
        },
      });
      if (!result.ok) {
        if (result.code === "AI_NOT_CONFIGURED") {
          setPhase({ kind: "needsKey" });
        } else if (result.code === "UNAUTHORIZED") {
          setPhase({ kind: "error", message: t("aiGradeUnauthorized") });
        } else {
          setPhase({ kind: "error", message: t("aiGradeFailed") });
        }
        return;
      }
      setPhase({ kind: "suggested", suggestion: result.suggestion });
    } catch {
      setPhase({ kind: "error", message: t("aiGradeFailed") });
    }
  }

  function handleAccept(suggestion: ServerSuggestion) {
    onAccept({ score: suggestion.suggestedScore, feedback: suggestion.feedback });
    setPhase({ kind: "accepted" });
  }

  function handleApplyEdit() {
    if (phase.kind !== "editing") return;
    const n = Number(phase.score);
    if (Number.isNaN(n) || n < 0 || n > maxMarks) return;
    onAccept({ score: Math.round(n * 100) / 100, feedback: phase.feedback });
    setPhase({ kind: "accepted" });
  }

  if (phase.kind === "needsKey") {
    return (
      <div className="space-y-2">
        <Button variant="outline" disabled title={t("aiGradeNeedsKey")}>
          {t("aiSuggest")}
        </Button>
        <p className="text-xs text-muted-foreground">{t("aiGradeNeedsKey")}</p>
      </div>
    );
  }

  if (phase.kind === "suggested" || phase.kind === "editing") {
    const s = phase.suggestion;
    const confidenceKey =
      s.confidence === "high"
        ? "aiGradeConfidenceHigh"
        : s.confidence === "low"
          ? "aiGradeConfidenceLow"
          : "aiGradeConfidenceMedium";
    if (phase.kind === "editing") {
      const invalid =
        phase.score.trim() === "" ||
        Number.isNaN(Number(phase.score)) ||
        Number(phase.score) < 0 ||
        Number(phase.score) > maxMarks;
      return (
        <div className="space-y-2 rounded-md border p-3">
          <p className="text-sm font-medium">{t("aiGradeSuggestedScore")}</p>
          <Input
            type="number"
            min={0}
            max={maxMarks}
            step="any"
            value={phase.score}
            onChange={(e) => setPhase({ ...phase, score: e.target.value })}
            aria-label={t("score")}
          />
          <Textarea
            value={phase.feedback}
            onChange={(e) => setPhase({ ...phase, feedback: e.target.value })}
            aria-label={t("feedback")}
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={invalid} onClick={handleApplyEdit}>
              {t("useSuggestion")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPhase({ kind: "suggested", suggestion: s })}
            >
              {t("cancel")}
            </Button>
          </div>
        </div>
      );
    }
    return (
      <div className="space-y-2 rounded-md border p-3">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium">
            {t("aiSuggestion")} · {t("aiGradeSuggestedScore")}: {formatScore(s.suggestedScore)} /{" "}
            {formatScore(maxMarks)} · {t(confidenceKey)}
          </p>
          {blank ? (
            <StatusPill tone="blank">{p("aiGradeBlankBadge")}</StatusPill>
          ) : s.confidence === "low" ? (
            <StatusPill tone="low">{p("aiGradeLowConfidenceBadge")}</StatusPill>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground" dir="auto">
          {s.feedback || (blank ? t("aiGradeEmptyAnswer") : p("aiGradeNoFeedback"))}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => handleAccept(s)}>
            {t("approve")}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              setPhase({
                kind: "editing",
                suggestion: s,
                score: String(s.suggestedScore),
                feedback: s.feedback,
              })
            }
          >
            {t("edit")}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setPhase({ kind: "idle" })}>
            {t("reject")}
          </Button>
        </div>
      </div>
    );
  }

  if (phase.kind === "accepted") {
    return (
      <div className="space-y-2">
        <p className="text-xs text-muted-foreground">{t("aiGradeApplied")}</p>
        <Button size="sm" variant="outline" onClick={() => setPhase({ kind: "idle" })}>
          {t("aiSuggest")}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          disabled={phase.kind === "loading" || blank}
          title={blank ? t("aiGradeEmptyAnswer") : undefined}
          onClick={handleSuggest}
        >
          {phase.kind === "loading" ? t("aiWorking") : t("aiSuggest")}
        </Button>
        {blank && <StatusPill tone="blank">{p("aiGradeBlankBadge")}</StatusPill>}
      </div>
      {phase.kind === "error" && <p className="text-xs text-destructive">{phase.message}</p>}
    </div>
  );
}
