import { SchoolGradeSelect } from "@/components/school-grade-select";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowUp, ArrowDown, Trash2, Plus } from "lucide-react";
import {
  addQuestionD1,
  copyBankQuestionD1,
  deleteQuestionD1,
  getBuilderDataD1,
  listQuestionBankD1,
  moveQuestionD1,
  setAssessmentStatusD1,
  setAudienceEveryoneD1,
  toggleAssignmentD1,
  updateAssessmentMetaD1,
  updateQuestionD1,
  type AssessmentStatus,
  type BuilderAssessment,
  type BuilderQuestion,
  type QuestionType,
} from "@/server/d1-assessments";
import { useI18n, translateError, formatDate } from "@/lib/i18n";
import { PageHeader, Panel, Pill, statusTone } from "@/components/ui-kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { WhatsAppAutoSendToggle } from "@/components/whatsapp-auto-send-toggle";
import { missingAssignments, modeFromCoverage, planPublishAudience } from "@/lib/audience";

type QType = QuestionType;
type Status = AssessmentStatus;

export const Route = createFileRoute("/_authenticated/assessments/$id")({
  head: () => ({
    meta: [
      { title: "Assessment builder · Qayyimni" },
      { name: "description", content: "Edit questions, answer keys and assignments." },
    ],
  }),
  component: Builder,
});

function useBuilderData(id: string) {
  return useQuery({
    queryKey: ["builder", id],
    queryFn: async () => {
      // D1 (Phase 2): ownership is enforced server-side (teacher_id =
      // session user); a non-owner gets NOT_FOUND, never another
      // teacher's assessment, questions, or keys.
      const data = await getBuilderDataD1({ data: { assessmentId: id } });
      return {
        a: data.assessment,
        // QuestionEditor reads q.question_keys; the D1 shape calls it key.
        questions: data.questions.map((q) => ({ ...q, question_keys: q.key })),
        subjects: data.subjects,
        students: data.students,
        assigned: new Set(data.assignedIds),
        // Server-computed: the same list publish will use, so the panel,
        // the counts and the publish refusal cannot disagree.
        audience: data.audience,
        submissionCount: data.submissionCount,
      };
    },
  });
}

function Builder() {
  const { id } = Route.useParams();
  const [step, setStep] = useState(0);
  const [dirtySections, setDirtySections] = useState<Set<string>>(new Set());
  const onDirty = useCallback((id: string, dirty: boolean) => {
    setDirtySections((prev) => {
      if (prev.has(id) === dirty) return prev;
      const next = new Set(prev);
      if (dirty) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);
  const { t, lang } = useI18n();
  const qc = useQueryClient();
  const { data, isLoading, error } = useBuilderData(id);
  const refresh = () => qc.invalidateQueries({ queryKey: ["builder", id] });
  const navigate = useNavigate();
  /** "Save as draft": the exam already IS a draft, so this just leaves
      the builder for the exams list, where drafts stay visible. */
  const goToList = () => void navigate({ to: "/groups" });

  if (isLoading) return <p className="text-muted-foreground">{t("loading")}</p>;
  if (error || !data) return <p>{t("notFound")}</p>;
  const { a, questions } = data;
  const locked = data.submissionCount > 0;
  const isDraft = a.status === "draft";
  const flow =
    lang === "ar"
      ? {
          details: "تفاصيل الاختبار",
          questions: "الأسئلة",
          audience: "إتاحة للطلاب",
          preparing: "قيد الإعداد - لا يظهر للطلاب",
          next: "حفظ التفاصيل والمتابعة",
          publish: "إتاحة الاختبار للطلاب",
          dirty: "احفظ التعديلات أولا قبل المتابعة.",
          back: "رجوع",
          ready: "راجع الأسئلة والطلاب، ثم اختر إتاحة الاختبار. لن يظهر لهم قبل هذه الخطوة.",
          empty: "أضف سؤالا واحفظه أولا.",
          saved: "حفظ السؤال",
          saveDraft: "حفظ كمسودة",
          settings: "الوقت والمحاولات والتعليمات",
          settingsHint: "إعدادات إضافية",
          basics: "تفاصيل الاختبار",
        }
      : {
          details: "Exam details",
          questions: "Questions",
          audience: "Make available",
          preparing: "In preparation - hidden from students",
          next: "Save details and continue",
          publish: "Make exam available to students",
          dirty: "Save your changes before continuing.",
          back: "Back",
          ready:
            "Review questions and students, then make the exam available. It stays hidden until then.",
          empty: "Add and save a question first.",
          saved: "Save question",
          saveDraft: "Save as draft",
          settings: "Time, attempts and instructions",
          settingsHint: "Additional settings",
          basics: "Exam details",
        };
  const total = questions.reduce((s, q) => s + Number(q.marks), 0);
  // Bound once, after the guard: hoisted function declarations below do not
  // see the narrowing of `data`, but these consts carry it.
  // The audience publish will really use. For a grouped assessment the
  // server returns its approved group members here, so a student who is
  // linked to the teacher but has not joined the group yet is not counted
  // as a recipient - the panel and the publish refusal read one list.
  const audienceIds = data.audience.ids;
  const audienceSet = new Set(audienceIds);
  const notJoined = data.students.filter((st) => !audienceSet.has(st.student_id));
  const assignedIds = data.assigned;
  const unassigned = missingAssignments(audienceIds, assignedIds);

  /**
   * Publish is the one transition that decides who can see the exam, so it
   * is the one that must not be able to produce a "published but invisible"
   * row. Order matters:
   *   1. block when the teacher has no linked students (nobody to publish to);
   *   2. run the server transition (it validates questions and, on current
   *      schemas, auto-assigns everyone when no cohort was picked);
   *   3. close the gap for older schemas / students linked since: assign the
   *      missing linked students when the audience is "everyone", and record
   *      audience_mode so late joiners keep arriving.
   * A subset selection is never widened.
   */
  async function setStatus(s: Status) {
    // The audience is derived from the rows that exist, never from
    // a.audience_mode (its DB default is 'explicit', which used to be
    // mistaken for a deliberate choice).
    const plan = planPublishAudience({ linkedIds: audienceIds, assignedIds });
    if (s === "published" && dirtySections.size > 0) {
      toast.error(flow.dirty);
      return;
    }
    if (s === "published") {
      if (plan.blocked === "no_students") {
        // Name the students the panel is showing, so the refusal and the
        // list cannot contradict each other.
        const names = notJoined.map((st) => st.full_name || "—").join("، ");
        toast.error(names ? `${t("publishNoStudents")} ${names}` : t("publishNoStudents"));
        return;
      }
      if (plan.mode === "explicit") {
        // A strict subset: allowed, but say out loud who will NOT see it.
        toast.warning(
          t("publishPartial", {
            assigned: String(assignedIds.size),
            total: String(audienceIds.length),
          }),
        );
      }
    }
    // D1 (Phase 2): the server re-derives the audience from approved
    // links + current assignments, enforces the transition table and
    // the publish completeness checks, and returns the true reach
    // counted from assignment rows — no re-read, no duplicate-key
    // toast. KNOWN V1 GROUP EDGE: publish widening ignores group_exams
    // links (see d1-assessments.ts header); the take gate blocks
    // non-members separately.
    let result: { reach: number; mode: string | null };
    try {
      result = await setAssessmentStatusD1({ data: { assessmentId: id, status: s } });
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message.includes("PUBLISH_NO_STUDENTS")) return void toast.error(t("publishNoStudents"));
      return void toast.error(translateError(err, lang));
    }
    if (s === "published" && plan.blocked === null) {
      if (result.reach === 0) {
        toast.error(t("publishReachZero"));
      } else {
        toast.success(t("publishReach", { count: String(result.reach) }));
      }
    }
    refresh();
  }

  /** Switch an already-published assessment to "everyone" and top it up. */
  async function makeAudienceEveryone() {
    try {
      const result = await setAudienceEveryoneD1({ data: { assessmentId: id } });
      toast.success(t("audienceEveryoneNow", { count: String(result.count) }));
    } catch (err) {
      toast.error(translateError(err, lang));
    }
    refresh();
  }

  async function addQuestion(type: QType) {
    // The server creates the question AND its key (correct_answer
    // "true" for true_false, "" otherwise) in one owner-checked call.
    try {
      await addQuestionD1({ data: { assessmentId: id, type } });
    } catch (err) {
      return void toast.error(translateError(err, lang));
    }
    refresh();
  }
  async function move(idx: number, dir: -1 | 1) {
    const other = questions[idx + dir];
    if (!other) return;
    const cur = questions[idx]!;
    try {
      await moveQuestionD1({ data: { questionId: cur.id, dir } });
    } catch (err) {
      return void toast.error(translateError(err, lang));
    }
    refresh();
  }
  async function toggleAssign(studentId: string, on: boolean) {
    try {
      await toggleAssignmentD1({ data: { assessmentId: id, studentId, on } });
    } catch (err) {
      return void toast.error(translateError(err, lang));
    }
    refresh();
  }

  const transitions: Record<Status, { to: Status; label: string; variant?: "outline" }[]> = {
    draft: [{ to: "published", label: t("publish") }],
    published: [
      { to: "closed", label: t("close"), variant: "outline" },
      ...(locked
        ? []
        : [{ to: "draft" as Status, label: t("unpublish"), variant: "outline" as const }]),
    ],
    closed: [
      { to: "published", label: t("reopen"), variant: "outline" },
      { to: "archived", label: t("archive"), variant: "outline" },
    ],
    archived: [{ to: "closed", label: t("reopen"), variant: "outline" }],
  };

  return (
    <>
      <PageHeader
        title={a.title}
        subtitle={
          <span className="flex items-center gap-2">
            <Pill t={statusTone[a.status]}>
              {isDraft ? flow.preparing : t(`st_${a.status}` as never)}
            </Pill>
            {t("totalMarks")}: {total} · {t("questions")}: {questions.length}
          </span>
        }
        actions={
          <>
            {!isDraft &&
              transitions[a.status].map((tr) => (
                <Button key={tr.to} variant={tr.variant} onClick={() => setStatus(tr.to)}>
                  {tr.label}
                </Button>
              ))}
          </>
        }
      />
      {isDraft && (
        <nav
          aria-label={lang === "ar" ? "خطوات إعداد الاختبار" : "Exam setup steps"}
          className="mb-6 grid grid-cols-3 gap-2"
        >
          {[flow.details, flow.questions, flow.audience].map((label, index) => (
            <button
              key={label}
              type="button"
              aria-current={step === index ? "step" : undefined}
              disabled={
                (index !== step && dirtySections.size > 0) ||
                (index === 2 && questions.length === 0)
              }
              onClick={() => setStep(index)}
              className={`min-h-14 rounded-lg border px-2 py-3 text-sm font-medium ${step === index ? "border-primary bg-primary/10 text-primary" : "bg-card text-muted-foreground"} disabled:opacity-40`}
            >
              <span className="mb-1 block text-xs">{index + 1}</span>
              {label}
            </button>
          ))}
        </nav>
      )}
      <div className={isDraft ? "space-y-6" : "grid gap-6 lg:grid-cols-[1fr_320px]"}>
        <div className="space-y-6">
          <div hidden={isDraft && step !== 0}>
            <MetaEditor
              key={JSON.stringify([
                a.title,
                a.instructions,
                a.grade_level,
                a.subject_id,
                a.due_at,
                a.starts_at,
                a.duration_minutes,
                a.max_attempts,
              ])}
              a={a}
              subjects={data.subjects}
              onSaved={refresh}
              onContinue={isDraft ? () => setStep(1) : undefined}
              onSaveDraft={isDraft ? goToList : undefined}
              onDirty={onDirty}
            />
          </div>
          <div hidden={isDraft && step !== 1} className="space-y-6">
            {locked && <p className="rounded-md bg-warning/20 p-3 text-sm">{t("lockedNote")}</p>}
            {isDraft && questions.length === 0 && (
              <Panel>
                <p className="mb-3 text-sm">
                  {lang === "ar"
                    ? "عندك ملف الدرس؟ ابدأ اختبارا جديدا منه، أو أضف الأسئلة يدويا هنا."
                    : "Have a lesson file? Start a new exam from it, or add questions manually here."}
                </p>
                <Button asChild variant="outline">
                  <Link to="/assessments/generate">
                    {lang === "ar" ? "رفع PDF وتوليد الأسئلة" : "Upload PDF and generate questions"}
                  </Link>
                </Button>
              </Panel>
            )}
            {questions.map((q, i) => (
              <QuestionEditor
                key={q.id}
                q={q}
                index={i}
                count={questions.length}
                locked={locked}
                onMove={(d) => move(i, d)}
                onChanged={refresh}
                onDirty={onDirty}
              />
            ))}
            {!locked && (
              <>
                <Panel>
                  <p className="mb-3 text-sm font-medium">{t("addQuestion")}</p>
                  <div className="flex flex-wrap gap-2">
                    {(["mcq", "true_false", "short_answer", "written"] as QType[]).map((ty) => (
                      <Button key={ty} variant="outline" size="sm" onClick={() => addQuestion(ty)}>
                        <Plus className="h-4 w-4" aria-hidden /> {t(`q_${ty}` as never)}
                      </Button>
                    ))}
                  </div>
                </Panel>
                <details className="rounded-lg border bg-card p-4">
                  <summary className="cursor-pointer text-sm font-medium">
                    {lang === "ar" ? "استخدام سؤال سابق" : "Reuse a previous question"}
                  </summary>
                  <div className="mt-4">
                    <QuestionBank
                      assessmentId={id}
                      positionBase={questions.length}
                      onAdded={refresh}
                    />
                  </div>
                </details>
              </>
            )}
            {isDraft && (
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="outline"
                  disabled={dirtySections.size > 0}
                  onClick={() => setStep(0)}
                >
                  {flow.back}
                </Button>
                <Button variant="outline" disabled={dirtySections.size > 0} onClick={goToList}>
                  {flow.saveDraft}
                </Button>
                {dirtySections.size > 0 ? (
                  <p role="status" className="text-sm text-muted-foreground">
                    {flow.dirty}
                  </p>
                ) : questions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{flow.empty}</p>
                ) : null}
              </div>
            )}
          </div>
        </div>
        <aside hidden={isDraft && step !== 2}>
          <Panel>
            <h2 className="mb-3 font-semibold">{t("assignTo")}</h2>
            {/* Why a "missing" assessment is usually not a bug: RLS only
                shows a student an assessment that is published AND assigned
                to them, so a published exam with zero assignments is
                invisible to every student. Say it here, next to the fix. */}
            {a.status === "published" && data.assigned.size === 0 ? (
              <p role="status" className="mb-3 rounded-md bg-warning/25 p-3 text-sm">
                {t("publishedNotAssigned")}
              </p>
            ) : null}
            {a.status === "draft" ? (
              <p className="mb-3 rounded-md bg-muted p-3 text-sm text-muted-foreground">
                {flow.ready}
              </p>
            ) : null}
            {data.students.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noStudents")}</p>
            ) : (
              <ul className="space-y-2">
                {data.students.map((s) => (
                  <li key={s.student_id} className="flex items-center gap-2">
                    <Checkbox
                      id={`s-${s.student_id}`}
                      checked={data.assigned.has(s.student_id)}
                      onCheckedChange={(v) => toggleAssign(s.student_id, !!v)}
                    />
                    <label htmlFor={`s-${s.student_id}`} className="text-sm">
                      {s.full_name || "—"}
                    </label>
                    {audienceSet.has(s.student_id) ? null : (
                      <span className="text-xs text-muted-foreground">
                        {lang === "ar"
                          ? `لسه ما انضمش للمجموعة — ${t("groupCodeHint")}${
                              data.audience.groupCode ? ` (${data.audience.groupCode})` : ""
                            }`
                          : `Not in the group yet — ${t("groupCodeHint")}${
                              data.audience.groupCode ? ` (${data.audience.groupCode})` : ""
                            }`}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {isDraft && data.students.length > 0 && (
              <p className="mt-3 rounded-md bg-muted p-3 text-sm">
                {data.assigned.size === 0
                  ? lang === "ar"
                    ? `سيظهر لكل طلابك المرتبطين (${audienceIds.length}). حدد أسماء فقط لو عايز مجموعة محددة.`
                    : `Available to all linked students (${audienceIds.length}). Select names only for a specific group.`
                  : lang === "ar"
                    ? `سيظهر للطلاب المحددين فقط (${data.assigned.size}).`
                    : `Available only to selected students (${data.assigned.size}).`}
              </p>
            )}
            {!isDraft && data.students.length > 0 ? (
              <p className="mt-3 text-xs text-muted-foreground">
                {t("assignedCount", {
                  assigned: String(data.assigned.size),
                  total: String(data.students.length),
                })}
              </p>
            ) : null}
            {a.status !== "draft" && unassigned.length > 0 ? (
              <div className="mt-3 space-y-2 rounded-md bg-info/15 p-3">
                {a.audience_mode === "auto_all" ? (
                  <>
                    <p className="text-xs">{t("audienceHasNewStudents")}</p>
                    <Button size="sm" variant="outline" onClick={makeAudienceEveryone}>
                      {t("audienceSyncNow")}
                    </Button>
                  </>
                ) : (
                  <>
                    {/* 'explicit' means a real subset — never widen it
                        silently. Offer the switch instead, because a
                        subset that just happens to cover everyone who was
                        linked at publish time is indistinguishable from
                        "everyone" once somebody new joins. */}
                    <p className="text-xs">{t("audienceExplicitNote")}</p>
                    <Button size="sm" variant="outline" onClick={makeAudienceEveryone}>
                      {t("audienceMakeEveryone")}
                    </Button>
                  </>
                )}
              </div>
            ) : null}
            {a.due_at && (
              <p className="mt-4 text-xs text-muted-foreground">
                {t("dueAt")}: {formatDate(a.due_at, lang)}
              </p>
            )}
            {isDraft && (
              <div className="mt-6 space-y-3 border-t pt-4">
                <p className="text-sm">
                  {t("questions")}: {questions.length} · {t("totalMarks")}: {total}
                </p>
                {dirtySections.size > 0 && (
                  <p role="status" className="text-sm text-destructive">
                    {flow.dirty}
                  </p>
                )}
                {data.students.length === 0 && (
                  <Button asChild variant="outline">
                    <Link to="/students">{lang === "ar" ? "إضافة طلاب" : "Add students"}</Link>
                  </Button>
                )}
                {data.students.length > 0 && audienceIds.length === 0 && (
                  <p role="status" className="rounded-md bg-warning/25 p-3 text-sm">
                    {t("publishNoStudents")}
                    {data.audience.groupCode ? ` (${data.audience.groupCode})` : ""}
                  </p>
                )}
                <div className="flex flex-wrap gap-3">
                  <Button variant="outline" onClick={() => setStep(1)}>
                    {flow.back}
                  </Button>
                  <Button
                    disabled={
                      questions.length === 0 || dirtySections.size > 0 || audienceIds.length === 0
                    }
                    onClick={() => setStatus("published")}
                  >
                    {flow.publish}
                  </Button>
                  <Button variant="outline" disabled={dirtySections.size > 0} onClick={goToList}>
                    {flow.saveDraft}
                  </Button>
                </div>
              </div>
            )}
          </Panel>
        </aside>
      </div>
    </>
  );
}

/**
 * Question bank (D1, Phase 2): reuse questions from the teacher's own
 * earlier assessments. The server scopes the list by
 * assessments.teacher_id = session user (the old RLS
 * "teacher manages questions" rule, now a code check), so no
 * cross-teacher leakage is possible. Copying inserts a NEW question
 * + key into this assessment (the source is never linked or moved),
 * so edits here never affect the original assessment. Hidden while
 * locked, like addQuestion.
 */
function QuestionBank({
  assessmentId,
  positionBase,
  onAdded,
}: {
  assessmentId: string;
  positionBase: number;
  onAdded: () => void;
}) {
  const { t, lang } = useI18n();
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const { data: bank = [] } = useQuery({
    queryKey: ["question-bank", assessmentId],
    queryFn: async () => listQuestionBankD1({ data: { assessmentId } }),
  });

  const q = search.trim().toLowerCase();
  const visible = q ? bank.filter((b) => b.prompt.toLowerCase().includes(q)) : bank;

  async function copy(b: (typeof bank)[number]) {
    setBusyId(b.id);
    try {
      await copyBankQuestionD1({
        data: {
          assessmentId,
          sourceQuestionId: b.id,
          position: positionBase,
        },
      });
      toast.success(t("bankAdded"));
      onAdded();
    } catch (err) {
      toast.error(translateError(err, lang));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Panel className="space-y-3">
      <p className="text-sm font-medium">{t("bankTitle")}</p>
      <p className="text-xs text-muted-foreground">{t("bankHint")}</p>
      <Input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t("bankSearch")}
      />
      {visible.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("bankEmpty")}</p>
      ) : (
        <ul className="space-y-2">
          {visible.map((b) => (
            <li key={b.id} className="flex items-start justify-between gap-2 rounded-md border p-2">
              <div className="min-w-0">
                <p className="truncate text-sm">{b.prompt}</p>
                <p className="text-xs text-muted-foreground">
                  {t(`q_${b.type}` as never)} · {b.assessmentTitle ?? "—"}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={busyId !== null}
                onClick={() => void copy(b)}
              >
                {t("bankAdd")}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

type A = BuilderAssessment;
function toLocalInput(d: string | null) {
  if (!d) return "";
  const dt = new Date(d);
  return new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function MetaEditor({
  a,
  subjects,
  onSaved,
  onContinue,
  onSaveDraft,
  onDirty,
}: {
  a: A;
  subjects: { id: string; name: string }[];
  onSaved: () => void;
  onContinue?: (() => void) | undefined;
  onSaveDraft?: (() => void) | undefined;
  onDirty: (id: string, dirty: boolean) => void;
}) {
  const { t, lang } = useI18n();
  const [f, setF] = useState({
    title: a.title,
    instructions: a.instructions,
    grade_level: a.grade_level,
    subject_id: a.subject_id ?? "",
    due_at: toLocalInput(a.due_at),
    starts_at: toLocalInput(a.starts_at),
    duration_minutes: a.duration_minutes != null ? String(a.duration_minutes) : "",
    max_attempts: String(a.max_attempts ?? 1),
  });
  const original = {
    title: a.title,
    instructions: a.instructions,
    grade_level: a.grade_level,
    subject_id: a.subject_id ?? "",
    due_at: toLocalInput(a.due_at),
    starts_at: toLocalInput(a.starts_at),
    duration_minutes: a.duration_minutes != null ? String(a.duration_minutes) : "",
    max_attempts: String(a.max_attempts ?? 1),
  };
  const [newSubject, setNewSubject] = useState("");
  const dirty = JSON.stringify(f) !== JSON.stringify(original) || !!newSubject.trim();
  useEffect(() => {
    onDirty("meta", dirty);
    return () => onDirty("meta", false);
  }, [dirty, onDirty]);
  const [busy, setBusy] = useState(false);
  // Inline Arabic validation under each field (aria-live via role=alert),
  // instead of the browser's English bubble or a silent no-op.
  const [errors, setErrors] = useState<{
    title?: string | undefined;
    newSubject?: string | undefined;
  }>({});
  async function save(after: "continue" | "draft") {
    const nextErrors: { title?: string; newSubject?: string } = {};
    if (!f.title.trim()) nextErrors.title = t("titleRequired");
    if (f.subject_id === "__new__" && !newSubject.trim())
      nextErrors.newSubject = t("newSubjectRequired");
    setErrors(nextErrors);
    if (nextErrors.title || nextErrors.newSubject) return;
    setBusy(true);
    try {
      // The server creates a new teacher-owned subject when
      // newSubject is set, then updates the assessment — one
      // owner-checked call, no client-side subject insert.
      await updateAssessmentMetaD1({
        data: {
          assessmentId: a.id,
          title: f.title.trim(),
          instructions: f.instructions,
          gradeLevel: f.grade_level,
          subjectId: f.subject_id === "__new__" || !f.subject_id ? null : f.subject_id,
          newSubjectName: newSubject.trim() || null,
          dueAt: f.due_at ? new Date(f.due_at).toISOString() : null,
          startsAt: f.starts_at ? new Date(f.starts_at).toISOString() : null,
          durationMinutes: f.duration_minutes.trim()
            ? Math.max(1, parseInt(f.duration_minutes, 10) || 1)
            : null,
          maxAttempts: Math.max(1, parseInt(f.max_attempts, 10) || 1),
        },
      });
      setNewSubject("");
    } catch (err) {
      setBusy(false);
      return void toast.error(translateError(err, lang));
    }
    setBusy(false);
    toast.success(t("save"));
    onSaved();
    if (after === "draft") {
      onSaveDraft?.();
    } else {
      onContinue?.();
    }
  }
  return (
    <Panel className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5 md:col-span-2">
          <Label htmlFor="m-title">{t("title")}</Label>
          <Input
            dir="auto"
            className="text-start"
            id="m-title"
            value={f.title}
            maxLength={200}
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? "m-title-error" : undefined}
            onChange={(e) => {
              setF({ ...f, title: e.target.value });
              if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
            }}
          />
          {errors.title ? (
            <p id="m-title-error" role="alert" className="text-sm text-destructive">
              {errors.title}
            </p>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="m-subj">{t("subject")}</Label>
          <select
            id="m-subj"
            className="h-9 w-full rounded-md border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            value={f.subject_id}
            onChange={(e) => {
              setF({ ...f, subject_id: e.target.value });
              if (errors.newSubject) setErrors((prev) => ({ ...prev, newSubject: undefined }));
            }}
          >
            <option value="">—</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
            <option value="__new__">{t("newSubjectOption")}</option>
          </select>
          {f.subject_id === "__new__" && (
            <div className="space-y-1.5 pt-1.5">
              <Label htmlFor="m-new-subj">{t("newSubject")}</Label>
              <Input
                id="m-new-subj"
                value={newSubject}
                maxLength={80}
                aria-invalid={errors.newSubject ? true : undefined}
                aria-describedby={errors.newSubject ? "m-new-subj-error" : undefined}
                onChange={(e) => {
                  setNewSubject(e.target.value);
                  if (errors.newSubject) setErrors((prev) => ({ ...prev, newSubject: undefined }));
                }}
              />
              {errors.newSubject ? (
                <p id="m-new-subj-error" role="alert" className="text-sm text-destructive">
                  {errors.newSubject}
                </p>
              ) : null}
            </div>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="m-grade">{t("gradeLevel")}</Label>
          <SchoolGradeSelect
            id="m-grade"
            value={f.grade_level}
            onChange={(value) => setF({ ...f, grade_level: value })}
          />
        </div>
      </div>
      <fieldset className="rounded-md border p-4">
        <legend className="px-1 text-sm font-medium">
          {lang === "ar" ? "الوقت والمحاولات والتعليمات" : "Time, attempts and instructions"}
        </legend>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="m-due">{t("dueAt")}</Label>
            <Input
              id="m-due"
              type="datetime-local"
              dir="ltr"
              value={f.due_at}
              onChange={(e) => setF({ ...f, due_at: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="m-starts">{t("startsAt")}</Label>
            <Input
              id="m-starts"
              type="datetime-local"
              dir="ltr"
              value={f.starts_at}
              onChange={(e) => setF({ ...f, starts_at: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="m-duration">{t("durationMinutes")}</Label>
            <Input
              id="m-duration"
              type="number"
              min={1}
              placeholder={t("durationUnlimited")}
              value={f.duration_minutes}
              onChange={(e) => setF({ ...f, duration_minutes: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="m-attempts">{t("maxAttempts")}</Label>
            <Input
              id="m-attempts"
              type="number"
              min={1}
              value={f.max_attempts}
              onChange={(e) => setF({ ...f, max_attempts: e.target.value })}
            />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="m-ins">{t("instructions")}</Label>
            <Textarea
              dir="auto"
              className="text-start [unicode-bidi:plaintext]"
              id="m-ins"
              rows={3}
              value={f.instructions}
              maxLength={4000}
              onChange={(e) => setF({ ...f, instructions: e.target.value })}
            />
          </div>
        </div>
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void save("continue")} disabled={busy}>
          {busy
            ? t("saving")
            : onContinue
              ? lang === "ar"
                ? "حفظ التفاصيل والمتابعة"
                : "Save details and continue"
              : lang === "ar"
                ? "حفظ التفاصيل"
                : "Save details"}
        </Button>
        {onSaveDraft ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => void save("draft")}
            disabled={busy}
          >
            {lang === "ar" ? "حفظ كمسودة" : "Save as draft"}
          </Button>
        ) : null}
      </div>
      {/* Per-assessment WhatsApp auto-send (default OFF). The builder
          query selects assessments.* so the new column arrives without
          a query change, once the migration + types land. */}
      {!onContinue && (
        <WhatsAppAutoSendToggle assessmentId={a.id} initialValue={a.auto_whatsapp_send === 1} />
      )}
    </Panel>
  );
}

type Q = BuilderQuestion & { question_keys: BuilderQuestion["key"] };

function QuestionEditor({
  q,
  index,
  count,
  locked,
  onMove,
  onChanged,
  onDirty,
}: {
  q: Q;
  index: number;
  count: number;
  locked: boolean;
  onMove: (d: -1 | 1) => void;
  onChanged: () => void;
  onDirty: (id: string, dirty: boolean) => void;
}) {
  const { t, lang } = useI18n();
  const key = q.question_keys;
  const [prompt, setPrompt] = useState(q.prompt);
  const [marks, setMarks] = useState(String(q.marks));
  const [objective, setObjective] = useState(q.objective);
  const [difficulty, setDifficulty] = useState(q.difficulty ?? "medium");
  const [options, setOptions] = useState<string[]>(q.options ?? []);
  const [correct, setCorrect] = useState(key?.correct_answer ?? "");
  const [alts, setAlts] = useState((key?.accepted_alternatives ?? []).join("\n"));
  const [rubric, setRubric] = useState(key?.rubric ?? "");
  const [explanation, setExplanation] = useState(key?.explanation ?? "");
  const [dirty, setDirty] = useState(false);
  useEffect(
    () => setDirty(true),
    [prompt, marks, objective, options, correct, alts, rubric, explanation, difficulty],
  );
  useEffect(() => setDirty(false), []);
  useEffect(() => {
    onDirty(q.id, dirty);
    return () => onDirty(q.id, false);
  }, [q.id, dirty, onDirty]);

  async function save() {
    const m = Number(marks);
    if (!(m > 0))
      return void toast.error(
        lang === "ar" ? "الدرجة يجب أن تكون أكبر من صفر." : "Marks must be greater than zero.",
      );
    const cleanOpts = options.map((o) => o.trim());
    if (
      q.type === "mcq" &&
      (cleanOpts.filter(Boolean).length < 2 ||
        !cleanOpts.includes(correct.trim()) ||
        !correct.trim())
    )
      return void toast.error(
        lang === "ar"
          ? "أضف خيارين على الأقل وحدد الإجابة الصحيحة."
          : "Add at least two options and mark the correct one.",
      );
    try {
      // One owner-checked server call updates the question AND its
      // key; the server re-validates marks and the mcq rule.
      await updateQuestionD1({
        data: {
          questionId: q.id,
          prompt: prompt.trim(),
          marks: m,
          objective: objective.trim(),
          options: cleanOpts.filter(Boolean),
          difficulty,
          correctAnswer: correct.trim(),
          acceptedAlternatives: alts
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          rubric: rubric.trim(),
          explanation: explanation.trim(),
          type: q.type,
        },
      });
    } catch (err) {
      return void toast.error(translateError(err, lang));
    }
    setDirty(false);
    toast.success(t("save"));
    onChanged();
  }
  async function del() {
    try {
      await deleteQuestionD1({ data: { questionId: q.id } });
    } catch (err) {
      return void toast.error(translateError(err, lang));
    }
    onChanged();
  }

  return (
    <Panel className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-primary">
          {t("question")} {index + 1} · {t(`q_${q.type}` as never)}
        </span>
        {!locked && (
          <span className="flex gap-1">
            <Button
              size="icon"
              variant="ghost"
              aria-label="up"
              disabled={index === 0}
              onClick={() => onMove(-1)}
            >
              <ArrowUp className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label="down"
              disabled={index === count - 1}
              onClick={() => onMove(1)}
            >
              <ArrowDown className="h-4 w-4" />
            </Button>
            <Button size="icon" variant="ghost" aria-label={t("delete")} onClick={del}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </span>
        )}
      </div>
      <fieldset disabled={locked} className="space-y-4">
        <div className="space-y-1.5">
          <Label>{t("prompt")}</Label>
          <Textarea
            rows={2}
            dir="auto"
            className="text-start [unicode-bidi:plaintext]"
            value={prompt}
            maxLength={4000}
            onChange={(e) => setPrompt(e.target.value)}
          />
        </div>
        {q.type === "mcq" && (
          <div className="space-y-2">
            <Label>
              {t("options")} — {t("correct")}
            </Label>
            {options.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  type="radio"
                  name={`c-${q.id}`}
                  aria-label={t("correct")}
                  checked={!!o.trim() && correct === o.trim()}
                  onChange={() => setCorrect(o.trim())}
                />
                <Input
                  dir="auto"
                  className="text-start"
                  value={o}
                  maxLength={500}
                  onChange={(e) => {
                    const n = [...options];
                    if (correct === o.trim()) setCorrect(e.target.value.trim());
                    n[i] = e.target.value;
                    setOptions(n);
                  }}
                />
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={t("remove")}
                  onClick={() => setOptions(options.filter((_, j) => j !== i))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button size="sm" variant="outline" onClick={() => setOptions([...options, ""])}>
              {t("addOption")}
            </Button>
          </div>
        )}
        {q.type === "true_false" && (
          <div className="flex gap-4">
            {["true", "false"].map((v) => (
              <label key={v} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name={`tf-${q.id}`}
                  checked={correct === v}
                  onChange={() => setCorrect(v)}
                />{" "}
                {v === "true" ? t("trueLabel") : t("falseLabel")}
              </label>
            ))}
          </div>
        )}
        {q.type === "short_answer" && (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t("correct")}</Label>
              <Input
                dir="auto"
                className="text-start"
                value={correct}
                maxLength={500}
                onChange={(e) => setCorrect(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("alternatives")}</Label>
              <Textarea
                dir="auto"
                className="text-start [unicode-bidi:plaintext]"
                rows={2}
                value={alts}
                onChange={(e) => setAlts(e.target.value)}
              />
            </div>
          </div>
        )}
        {q.type === "written" && (
          <div className="space-y-1.5">
            <Label>{t("rubric")}</Label>
            <Textarea
              rows={4}
              dir="auto"
              className="text-start [unicode-bidi:plaintext]"
              value={rubric}
              maxLength={4000}
              placeholder={t("rubricHint")}
              onChange={(e) => setRubric(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">{t("rubricHint")}</p>
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-1.5">
            <Label>{t("marks")}</Label>
            <Input
              type="number"
              min={0.5}
              step={0.5}
              dir="ltr"
              value={marks}
              onChange={(e) => setMarks(e.target.value)}
            />
          </div>
        </div>
        <details className="rounded-md border p-3">
          <summary className="cursor-pointer text-sm font-medium">
            {lang === "ar"
              ? "هدف السؤال والصعوبة والشرح"
              : "Learning objective, difficulty and explanation"}
          </summary>
          <div className="mt-4 space-y-4">
            {" "}
            <div className="space-y-1.5 md:col-span-2">
              <Label>{t("objective")}</Label>
              <Input
                dir="auto"
                className="text-start"
                value={objective}
                maxLength={300}
                onChange={(e) => setObjective(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("difficulty")}</Label>
              <select
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
              >
                <option value="easy">{t("genDiffEasy")}</option>
                <option value="medium">{t("genDiffMedium")}</option>
                <option value="hard">{t("genDiffHard")}</option>
              </select>
            </div>
            {q.type !== "written" && (
              <div className="space-y-1.5">
                <Label>{t("explanation")}</Label>
                <Input
                  dir="auto"
                  className="text-start"
                  value={explanation}
                  maxLength={1000}
                  onChange={(e) => setExplanation(e.target.value)}
                />
              </div>
            )}
          </div>
        </details>
        {!locked && (
          <Button onClick={save} disabled={!dirty} variant={dirty ? "default" : "secondary"}>
            {dirty
              ? lang === "ar"
                ? "حفظ السؤال"
                : "Save question"
              : lang === "ar"
                ? "السؤال محفوظ"
                : "Question saved"}
          </Button>
        )}
      </fieldset>
    </Panel>
  );
}
