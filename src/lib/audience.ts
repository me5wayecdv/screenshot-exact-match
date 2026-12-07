// Pure decision: who can see an assessment, decided from the actual
// assignment rows — never from the `audience_mode` column default.
//
// Why it was rewritten (live bug, 2026-11-03):
// `assessments.audience_mode` defaults to 'explicit', so a brand-new draft
// already "looked like" a deliberate explicit choice. The builder trusted
// that value, decided the audience was a strict subset, and then wrote
// 'explicit' back after publishing — even though the teacher had selected
// nobody. Consequence: the publish toast reported 0 students, and students
// who joined later were never assigned (an 'explicit' audience is never
// widened), so the exam stayed invisible to them.
//
// The rule now:
// - The audience is derived from coverage at publish time:
//     * no student selected                 -> everyone ('auto_all')
//     * every currently linked student is assigned -> everyone ('auto_all')
//     * a strict subset selected            -> that subset ('explicit')
// - `audience_mode` is WRITTEN from this decision, never read to make it.
// - 'explicit' is only ever produced by an actual, narrower selection, so
//   it always means what it says.

export type AudienceMode = "auto_all" | "explicit";

const setOf = (ids: Iterable<string>) => new Set(ids);

/**
 * The effective "everyone" audience for an assessment.
 *
 * Without group links, everyone means every approved student linked to
 * the teacher. With group links, everyone means only approved members of
 * at least one linked group, intersected with the teacher's approved
 * student links.
 *
 * The intersection is deliberate defence in depth: group membership alone
 * must never assign a student who is not also an approved student of the
 * assessment owner.
 */
export function eligibleAudienceIds({
  linkedIds,
  groupMemberIds,
  hasGroupLinks,
}: {
  linkedIds: string[];
  groupMemberIds: Iterable<string>;
  hasGroupLinks: boolean;
}): string[] {
  if (!hasGroupLinks) return [...new Set(linkedIds)];

  const members = setOf(groupMemberIds);
  return [...new Set(linkedIds)].filter((id) => members.has(id));
}

/** Students linked to the teacher who have no assignment row yet. */
export function missingAssignments(linkedIds: string[], assignedIds: Iterable<string>): string[] {
  const assigned = setOf(assignedIds);
  return linkedIds.filter((id) => !assigned.has(id));
}

/**
 * The audience implied by the current assignment rows. Zero selections means
 * "everyone"; a full selection means the teacher effectively chose everyone;
 * anything in between is a deliberate subset.
 */
export function modeFromCoverage(linkedIds: string[], assignedIds: Iterable<string>): AudienceMode {
  const assigned = setOf(assignedIds);
  if (assigned.size === 0) return "auto_all";
  return missingAssignments(linkedIds, assigned).length === 0 ? "auto_all" : "explicit";
}

export type PublishPlan =
  | { blocked: "no_students" }
  | {
      blocked: null;
      /** Audience to persist on the assessment. */
      mode: AudienceMode;
      /** Rows to insert before persisting `mode` (everyone-audience only). */
      assignIds: string[];
    };

/**
 * What publishing must do. Publishing with no linked student is blocked:
 * nobody could ever see the exam, and a published-but-invisible row is the
 * exact symptom this module exists to prevent.
 */
export function planPublishAudience({
  linkedIds,
  assignedIds,
}: {
  linkedIds: string[];
  assignedIds: Iterable<string>;
}): PublishPlan {
  if (linkedIds.length === 0) return { blocked: "no_students" };
  const mode = modeFromCoverage(linkedIds, assignedIds);
  return {
    blocked: null,
    mode,
    // A subset is published exactly as selected; never widened.
    assignIds: mode === "auto_all" ? missingAssignments(linkedIds, assignedIds) : [],
  };
}

/**
 * What still has to be written AFTER the server transition ran.
 *
 * The RPC assigns everyone on current schemas, so this is usually empty and no
 * write is issued — which is what keeps a publish from producing a
 * "duplicate key" error on top of its success toast. It is not empty only on
 * older schemas, or when a student was linked between the read and the
 * transition. A subset (`explicit`) audience is never widened.
 */
export function topUpAfterPublish(
  linkedIds: string[],
  freshAssignedIds: Iterable<string>,
  mode: AudienceMode,
): string[] {
  if (mode !== "auto_all") return [];
  // Deduplicated: one row per student, so a repeated id in the input can never
  // become two values in a single insert statement.
  return [...new Set(missingAssignments(linkedIds, freshAssignedIds))];
}
