// Runs in every test worker before the suite files. Resets the database before
// each test so suites are isolated from one another. Env vars are injected by
// vitest.config.ts (test.env) before this file runs.
import { prisma } from '../src/utils/prisma';

// Deletes rows instead of truncating: TRUNCATE recreates every table file, which
// takes about 10 seconds per test on Windows. A table that others still point at
// is retried on the next pass; anything left at the end fails the test.
const RESET = `
DO $$
DECLARE
  t text;
  blocked text[];
BEGIN
  FOR pass IN 1..10 LOOP
    blocked := '{}';
    FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = current_schema() AND tablename <> '_prisma_migrations' LOOP
      BEGIN
        EXECUTE format('DELETE FROM %I', t);
      EXCEPTION WHEN foreign_key_violation OR restrict_violation THEN
        blocked := blocked || t;
      END;
    END LOOP;
    EXIT WHEN blocked = '{}';
  END LOOP;
  IF blocked <> '{}' THEN
    RAISE EXCEPTION 'could not empty: %', blocked;
  END IF;
END $$`;

beforeEach(async () => {
  await prisma.$executeRawUnsafe(RESET);
});

afterAll(async () => {
  await prisma.$disconnect();
});
