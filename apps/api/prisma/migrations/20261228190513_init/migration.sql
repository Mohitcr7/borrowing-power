-- CreateEnum
CREATE TYPE "ApplicantType" AS ENUM ('single', 'couple');

-- CreateTable
CREATE TABLE "Lender" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "interestRatePct" DECIMAL(5,3) NOT NULL,
    "bufferPct" DECIMAL(5,3) NOT NULL,
    "rentalSharePct" DECIMAL(5,2) NOT NULL,
    "cardCommitmentPct" DECIMAL(5,2) NOT NULL,
    "minExpensesSingle" DECIMAL(12,2) NOT NULL,
    "minExpensesCouple" DECIMAL(12,2) NOT NULL,
    "minExpensesPerDependant" DECIMAL(12,2) NOT NULL,
    "maxDti" DECIMAL(5,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lender_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Scenario" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "applicantType" "ApplicantType" NOT NULL,
    "dependants" INTEGER NOT NULL,
    "netMonthlyIncome" DECIMAL(12,2) NOT NULL,
    "grossAnnualIncome" DECIMAL(12,2) NOT NULL,
    "monthlyRentalIncome" DECIMAL(12,2) NOT NULL,
    "monthlyLivingExpenses" DECIMAL(12,2) NOT NULL,
    "monthlyLoanRepayments" DECIMAL(12,2) NOT NULL,
    "loanBalances" DECIMAL(12,2) NOT NULL,
    "creditCardLimits" DECIMAL(12,2) NOT NULL,
    "loanTermYears" INTEGER NOT NULL,
    "comparison" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Scenario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiCall" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "promptVersion" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "toolsCalled" TEXT[],
    "modelRequests" INTEGER NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "inputTokens" INTEGER NOT NULL,
    "outputTokens" INTEGER NOT NULL,
    "cacheReadTokens" INTEGER NOT NULL,
    "cacheWriteTokens" INTEGER NOT NULL,
    "costUsd" DECIMAL(10,6) NOT NULL,

    CONSTRAINT "AiCall_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Lender_name_key" ON "Lender"("name");

-- CreateIndex
CREATE INDEX "Scenario_updatedAt_idx" ON "Scenario"("updatedAt");

-- CreateIndex
CREATE INDEX "AiCall_createdAt_idx" ON "AiCall"("createdAt");
