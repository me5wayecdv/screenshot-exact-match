-- 20261207120000_assessment_audience_scope.sql
--
-- Give the audience rule an explicit mode, so the ungrouped branch can be
-- closed without locking out students on assessments that already exist.
--
--   legacy_open  today's behaviour: an assessment with no linked group
--                admits an assigned student on the assignment row alone.
--   group_closed the assignment row is never enough on its own; the
--                student must be an approved member of a linked group,
--                and an assessment with no links has an empty audience.
--
-- Every row that already exists keeps today's behaviour: the column is
-- added with DEFAULT 'legacy_open', which applies to existing rows in the
-- same statement. New assessments are written as 'group_closed' by
-- createAssessment (src/server/d1-assessments.ts); the column default
-- stays 'legacy_open' so a path that forgets to set it cannot lock a
-- class out.
ALTER TABLE assessments
  ADD COLUMN IF NOT EXISTS audience_scope TEXT NOT NULL DEFAULT 'legacy_open'
    CHECK (audience_scope IN ('legacy_open','group_closed'));

COMMENT ON COLUMN assessments.audience_scope IS
  'legacy_open = assignment row alone admits (pre-2026-12 rows); group_closed = approved membership of a linked group required, no links means empty audience.';
