-- Migration to apply on Turso prod when deploying.
-- Run with: turso db shell sinkemlab < prisma/manual-migrations/2026-05-09-add-parts-shape-distribution-extras.sql
--
-- Adds:
--   * Order.parts (text, nullable)        — preset/free portions value
--   * Order.shape (text, nullable)        — "rond" | "coeur"
--   * DistributionCategory.amountType     — "PCT" | "FIXED"
--   * DistributionCategory.fixedAmount    — euros if amountType = FIXED
--   * DistributionCategory.scope          — "ALL" | "MONTH"
--   * DistributionCategory.scopeMonth     — month (1-12) when scope = MONTH
--   * DistributionCategory.scopeYear      — year when scope = MONTH

ALTER TABLE "Order" ADD COLUMN parts TEXT;
ALTER TABLE "Order" ADD COLUMN shape TEXT;

ALTER TABLE "DistributionCategory" ADD COLUMN amountType TEXT NOT NULL DEFAULT 'PCT';
ALTER TABLE "DistributionCategory" ADD COLUMN fixedAmount REAL;
ALTER TABLE "DistributionCategory" ADD COLUMN scope TEXT NOT NULL DEFAULT 'ALL';
ALTER TABLE "DistributionCategory" ADD COLUMN scopeMonth INTEGER;
ALTER TABLE "DistributionCategory" ADD COLUMN scopeYear INTEGER;
