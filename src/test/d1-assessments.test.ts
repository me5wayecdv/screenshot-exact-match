/**
 * Tests for the D1 assessments server functions (src/server/d1-assessments.ts).
 * Uses a dispatch fake for D1Database (same pattern as
 * src/test/d1-take-gate.test.ts): the fake answers each query shape
 * from in-memory rows and records every SQL string + bound params, so
 * the tests prove the ownership checks and the publish rule without a
 * Worker binding or a live D1.
 */
import { describe, expect, it } from "vitest";
import {
  getBuilderData,
  getStudentHome,
  listTeacherAssessments,
  setAssessmentStatus,
  setAudienceEveryone,
  toggleAssignment,
} from "@/server/d1-assessments";
import type { D1Database, D1Statement } from "@/server/d1-auth-store";

type State = {
  assessments: Record<string, { teacher_id: string; status: string; audience_mode: string }>;
  questions: Record<
    string,
    { prompt: string; type: string; options: string; correct_answer: string; rubric: string }[]
  >;
  approved: Record<string, string[]>; // teacherId -> studentIds
  assignments: Set<string>; // `${assessmentId}:${studentId}`

  /**
   * group_exams rows encoded as `${groupId}:${assessmentId}`.
   * Reading by assessment uses the suffix after the colon.
   */
  groupExams: Set<string>;

  /**
   * group_members rows. The key is `${groupId}:${studentId}`.
   * Keep status explicit so the JOIN dispatch can exclude pending and
   * rejected members exactly like the production SQL.
   */
  groupMembers: Map<
    string,
    {
      groupId: string;
      studentId: string;
      status: "pending" | "approved" | "rejected";
    }
  >;

  seen: string[];
  runs: { sql: string; params: unknown[] }[];
};

function fakeDb(state: State): D1Database {
  const stmt = (kind: string, params: unknown[]): D1Statement => {
    const first = async <T>(): Promise<T | null> => {
      if (kind === "assessment") {
        const row = state.assessments[params[0] as string];
        if (!row || row.teacher_id !== params[1]) return null;
        return row as unknown as T;
      }
      if (kind === "link") {
        const approved = state.approved[params[0] as string] ?? [];
        return approved.includes(params[1] as string) ? ({ one: 1 } as unknown as T) : null;
      }
      if (kind === "count-assignments") {
        const id = params[0] as string;
        let n = 0;
        for (const key of state.assignments) if (key.startsWith(`${id}:`)) n++;
        return { n } as unknown as T;
      }
      if (kind === "count-submissions") return { n: 0 } as unknown as T;
      return null;
    };
    const all = async <T>(): Promise<{ results?: T[] }> => {
      if (kind === "questions") {
        const rows = state.questions[params[0] as string] ?? [];
        return { results: rows as unknown as T[] };
      }
      if (kind === "subjects") return { results: [] };
      if (kind === "roster") {
        const ids = state.approved[params[0] as string] ?? [];
        return {
          results: ids.map((student_id) => ({
            student_id,
            full_name: student_id,
            status: "approved",
            requested_at: null,
          })) as unknown as T[],
        };
      }
      if (kind === "approved-list") {
        const ids = state.approved[params[0] as string] ?? [];
        return { results: ids.map((student_id) => ({ student_id })) as unknown as T[] };
      }
      if (kind === "assigned") {
        const id = params[0] as string;
        const ids = [...state.assignments]
          .filter((k) => k.startsWith(`${id}:`))
          .map((k) => k.split(":")[1]!);
        return { results: ids.map((student_id) => ({ student_id })) as unknown as T[] };
      }
      if (kind === "teacher-list") {
        return {
          results: [
            {
              id: "a1",
              title: "Exam 1",
              status: "draft",
              due_at: null,
              created_at: "2026-11-01T00:00:00.000Z",
              subject_name: null,
            },
            {
              id: "a2",
              title: "Exam 2",
              status: "published",
              due_at: null,
              created_at: "2026-11-02T00:00:00.000Z",
              subject_name: "Math",
            },
          ] as unknown as T[],
        };
      }
      if (kind === "student-assessments") {
        return {
          results: [
            {
              id: "a1",
              title: "Exam 1",
              instructions: "",
              due_at: null,
              starts_at: null,
              status: "published",
            },
          ] as unknown as T[],
        };
      }
      if (kind === "student-lessons") return { results: [] };
      if (kind === "pending") return { results: [] };
      if (kind === "group-ids-for-assessment") {
        const assessmentId = params[0] as string;
        return {
          results: [...state.groupExams]
            .filter((key) => key.endsWith(`:${assessmentId}`))
            .map((key) => ({
              group_id: key.slice(0, key.length - assessmentId.length - 1),
            })) as unknown as T[],
        };
      }
      if (kind === "approved-members-for-assessment") {
        const assessmentId = params[0] as string;
        const linkedGroupIds = new Set(
          [...state.groupExams]
            .filter((key) => key.endsWith(`:${assessmentId}`))
            .map((key) => key.slice(0, key.length - assessmentId.length - 1)),
        );
        // Set dedup mirrors SELECT DISTINCT: a student in two linked
        // groups is returned once.
        const approvedStudentIds = new Set(
          [...state.groupMembers.values()]
            .filter(
              (member) =>
                linkedGroupIds.has(member.groupId) && member.status === "approved",
            )
            .map((member) => member.studentId),
        );
        return {
          results: [...approvedStudentIds].map((studentId) => ({
            student_id: studentId,
          })) as unknown as T[],
        };
      }
      return { results: [] };
    };
    const run = async (): Promise<unknown> => {
      if (kind === "run") {
        // run() statements are recorded by prepare(); nothing to apply
        // here except assignment inserts, handled in prepare's wrapper.
      }
      return undefined;
    };
    return { bind: () => stmt(kind, params), first, all, run } as unknown as D1Statement;
  };
  return {
    prepare(sql: string): D1Statement {
      state.seen.push(sql);
      let kind = "unknown";
      if (sql.startsWith("SELECT * FROM assessments")) kind = "assessment";
      else if (
        sql.includes("FROM teacher_students") &&
        sql.includes("status = 'approved'") &&
        sql.includes("SELECT 1")
      )
        kind = "link";
      else if (sql.startsWith("SELECT COUNT(*) AS n FROM assessment_assignments"))
        kind = "count-assignments";
      else if (sql.startsWith("SELECT COUNT(*) AS n FROM submissions")) kind = "count-submissions";
      else if (sql.includes("FROM questions q LEFT JOIN question_keys")) kind = "questions";
      else if (sql.includes("FROM subjects WHERE teacher_id")) kind = "subjects";
      else if (sql.includes("status = 'pending'")) kind = "pending";
      else if (sql.includes("FROM teacher_students ts LEFT JOIN profiles")) kind = "roster";
      else if (sql.startsWith("SELECT student_id FROM teacher_students")) kind = "approved-list";
      else if (sql.startsWith("SELECT student_id FROM assessment_assignments")) kind = "assigned";
      else if (sql.includes("FROM assessments a LEFT JOIN subjects")) kind = "teacher-list";
      else if (sql.includes("FROM assessment_assignments aa JOIN assessments"))
        kind = "student-assessments";
      else if (sql.includes("FROM lesson_enrollments e")) kind = "student-lessons";
      else if (sql.startsWith("SELECT full_name")) kind = "profile";
      else if (sql.startsWith("SELECT COUNT(*) AS n FROM teacher_students")) kind = "links-count";
      else if (
        sql.includes("SELECT DISTINCT gm.student_id") &&
        sql.includes("FROM group_members gm") &&
        sql.includes("JOIN group_exams ge ON ge.group_id = gm.group_id") &&
        sql.includes("WHERE ge.assessment_id = ?") &&
        sql.includes("gm.status = 'approved'")
      )
        kind = "approved-members-for-assessment";
      else if (
        sql.includes("SELECT group_id FROM group_exams") &&
        sql.includes("WHERE assessment_id = ?")
      )
        kind = "group-ids-for-assessment";
      else kind = "run";
      let params: unknown[] = [];
      const base = stmt(kind, params);
      return {
        bind: (...p: unknown[]) => {
          params = p;
          // Apply mutation statements to the in-memory state so later
          // reads (e.g. the publish reach count) see the write.
          if (sql.startsWith("INSERT OR IGNORE INTO assessment_assignments")) {
            state.assignments.add(`${p[0]}:${p[1]}`);
            state.runs.push({ sql, params: p });
          } else if (sql.startsWith("DELETE FROM assessment_assignments")) {
            state.assignments.delete(`${p[0]}:${p[1]}`);
            state.runs.push({ sql, params: p });
          } else if (sql.startsWith("UPDATE assessments SET status")) {
            const row = state.assessments[p[3] as string];
            if (row) {
              row.status = p[0] as string;
              if (p[2]) row.audience_mode = p[2] as string;
            }
            state.runs.push({ sql, params: p });
          } else if (sql.startsWith("UPDATE assessments SET audience_mode")) {
            // Two shapes share this prefix: setAudienceEveryone's literal
            // `SET audience_mode = 'auto_all'` (binds id, teacherId) and
            // toggleAssignment's parameterized `SET audience_mode = ?`
            // (binds mode, id, teacherId).
            if (sql.includes("audience_mode = 'auto_all'")) {
              const row = state.assessments[p[0] as string];
              if (row) row.audience_mode = "auto_all";
            } else {
              const row = state.assessments[p[1] as string];
              if (row) row.audience_mode = p[0] as string;
            }
            state.runs.push({ sql, params: p });
          } else if (
            sql.startsWith("INSERT INTO audit_log") ||
            sql.startsWith("INSERT INTO assessments")
          ) {
            state.runs.push({ sql, params: p });
          }
          return stmt(kind, params);
        },
        first: base.first,
        all: base.all,
        run: base.run,
      } as unknown as D1Statement;
    },
  };
}

function baseState(): State {
  return {
    assessments: {
      ex1: { teacher_id: "teacher-1", status: "draft", audience_mode: "explicit" },
    },
    questions: {
      ex1: [
        {
          prompt: "2 + 2?",
          type: "mcq",
          options: '["3","4"]',
          correct_answer: "4",
          rubric: "",
        },
      ],
    },
    approved: { "teacher-1": ["student-a", "student-b"] },
    assignments: new Set(),
    groupExams: new Set<string>(),
    groupMembers: new Map<
      string,
      {
        groupId: string;
        studentId: string;
        status: "pending" | "approved" | "rejected";
      }
    >(),
    seen: [],
    runs: [],
  };
}

describe("d1-assessments: ownership", () => {
  it("a non-owner teacher gets NOT_FOUND, never another teacher's builder data", async () => {
    const state = baseState();
    const db = fakeDb(state);
    await expect(getBuilderData(db, "teacher-2", "ex1")).rejects.toThrow("NOT_FOUND");
    // No question/key row was ever selected for the non-owner: the
    // ownership check runs first and throws.
    expect(state.seen.some((sql) => sql.includes("question_keys"))).toBe(false);
  });

  it("a non-owner teacher cannot publish another teacher's assessment", async () => {
    const db = fakeDb(baseState());
    await expect(setAssessmentStatus(db, "teacher-2", "ex1", "published")).rejects.toThrow(
      "NOT_FOUND",
    );
  });

  it("toggleAssignment refuses a student who is not approved-linked", async () => {
    const state = baseState();
    const db = fakeDb(state);
    await expect(toggleAssignment(db, "teacher-1", "ex1", "student-z", true)).rejects.toThrow(
      "NOT_FOUND",
    );
    expect([...state.assignments].length).toBe(0);
  });
});

describe("d1-assessments: publish rule", () => {
  it("publishing with no selection auto-assigns all approved students", async () => {
    const state = baseState();
    const db = fakeDb(state);
    const result = await setAssessmentStatus(db, "teacher-1", "ex1", "published");
    expect(result.mode).toBe("auto_all");
    expect(result.reach).toBe(2);
    expect(state.assignments.has("ex1:student-a")).toBe(true);
    expect(state.assignments.has("ex1:student-b")).toBe(true);
    expect(state.assessments["ex1"]?.audience_mode).toBe("auto_all");
  });

  it("publishing a strict subset never widens it", async () => {
    const state = baseState();
    state.assignments.add("ex1:student-a");
    const db = fakeDb(state);
    const result = await setAssessmentStatus(db, "teacher-1", "ex1", "published");
    expect(result.mode).toBe("explicit");
    expect(result.reach).toBe(1);
    expect(state.assignments.has("ex1:student-b")).toBe(false);
  });

  it("publishing with no approved students is blocked", async () => {
    const state = baseState();
    state.approved = { "teacher-1": [] };
    const db = fakeDb(state);
    await expect(setAssessmentStatus(db, "teacher-1", "ex1", "published")).rejects.toThrow(
      "PUBLISH_NO_STUDENTS",
    );
    expect(state.assessments["ex1"]?.status).toBe("draft");
  });

  it("publishing with no questions is blocked", async () => {
    const state = baseState();
    state.questions = { ex1: [] };
    const db = fakeDb(state);
    await expect(setAssessmentStatus(db, "teacher-1", "ex1", "published")).rejects.toThrow(
      "PUBLISH_NO_QUESTIONS",
    );
  });

  it("publishing an incomplete question is blocked", async () => {
    const state = baseState();
    state.questions = {
      ex1: [{ prompt: "2 + 2?", type: "mcq", options: '["4"]', correct_answer: "4", rubric: "" }],
    };
    const db = fakeDb(state);
    await expect(setAssessmentStatus(db, "teacher-1", "ex1", "published")).rejects.toThrow(
      "PUBLISH_INCOMPLETE",
    );
  });

  it("an invalid transition is rejected", async () => {
    const state = baseState();
    state.assessments["ex1"]!.status = "archived";
    const db = fakeDb(state);
    await expect(setAssessmentStatus(db, "teacher-1", "ex1", "published")).rejects.toThrow(
      "INVALID_TRANSITION",
    );
  });
});

describe("C-2 grouped assessment audience", () => {
  it("publishes grouped auto_all only to approved linked-group members and deletes stale outside assignments", async () => {
    const state = baseState();

    // Both students are approved teacher links, but only student-a is an
    // approved member of the assessment's linked group.
    state.groupExams.add("group-1:ex1");
    state.groupMembers.set("group-1:student-a", {
      groupId: "group-1",
      studentId: "student-a",
      status: "approved",
    });
    state.groupMembers.set("group-1:student-b", {
      groupId: "group-1",
      studentId: "student-b",
      status: "pending",
    });

    // Simulate a stale wide assignment created before the grouped-audience
    // fix. Publishing must delete it before calculating coverage.
    state.assignments.add("ex1:student-b");

    const db = fakeDb(state);
    const result = await setAssessmentStatus(db, "teacher-1", "ex1", "published");

    expect(result).toEqual({
      reach: 1,
      mode: "auto_all",
    });

    expect(state.assignments.has("ex1:student-a")).toBe(true);
    expect(state.assignments.has("ex1:student-b")).toBe(false);
    expect([...state.assignments].filter((key) => key.startsWith("ex1:")).sort()).toEqual([
      "ex1:student-a",
    ]);

    expect(state.assessments["ex1"]).toMatchObject({
      status: "published",
      audience_mode: "auto_all",
    });
  });

  it("setAudienceEveryone tops up only approved linked-group members and deletes stale outside assignments", async () => {
    const state = baseState();

    state.groupExams.add("group-1:ex1");
    state.groupMembers.set("group-1:student-a", {
      groupId: "group-1",
      studentId: "student-a",
      status: "approved",
    });
    state.groupMembers.set("group-1:student-b", {
      groupId: "group-1",
      studentId: "student-b",
      status: "pending",
    });

    // student-b is an approved teacher link, but not an approved member
    // of any group linked to ex1.
    state.assignments.add("ex1:student-b");

    const db = fakeDb(state);
    const result = await setAudienceEveryone(db, "teacher-1", "ex1");

    expect(result).toEqual({ count: 1 });

    expect(state.assignments.has("ex1:student-a")).toBe(true);
    expect(state.assignments.has("ex1:student-b")).toBe(false);
    expect([...state.assignments].filter((key) => key.startsWith("ex1:")).sort()).toEqual([
      "ex1:student-a",
    ]);

    expect(state.assessments["ex1"]?.audience_mode).toBe("auto_all");
  });

  it("keeps ungrouped setAudienceEveryone behaviour unchanged", async () => {
    const state = baseState();
    const db = fakeDb(state);

    // No group_exams rows: "everyone" still means every approved student
    // linked to teacher-1.
    const result = await setAudienceEveryone(db, "teacher-1", "ex1");

    expect(result).toEqual({ count: 2 });

    expect(state.assignments.has("ex1:student-a")).toBe(true);
    expect(state.assignments.has("ex1:student-b")).toBe(true);
    expect([...state.assignments].filter((key) => key.startsWith("ex1:")).sort()).toEqual([
      "ex1:student-a",
      "ex1:student-b",
    ]);

    expect(state.assessments["ex1"]?.audience_mode).toBe("auto_all");
  });

  it("keeps ungrouped auto_all publish behaviour unchanged", async () => {
    const state = baseState();
    const db = fakeDb(state);

    const result = await setAssessmentStatus(db, "teacher-1", "ex1", "published");

    expect(result).toEqual({
      reach: 2,
      mode: "auto_all",
    });

    expect(state.assignments.has("ex1:student-a")).toBe(true);
    expect(state.assignments.has("ex1:student-b")).toBe(true);
    expect([...state.assignments].filter((key) => key.startsWith("ex1:")).sort()).toEqual([
      "ex1:student-a",
      "ex1:student-b",
    ]);

    expect(state.assessments["ex1"]).toMatchObject({
      status: "published",
      audience_mode: "auto_all",
    });
  });

  it("toggleAssignment refuses an approved teacher-linked student outside every linked group", async () => {
    const state = baseState();

    state.groupExams.add("group-1:ex1");
    state.groupMembers.set("group-1:student-a", {
      groupId: "group-1",
      studentId: "student-a",
      status: "approved",
    });

    // student-b is approved in state.approved["teacher-1"], so the
    // teacher_students ownership check passes. It must still fail the
    // grouped-audience check because student-b is not an approved member
    // of any linked group.
    const db = fakeDb(state);

    await expect(
      toggleAssignment(db, "teacher-1", "ex1", "student-b", true),
    ).rejects.toThrow("NOT_FOUND");

    expect(state.assignments.has("ex1:student-b")).toBe(false);
    expect([...state.assignments].filter((key) => key.startsWith("ex1:"))).toEqual([]);
  });

  it("toggleAssignment allows an approved member of a linked group", async () => {
    const state = baseState();

    state.groupExams.add("group-1:ex1");
    state.groupMembers.set("group-1:student-a", {
      groupId: "group-1",
      studentId: "student-a",
      status: "approved",
    });

    const db = fakeDb(state);

    await toggleAssignment(db, "teacher-1", "ex1", "student-a", true);

    expect(state.assignments.has("ex1:student-a")).toBe(true);
    expect(state.assignments.has("ex1:student-b")).toBe(false);
    expect([...state.assignments].filter((key) => key.startsWith("ex1:")).sort()).toEqual([
      "ex1:student-a",
    ]);

    // The only eligible grouped student is now assigned, so coverage is
    // complete for the effective audience.
    expect(state.assessments["ex1"]?.audience_mode).toBe("auto_all");
  });

  it("blocks publishing when linked groups have no approved linked members", async () => {
    const state = baseState();

    // ex1 is linked to group-1, but the group has no members at all,
    // so the effective audience is empty even though teacher-1 has
    // approved students.
    state.groupExams.add("group-1:ex1");

    const db = fakeDb(state);

    await expect(setAssessmentStatus(db, "teacher-1", "ex1", "published")).rejects.toThrow(
      "PUBLISH_NO_STUDENTS",
    );
    expect(state.assessments["ex1"]?.status).toBe("draft");
  });
});

describe("d1-assessments: lists and student home", () => {
  it("lists the teacher's own assessments", async () => {
    const db = fakeDb(baseState());
    const result = await listTeacherAssessments(db, "teacher-1", 0, 20);
    expect(result.rows.map((r) => r.id)).toEqual(["a1", "a2"]);
    expect(result.rows[1]?.subjectName).toBe("Math");
  });

  it("student home query enforces assigned + published/closed + group rule in SQL", async () => {
    const state = baseState();
    const db = fakeDb(state);
    const home = await getStudentHome(db, "student-a", 0, 0);
    expect(home.assessments.map((a) => a.id)).toEqual(["a1"]);
    const studentSql = state.seen.find((sql) =>
      sql.includes("FROM assessment_assignments aa JOIN assessments"),
    );
    expect(studentSql).toBeDefined();
    expect(studentSql).toContain("status IN ('published', 'closed')");
    expect(studentSql).toContain("group_exams");
    expect(studentSql).toContain("status = 'approved'");
    // Drafts are never in the student payload.
    expect(home.assessments.every((a) => a.status !== "draft")).toBe(true);
  });
});
