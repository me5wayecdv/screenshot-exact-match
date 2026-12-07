/**
 * Take gate (Phase 2, defence in depth over the assignment row alone).
 *
 * A student may start an assessment only when ALL of these hold:
 * 1. The assessment exists and status = 'published' (drafts are
 *    invisible to students entirely).
 * 2. The availability window is open: starts_at is null or passed,
 *    and due_at is null or not yet passed for a NEW start (a started
 *    attempt is handled by the attempt logic, not this gate).
 * 3. An assessment_assignments row exists for (assessment, student).
 * 4. GROUP CHECK (the Phase 2 addition): if the assessment has ANY
 *    group_exams link, the student must be an APPROVED member of at
 *    least one linked group. A stale assignment row (e.g. from an
 *    earlier everyone-publish, or left behind after a group change)
 *    is NOT sufficient on its own once a group link exists.
 *
 * Rule 4 is NOT written out here: it comes from the shared
 * src/server/d1-assessment-audience.ts, which the Durable Object's
 * config loader (take-session-logic.ts loadExamConfig) reads as well, so
 * the gate and the DO cannot disagree about what "in the audience"
 * means. The shared module answers for one student with a single-row
 * LIMIT 1 query, so this gate never loads a cohort to answer for one
 * student, and the per-group membership loop it used to run (an N+1 on a
 * hot path) is gone.
 *
 * The parent phone is NOT checked here: it is a requirement of a NEW
 * attempt, not of loading the exam page, and the DO caches this gate
 * per student (see d1-parent-phone.ts and the start paths).
 *
 * Every check is in the SQL WHERE clause or an explicit membership
 * query — never "fetch all rows and filter in JS", which would leak
 * titles/rows to a caller who inspects responses.
 */

import type { D1Database } from "@/server/d1-auth-store";
import { studentGroupAudience } from "@/server/d1-assessment-audience";

export type TakeGateResult =
  | { allowed: true }
  | {
      allowed: false;
      reason:
        | "NOT_FOUND"
        | "NOT_PUBLISHED"
        | "NOT_STARTED"
        | "WINDOW_CLOSED"
        | "NOT_ASSIGNED"
        | "NOT_GROUP_MEMBER";
    };

export async function canTakeAssessment(
  db: D1Database,
  studentId: string,
  assessmentId: string,
  nowIso: string = new Date().toISOString(),
): Promise<TakeGateResult> {
  const assessment = await db
    .prepare("SELECT status, starts_at, due_at FROM assessments WHERE id = ?")
    .bind(assessmentId)
    .first<{ status: string; starts_at: string | null; due_at: string | null }>();
  if (!assessment) return { allowed: false, reason: "NOT_FOUND" };
  if (assessment.status !== "published") return { allowed: false, reason: "NOT_PUBLISHED" };
  if (assessment.starts_at && assessment.starts_at > nowIso) {
    return { allowed: false, reason: "NOT_STARTED" };
  }
  if (assessment.due_at && assessment.due_at <= nowIso) {
    return { allowed: false, reason: "WINDOW_CLOSED" };
  }
  const assignment = await db
    .prepare(
      "SELECT 1 AS one FROM assessment_assignments " + "WHERE assessment_id = ? AND student_id = ?",
    )
    .bind(assessmentId, studentId)
    .first<{ one: number }>();
  if (!assignment) return { allowed: false, reason: "NOT_ASSIGNED" };
  // Group half of the rule, from the shared audience filter. The answer
  // is three-way on purpose: "ungrouped" means the assignment row above
  // is the whole rule, "member" is a real approved membership, and only
  // "not_member" denies. A boolean would let a later edit read "no group
  // links" as "is a member" and fail open, which is how C-2 happened.
  const groupAudience = await studentGroupAudience(db, assessmentId, studentId);
  if (groupAudience === "not_member") {
    return { allowed: false, reason: "NOT_GROUP_MEMBER" };
  }
  return { allowed: true };
}

