/**
 * Shared student-audience filter for an assessment (system-design
 * consolidation, 2026-12).
 *
 * "Who may take this assessment" used to be written out independently in
 * at least three server places (the take gate, the Durable Object config
 * loader, and the publish/everyone widening in d1-assessments.ts). Those
 * copies had to be kept in lockstep by hand, which is exactly how the
 * C-2 group-leak slipped in. This module is the one server-side
 * definition the student-facing paths read from.
 *
 * The rule, unchanged:
 *   - A student needs an assessment_assignments row to take an exam.
 *   - If the assessment has NO group_exams links, that assignment row is
 *     sufficient on its own.
 *   - If the assessment has ONE OR MORE group_exams links, the student
 *     must also be an APPROVED member of at least one linked group. A
 *     stale assignment row is not enough once a group link exists.
 *
 * This module answers only the group half (hasGroupLinks +
 * approvedMemberIds). The assignment-row check stays with each caller,
 * because the gate and the loader read assignments in different shapes
 * (a single existence check vs. the full assigned list for the cache).
 *
 * Read pattern: a fixed two queries — the group-link existence read and,
 * only when links exist, a single DISTINCT JOIN for the approved member
 * set. The gate's previous one-query-per-linked-group loop is gone.
 */

import type { D1Database } from "@/server/d1-auth-store";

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
 * Resolve the group half of an assessment's audience.
 *
 * Two D1 reads at most: the group-link existence read, then (only when
 * links exist) a single DISTINCT JOIN for the approved member set.
 */
export async function assessmentAudienceFilter(
  db: D1Database,
  assessmentId: string,
): Promise<AudienceFilter> {
  const links = await db
    .prepare("SELECT group_id FROM group_exams WHERE assessment_id = ?")
    .bind(assessmentId)
    .all<{ group_id: string }>();
  const hasGroupLinks = (links.results ?? []).length > 0;
  if (!hasGroupLinks) {
    return { hasGroupLinks: false, approvedMemberIds: new Set() };
  }
  const members = await db
    .prepare(
      "SELECT DISTINCT gm.student_id " +
        "FROM group_members gm " +
        "JOIN group_exams ge ON ge.group_id = gm.group_id " +
        "WHERE ge.assessment_id = ? AND gm.status = 'approved'",
    )
    .bind(assessmentId)
    .all<{ student_id: string }>();
  return {
    hasGroupLinks: true,
    approvedMemberIds: new Set((members.results ?? []).map((row) => row.student_id)),
  };
}

/**
 * Whether a single student is inside the grouped audience.
 *
 * Returns true when the assessment has no group links (the caller's
 * assignment-row check is then the whole rule), or when the student is
 * an approved member of at least one linked group.
 */
export function isInGroupAudience(studentId: string, filter: AudienceFilter): boolean {
  if (!filter.hasGroupLinks) return true;
  return filter.approvedMemberIds.has(studentId);
}

/**
 * Narrow an assigned-student list to the grouped audience.
 *
 * Ungrouped assessments return the assigned list unchanged. Grouped
 * assessments keep only assigned students who are approved members of a
 * linked group — the Durable Object's enrolled-set rule.
 */
export function filterEnrolled(assigned: string[], filter: AudienceFilter): string[] {
  if (!filter.hasGroupLinks) return assigned;
  return assigned.filter((studentId) => filter.approvedMemberIds.has(studentId));
}
