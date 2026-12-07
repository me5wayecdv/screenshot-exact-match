/**
 * Audience scope (fail-closed) — the 2026-12 change.
 *
 * Before this change an assessment with no linked group admitted any
 * student who had an assignment row, which is the fail-open hole behind
 * C-2. Closing it outright would lock out every student on an assessment
 * that already exists, so the rule is now explicit per assessment:
 *
 *   legacy_open   today's behaviour, kept for every row the migration
 *                 finds (assignment row alone admits).
 *   group_closed  assignment row alone admits nobody; an approved
 *                 membership of a linked group is required, and an
 *                 assessment with no links has an empty audience.
 *
 * These tests pin both directions: an existing ungrouped assessment keeps
 * admitting its assigned students after the migration, and a new one does
 * not.
 */
import { describe, expect, it } from "vitest";
import { canTakeAssessment } from "@/server/d1-take-gate";
import {
  assessmentAudienceFilter,
  filterEnrolled,
  normalizeAudienceScope,
} from "@/server/d1-assessment-audience";
import type { D1Database, D1Statement } from "@/server/d1-auth-store";

const ASSESSMENT = "a1";
const STUDENT = "s1";
const OTHER = "s2";
const NOW = "2026-12-07T10:00:00.000Z";

type FakeData = {
  /** audience_scope of the assessment row. Omitted = column absent. */
  scope?: string;
  assigned?: string[];
  groupLinks?: string[];
  approved?: string[];
};

function fakeDb(data: FakeData): D1Database {
  const stmt = (kind: string, params: unknown[]): D1Statement => {
    const first = async <T>(): Promise<T | null> => {
      if (kind === "scope") {
        const row =
          data.scope === undefined ? { audience_scope: null } : { audience_scope: data.scope };
        return row as unknown as T;
      }
      if (kind === "assessment") {
        return { status: "published", starts_at: null, due_at: null } as unknown as T;
      }
      if (kind === "assignment") {
        return (data.assigned ?? []).includes(params[1] as string)
          ? ({ one: 1 } as unknown as T)
          : null;
      }
      if (kind === "student-member") {
        return (data.approved ?? []).includes(params[1] as string)
          ? ({ one: 1 } as unknown as T)
          : null;
      }
      return null;
    };
    const all = async <T>(): Promise<{ results?: T[] }> => {
      if (kind === "links") {
        return {
          results: (data.groupLinks ?? []).map((group_id) => ({ group_id }) as unknown as T),
        };
      }
      if (kind === "members") {
        return {
          results: (data.approved ?? []).map((student_id) => ({ student_id }) as unknown as T),
        };
      }
      return { results: [] };
    };
    return {
      bind: () => stmt(kind, params),
      first,
      all,
      run: async () => undefined,
    } as unknown as D1Statement;
  };
  return {
    prepare(sql: string): D1Statement {
      // The set query and the single-row query both read group_members, so
      // the DISTINCT one is matched first.
      const kind = sql.includes("SELECT DISTINCT gm.student_id")
        ? "members"
        : sql.includes("audience_scope")
          ? "scope"
          : sql.includes("FROM group_members gm")
            ? "student-member"
            : sql.includes("FROM group_exams")
              ? "links"
              : sql.includes("FROM assessment_assignments")
                ? "assignment"
                : sql.includes("FROM assessments")
                  ? "assessment"
                  : "unknown";
      let params: unknown[] = [];
      const s = stmt(kind, params);
      return {
        bind: (...p: unknown[]) => {
          params = p;
          return stmt(kind, params);
        },
        first: s.first,
        all: s.all,
        run: s.run,
      } as unknown as D1Statement;
    },
  } as unknown as D1Database;
}

describe("audience scope after the migration", () => {
  it("an existing ungrouped assessment keeps admitting its assigned student", async () => {
    // This is the row the migration produces: audience_scope = 'legacy_open'.
    const db = fakeDb({ scope: "legacy_open", assigned: [STUDENT] });
    await expect(canTakeAssessment(db, STUDENT, ASSESSMENT, NOW)).resolves.toEqual({
      allowed: true,
    });
  });

  it("a new ungrouped assessment does not admit an assigned student", async () => {
    // createAssessment writes 'group_closed': the assignment row that the
    // everyone-publish path just created is not enough on its own.
    const db = fakeDb({ scope: "group_closed", assigned: [STUDENT] });
    await expect(canTakeAssessment(db, STUDENT, ASSESSMENT, NOW)).resolves.toEqual({
      allowed: false,
      reason: "NOT_GROUP_MEMBER",
    });
  });

  it("a grouped assessment admits an approved member under either scope", async () => {
    for (const scope of ["legacy_open", "group_closed"]) {
      const db = fakeDb({ scope, assigned: [STUDENT], groupLinks: ["g1"], approved: [STUDENT] });
      await expect(canTakeAssessment(db, STUDENT, ASSESSMENT, NOW)).resolves.toEqual({
        allowed: true,
      });
    }
  });

  it("a grouped assessment denies an assigned student who is not an approved member", async () => {
    const db = fakeDb({
      scope: "group_closed",
      assigned: [STUDENT],
      groupLinks: ["g1"],
      approved: [OTHER],
    });
    await expect(canTakeAssessment(db, STUDENT, ASSESSMENT, NOW)).resolves.toEqual({
      allowed: false,
      reason: "NOT_GROUP_MEMBER",
    });
  });
});

describe("enrolled set (the Durable Object's rule)", () => {
  it("keeps the assigned list for an open ungrouped assessment", async () => {
    const db = fakeDb({ scope: "legacy_open" });
    const filter = await assessmentAudienceFilter(db, ASSESSMENT);
    expect(filterEnrolled([STUDENT, OTHER], filter)).toEqual([STUDENT, OTHER]);
  });

  it("is empty for a closed ungrouped assessment", async () => {
    const db = fakeDb({ scope: "group_closed" });
    const filter = await assessmentAudienceFilter(db, ASSESSMENT);
    expect(filterEnrolled([STUDENT, OTHER], filter)).toEqual([]);
  });

  it("keeps only approved members for a grouped assessment", async () => {
    const db = fakeDb({ scope: "legacy_open", groupLinks: ["g1"], approved: [STUDENT] });
    const filter = await assessmentAudienceFilter(db, ASSESSMENT);
    expect(filterEnrolled([STUDENT, OTHER], filter)).toEqual([STUDENT]);
  });
});

describe("normalizeAudienceScope", () => {
  it("reads a missing value as legacy_open", () => {
    // A row that predates the column can only have had legacy behaviour.
    expect(normalizeAudienceScope(undefined)).toBe("legacy_open");
    expect(normalizeAudienceScope(null)).toBe("legacy_open");
    expect(normalizeAudienceScope("")).toBe("legacy_open");
    expect(normalizeAudienceScope("explicit")).toBe("legacy_open");
  });

  it("keeps group_closed", () => {
    expect(normalizeAudienceScope("group_closed")).toBe("group_closed");
  });
});
