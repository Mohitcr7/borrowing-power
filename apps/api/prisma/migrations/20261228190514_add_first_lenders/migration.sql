-- The brief's three lenders. They ship as a migration, not a seed script, so
-- every database that runs `prisma migrate deploy` starts with them.
INSERT INTO "Lender" (
  "id", "name", "interestRatePct", "bufferPct", "rentalSharePct", "cardCommitmentPct",
  "minExpensesSingle", "minExpensesCouple", "minExpensesPerDependant", "maxDti", "updatedAt"
) VALUES
  (gen_random_uuid(), 'Lender A', 6.09, 3.0, 80, 3.0, 2500, 3700,  900, 6, now()),
  (gen_random_uuid(), 'Lender B', 5.89, 3.0, 75, 3.8, 2700, 4000, 1000, 7, now()),
  (gen_random_uuid(), 'Lender C', 6.29, 2.5, 85, 3.0, 2400, 3500,  800, 6, now());
