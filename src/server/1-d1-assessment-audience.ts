/**
 * Shared student-audience filter for an assessment (system-design
 * consolidation, 2026-12).
 *
 * "Who may take this assessment" used to be written out independently in
 * several server places. Those copies had to be kept in lockstep by hand,
 * which is exactly how the C-2 group-leak slipped in.
 *
 * The rule, unchanged:
 *   - A student needs an assessment_assignments row to take an exam.
 *   - If the assessment has NO group_exams links, that assignment row is
 *     sufficient on its own.
 *   - If the assessment has ONE OR MORE group_exams links, the student
 *     must also be an APPROVED member of at least one linked group. A
 *     stale assignment row is not enough once a group link exists.
 *
 * This module answers only the group half. The assignment-row check stays
 * with each caller, because the gate and the loader read assignments in
 * different shapes (a single existence check vs. the full assigned list
 * for the Durable Object cache).
 *
 * Callers today: src/server/d1-take-gate.ts asks about ONE student and
 * gets a three-way answer; src/server/take-session-logic.ts loadExamConfig
 * asks for the enrolled set. The rule is still written out separately in
 * d1-group-exams.ts (publish/assign), d1-assessments.ts
 * (effectiveAudienceIds), d1-groups.ts and d1-students.ts. Moving those
 * onto this module is the next step, so this comment must not claim they
 * already read it.
 *
 * Trust boundary: group_exams rows are ground truth here. That is sound
 * because a link is only inserted after d1-group-exams.ts has checked that
 * the caller owns the group AND the assessment, so no link can join
 * another teacher's group to an assessment. A future path that inserts
 * links without that check would turn this module into the hole.
 *
 * The membership predicate is written ONCE (MEMBER_WHERE): the single-row
 * check and the set query below cannot drift apart.
 */

import type { D1Database } from "@/server/d1-auth-store";

/** Approved members of any group linked to the assessment. Binds one
 *  parameter, the assessment id; a caller may append its own condition
 *  after it. */
const MEMBER_WHERE =
  "FROM group_members gm " +
  "JOIN group_exams ge ON ge.group_id = gm.group_id " +
  "WHERE ge.assessment_id = ? AND gm.status = 'approved'";

const LINKED_GROUPS_SQL = "SELECT group_id FROM group_exams WHERE assessment_id = ?";

export type AudienceFilter = {
  /** True when the assessment has at least one group_exams link. When
   *  false, an assignment row alone admits the student. */
  hasGroupLinks: boolean;
  /** Approved members across every linked group (empty when
   *  hasGroupLinks is false). A student is in the grouped audience only
   *  if their id is in this set. */
  approvedMemberIds: Set<string>;
};

/**
 * The answer for one student. Deliberately NOT a boolean: "ungrouped" is
 * not "member", so a caller cannot read this as permission and skip the
 * assignment check. Only "not_member" denies.
 */
export type StudentGroupAudience = "ungrouped" | "member" | "not_member";

/**
 * Resolve the group half of an assessment's audience as a set, for
 * callers that need the whole list (the Durable Object's enrolled set).
 *
 * Two D1 reads at most: the group-link existence read, then (only when
 * links exist) a single DISTINCT JOIN for the approved member set.
 */
export async function assessmentAudienceFilter(
  db: D1Database,
  assessmentId: string,
): Promise<AudienceFilter> {
  const links = await db
    .prepare(LINKED_GROUPS_SQL)
    .bind(assessmentId)
    .all<{ group_id: string }>();
  const hasGroupLinks = (links.results ?? []).length > 0;
  if (!hasGroupLinks) {
    return { hasGroupLinks: false, approvedMemberIds: new Set() };
  }
  const members = await db
    .prepare("SELECT DISTINCT gm.student_id " + MEMBER_WHERE)
    .bind(assessmentId)
    .all<{ student_id: string }>();
  return {
    hasGroupLinks: true,
    approvedMemberIds: new Set((members.results ?? []).map((row) => row.student_id)),
  };
}

/**
 * Resolve the group half for ONE student.
 *
 * Two D1 reads at most, and the membership read returns a single row: a
 * one-student question must never pull a whole cohort into memory.
 */
export async function studentGroupAudience(
  db: D1Database,
  assessmentId: string,
  studentId: string,
): Promise<StudentGroupAudience> {
  const links = await db
    .prepare(LINKED_GROUPS_SQL)
    .bind(assessmentId)
    .all<{ group_id: string }>();
  if ((links.results ?? []).length === 0) return "ungrouped";
  const member = await db
    .prepare("SELECT 1 AS one " + MEMBER_WHERE + " AND gm.student_id = ? LIMIT 1")
    .bind(assessmentId, studentId)
    .first<{ one: number }>();
  return member ? "member" : "not_member";
}

/**
 * Narrow an assigned-student list to the grouped audience.
 *
 * Ungrouped assessments return a copy of the assigned list unchanged.
 * Grouped assessments keep only assigned students who are approved
 * members of a linked group — the Durable Object's enrolled-set rule.
 */
export function filterEnrolled(assigned: string[], filter: AudienceFilter): string[] {
  if (!filter.hasGroupLinks) return [...assigned];
  return assigned.filter((studentId) => filter.approvedMemberIds.has(studentId));
}
