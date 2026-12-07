/**
 * Shared student-audience filter for an assessment (system-design
 * consolidation, 2026-12).
 *
 * "Who may take this assessment" used to be written out independently in
 * several server places. Those copies had to be kept in lockstep by hand,
 * which is exactly how the C-2 group-leak slipped in.
 *
 * The rule:
 *   - A student needs an assessment_assignments row to take an exam.
 *   - If the assessment has NO group_exams links, that assignment row is
 *     sufficient only when the assessment's audience_scope is
 *     'legacy_open'. Under 'group_closed' an assessment with no linked
 *     group has an EMPTY audience: nobody takes it until the teacher
 *     links a group.
 *   - If the assessment has ONE OR MORE group_exams links, the student
 *     must also be an APPROVED member of at least one linked group. A
 *     stale assignment row is not enough once a group link exists.
 *
 * audience_scope exists because the ungrouped branch used to be the whole
 * rule: an assignment row alone admitted the student. That is fail-open
 * (C-2), and flipping it outright would lock out every student on an
 * assessment that already exists. Migration
 * 20261207120000_assessment_audience_scope.sql leaves every existing row
 * on 'legacy_open', and the application writes 'group_closed' for
 * assessments created from now on. A row that carries no value at all
 * (an older fixture, a query that does not select the column) reads as
 * 'legacy_open', which is the only behaviour such a row can have had.
 *
 * This module answers only the group half. The assignment-row check stays
 * with each caller, because the gate and the loader read assignments in
 * different shapes (a single existence check vs. the full assigned list
 * for the Durable Object cache).
 *
 * Callers today: d1-take-gate.ts asks about ONE student and gets a
 * four-way answer; take-session-logic.ts loadExamConfig asks for the
 * enrolled set; d1-assessments.ts effectiveAudienceIds and
 * d1-group-exams.ts ask for the approved-member set; d1-groups.ts and
 * d1-students.ts use AUTO_ASSIGN_SCOPE_SQL. No server file writes the
 * group rule out by hand any more.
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

/** Read only on the ungrouped branch: once a group link exists the scope
 *  cannot change the answer, so a grouped assessment never pays for it. */
const SCOPE_SQL = "SELECT audience_scope FROM assessments WHERE id = ?";

export type AudienceScope = "legacy_open" | "group_closed";

/**
 * Missing or unknown scope reads as 'legacy_open'. A row written before
 * the column existed can only have had legacy behaviour, and reading a
 * missing value as 'group_closed' would lock current students out.
 */
export function normalizeAudienceScope(value: string | null | undefined): AudienceScope {
  return value === "group_closed" ? "group_closed" : "legacy_open";
}

async function readScope(db: D1Database, assessmentId: string): Promise<AudienceScope> {
  const row = await db
    .prepare(SCOPE_SQL)
    .bind(assessmentId)
    .first<{ audience_scope: string | null }>();
  return normalizeAudienceScope(row?.audience_scope);
}

/**
 * The auto-assign scope: the teacher's published assessments whose
 * audience is everyone. Shared by the two paths that put a newly approved
 * student into open exams (d1-students.ts assignAutoAll and
 * d1-groups.ts assignOpenExamsToStudent), so the two cannot drift.
 * Binds: teacher_id, then the current timestamp.
 */
export const AUTO_ASSIGN_SCOPE_SQL =
  "status = 'published' AND audience_mode = 'auto_all' AND (due_at IS NULL OR due_at > ?)";

export type AudienceFilter = {
  /** True when the assessment has at least one group_exams link. When
   *  false, an assignment row alone admits the student only if
   *  audienceClosed is also false. */
  hasGroupLinks: boolean;
  /** Approved members across every linked group (empty when
   *  hasGroupLinks is false). A student is in the grouped audience only
   *  if their id is in this set. */
  approvedMemberIds: Set<string>;
  /** True when the assessment has no group links AND its scope is
   *  'group_closed': the audience is empty, so an assignment row admits
   *  nobody. */
  audienceClosed: boolean;
};

/**
 * The answer for one student. Deliberately NOT a boolean: "ungrouped" is
 * not "member", so a caller cannot read this as permission and skip the
 * assignment check. Only "not_member" and "no_audience" deny.
 */
export type StudentGroupAudience = "ungrouped" | "member" | "not_member" | "no_audience";

/**
 * Resolve the group half of an assessment's audience as a set, for
 * callers that need the whole list (the Durable Object's enrolled set).
 *
 * Two D1 reads at most: the group-link read, then (only when links exist)
 * a single DISTINCT JOIN for the approved member set. The ungrouped branch
 * costs one extra single-row read for the scope.
 */
export async function assessmentAudienceFilter(
  db: D1Database,
  assessmentId: string,
): Promise<AudienceFilter> {
  const links = await db.prepare(LINKED_GROUPS_SQL).bind(assessmentId).all<{ group_id: string }>();
  const hasGroupLinks = (links.results ?? []).length > 0;
  if (!hasGroupLinks) {
    const audienceClosed = (await readScope(db, assessmentId)) === "group_closed";
    return { hasGroupLinks: false, approvedMemberIds: new Set(), audienceClosed };
  }
  const members = await db
    .prepare("SELECT DISTINCT gm.student_id " + MEMBER_WHERE)
    .bind(assessmentId)
    .all<{ student_id: string }>();
  return {
    hasGroupLinks: true,
    approvedMemberIds: new Set((members.results ?? []).map((row) => row.student_id)),
    audienceClosed: false,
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
  const links = await db.prepare(LINKED_GROUPS_SQL).bind(assessmentId).all<{ group_id: string }>();
  if ((links.results ?? []).length === 0) {
    return (await readScope(db, assessmentId)) === "group_closed" ? "no_audience" : "ungrouped";
  }
  const member = await db
    .prepare("SELECT 1 AS one " + MEMBER_WHERE + " AND gm.student_id = ? LIMIT 1")
    .bind(assessmentId, studentId)
    .first<{ one: number }>();
  return member ? "member" : "not_member";
}

/** Approved members of ONE group, for the link-time assignment path
 *  (d1-group-exams.ts). Binds one parameter, the group id. */
export async function approvedGroupMemberIds(db: D1Database, groupId: string): Promise<string[]> {
  const { results } = await db
    .prepare("SELECT student_id FROM group_members WHERE group_id = ? AND status = 'approved'")
    .bind(groupId)
    .all<{ student_id: string }>();
  return (results ?? []).map((row) => row.student_id);
}

/**
 * Narrow an assigned-student list to the audience.
 *
 * A closed assessment with no group links has an empty audience. An open
 * assessment with no links keeps the assigned list unchanged. A grouped
 * assessment keeps only assigned students who are approved members of a
 * linked group — the Durable Object's enrolled-set rule.
 */
export function filterEnrolled(assigned: string[], filter: AudienceFilter): string[] {
  if (!filter.hasGroupLinks) return filter.audienceClosed ? [] : [...assigned];
  return assigned.filter((studentId) => filter.approvedMemberIds.has(studentId));
}
