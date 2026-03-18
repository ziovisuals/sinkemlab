-- CreateTable
CREATE TABLE "Order" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "orderDate" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "price" REAL NOT NULL DEFAULT 0,
    "deliveryFee" REAL NOT NULL DEFAULT 0,
    "firstPayment" REAL NOT NULL DEFAULT 0,
    "firstPaymentMethod" TEXT NOT NULL DEFAULT 'X',
    "remaining" REAL NOT NULL DEFAULT 0,
    "balancePaid" BOOLEAN NOT NULL DEFAULT false,
    "balancePaymentMethod" TEXT NOT NULL DEFAULT 'X',
    "status" TEXT NOT NULL DEFAULT 'A faire',
    "total" REAL NOT NULL DEFAULT 0,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Expense" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "expenseDate" TEXT NOT NULL,
    "store" TEXT NOT NULL DEFAULT '',
    "item" TEXT NOT NULL DEFAULT '',
    "paymentMethod" TEXT NOT NULL DEFAULT '',
    "amount" REAL NOT NULL DEFAULT 0,
    "reimbursed" BOOLEAN NOT NULL DEFAULT false,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "DistributionCategory" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "percentage" REAL NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "MoneyDistribution" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "category" TEXT NOT NULL,
    "percentage" REAL NOT NULL,
    "amount" REAL NOT NULL DEFAULT 0,
    "actualAmount" REAL
);

-- CreateTable
CREATE TABLE "Recipe" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "cakeType" TEXT NOT NULL,
    "ingredient" TEXT NOT NULL,
    "quantity" REAL NOT NULL,
    "unit" TEXT NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "MoneyDistribution_month_year_category_key" ON "MoneyDistribution"("month", "year", "category");

-- CreateIndex
CREATE UNIQUE INDEX "Recipe_cakeType_ingredient_key" ON "Recipe"("cakeType", "ingredient");
