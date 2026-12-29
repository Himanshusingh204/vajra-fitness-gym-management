-- Features switched on for one gym, on top of its plan.
ALTER TABLE "Gym" ADD COLUMN "extraFeatures" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- These areas used to come with every plan. Existing plans keep them, so no current gym loses anything.
UPDATE "SaaSPlan"
SET "features" = (COALESCE(NULLIF("features", ''), '[]')::jsonb || '["classes", "reminders", "profit-loss", "expenses", "payroll", "inventory", "equipment", "reviews", "referrals"]'::jsonb)::text;

-- A starting plan for new clients: the daily basics only. Hidden and without a price until the owner sets one.
INSERT INTO "SaaSPlan" ("id", "name", "code", "description", "features", "maxMembers", "maxTrainers", "maxStaff", "isActive", "sortOrder", "updatedAt")
VALUES (gen_random_uuid()::text, 'Basic', 'BASIC', 'Members, attendance, fees and enquiries for one gym', '["member-management", "attendance", "fee-collection", "member-portal"]', 100, 3, 3, false, -1, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;
