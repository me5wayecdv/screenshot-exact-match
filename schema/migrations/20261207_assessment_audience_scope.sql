-- 20261207_assessment_audience_scope.sql  (Cloudflare D1 / SQLite)
--
-- D1 counterpart of supabase/migrations/20261207120000_assessment_audience_scope.sql.
-- The live stack reads assessments.audience_scope from D1, so this file is the
-- one that MUST be applied before deploying the code that selects the column:
--
--   npx wrangler d1 execute qemmini-db      --remote --file schema/migrations/20261207_assessment_audience_scope.sql
--   npx wrangler d1 execute qemmini-live-db --remote --file schema/migrations/20261207_assessment_audience_scope.sql
--
-- Precheck (must return 0 rows before applying; if it returns a row the column
-- already exists and this file must NOT be run again, because SQLite has no
-- ADD COLUMN IF NOT EXISTS):
--   SELECT name FROM pragma_table_info('assessments') WHERE name = 'audience_scope';
--
--   legacy_open  existing behaviour: an assessment with no linked group admits
--                an assigned student on the assignment row alone.
--   group_closed the assignment row is never enough; an approved membership of
--                a linked group is required, and no links means empty audience.
--
-- SQLite applies a constant DEFAULT to every existing row in the same
-- statement, so every assessment that exists today keeps legacy_open.
-- No COMMENT ON COLUMN here: that is Postgres-only syntax.

ALTER TABLE assessments
  ADD COLUMN audience_scope TEXT NOT NULL DEFAULT 'legacy_open'
    CHECK (audience_scope IN ('legacy_open','group_closed'));
