import { PrismaClient } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";

const prisma = new PrismaClient();

interface RawOrder {
  order_date: string;
  client_name: string;
  description: string;
  price: number;
  delivery_fee: number;
  first_payment: number;
  first_payment_method: string;
  remaining: number;
  balance_paid: boolean;
  balance_payment_method: string;
  status: string;
  total: number;
  month: number;
  year: number;
}

interface RawExpense {
  expense_date: string;
  store: string;
  item: string;
  payment_method: string;
  amount: number;
  reimbursed: boolean;
  month: number;
  year: number;
}

interface ExtractedData {
  orders: RawOrder[];
  expenses: RawExpense[];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Normalize a date string to YYYY-MM-DD, returning null if not a real date. */
function cleanDate(raw: string): string | null {
  if (!raw) return null;
  // Already in YYYY-MM-DD format
  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  // DD/MM/YYYY
  const frMatch = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (frMatch) {
    const dd = frMatch[1].padStart(2, "0");
    const mm = frMatch[2].padStart(2, "0");
    return `${frMatch[3]}-${mm}-${dd}`;
  }
  return null; // Not a valid date (e.g. "Total", "CA prévisionnel", etc.)
}

/** Normalize payment method strings. */
function normalizePaymentMethod(method: string): string {
  if (!method) return "X";
  const lower = method.trim().toLowerCase();
  if (lower === "x" || lower === "") return "X";
  if (lower === "paypal") return "PayPal";
  if (lower === "paylib") return "Paylib";
  if (lower.startsWith("lydia")) return method.trim(); // Keep as-is (e.g. "Lydia ziozio")
  if (lower === "espèce" || lower === "espece" || lower === "liquide") return "Espèce";
  if (lower === "virement") return "Virement";
  if (lower === "apple pay") return "Apple Pay";
  if (lower.startsWith("carte")) return method.trim(); // Keep card variants as-is
  return method.trim();
}

/** Normalize status strings. */
function normalizeStatus(status: string): string {
  if (!status) return "A faire";
  const trimmed = status.trim();
  const lower = trimmed.toLowerCase();
  if (lower === "ok") return "OK";
  if (lower === "a faire" || lower === "à faire") return "A faire";
  if (lower === "x") return "X";
  return trimmed;
}

/** Check if an expense row is a summary/total row rather than a real expense. */
function isExpenseSummaryRow(expense: RawExpense): boolean {
  const summaryLabels = [
    "total",
    "ca prévisionnel",
    "ca previsionnel",
    "en attente de paiement",
    "ca provisoire",
    "dépense",
    "depense",
    "prévisionnel",
    "previsionnel",
    "bénéfice",
    "benefice",
    "remboursé",
    "rembourse",
  ];
  const lower = (expense.expense_date || "").trim().toLowerCase();
  return summaryLabels.includes(lower);
}

// ---------------------------------------------------------------------------
// Main import
// ---------------------------------------------------------------------------

async function main() {
  const dataPath = path.resolve(__dirname, "..", "extracted_data.json");
  console.log(`Reading data from ${dataPath}...`);

  const raw = fs.readFileSync(dataPath, "utf-8");
  const data: ExtractedData = JSON.parse(raw);

  console.log(`Found ${data.orders.length} raw orders`);
  console.log(`Found ${data.expenses.length} raw expenses`);

  // ------ Clear existing data ------
  console.log("\nClearing existing data...");
  await prisma.order.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.distributionCategory.deleteMany();
  await prisma.recipe.deleteMany();

  // ------ Import Orders ------
  let orderCount = 0;
  let orderSkipped = 0;

  for (const o of data.orders) {
    const orderDate = cleanDate(o.order_date);
    if (!orderDate) {
      orderSkipped++;
      continue;
    }

    const price = o.price || 0;
    const deliveryFee = o.delivery_fee || 0;
    const total = o.total && o.total > 0 ? o.total : price + deliveryFee;
    const remaining = o.remaining || 0;
    const balancePaid = remaining === 0 || o.balance_paid === true;

    await prisma.order.create({
      data: {
        orderDate,
        clientName: (o.client_name || "").trim(),
        description: (o.description || "").trim(),
        price,
        deliveryFee,
        firstPayment: o.first_payment || 0,
        firstPaymentMethod: normalizePaymentMethod(o.first_payment_method),
        remaining,
        balancePaid,
        balancePaymentMethod: normalizePaymentMethod(o.balance_payment_method),
        status: normalizeStatus(o.status),
        total,
        month: o.month,
        year: o.year,
      },
    });
    orderCount++;
  }

  console.log(`Imported ${orderCount} orders (skipped ${orderSkipped} invalid rows)`);

  // ------ Import Expenses ------
  let expenseCount = 0;
  let expenseSkipped = 0;

  for (const e of data.expenses) {
    // Skip summary rows
    if (isExpenseSummaryRow(e)) {
      expenseSkipped++;
      continue;
    }

    const expenseDate = cleanDate(e.expense_date);
    if (!expenseDate) {
      expenseSkipped++;
      continue;
    }

    await prisma.expense.create({
      data: {
        expenseDate,
        store: (e.store || "").trim(),
        item: (e.item || "").trim(),
        paymentMethod: normalizePaymentMethod(e.payment_method),
        amount: e.amount || 0,
        reimbursed: e.reimbursed || false,
        month: e.month,
        year: e.year,
      },
    });
    expenseCount++;
  }

  console.log(`Imported ${expenseCount} expenses (skipped ${expenseSkipped} summary/invalid rows)`);

  // ------ Insert Default Distribution Categories ------
  const categories = [
    { name: "Budget gateau", percentage: 30, order: 1 },
    { name: "Epargne", percentage: 30, order: 2 },
    { name: "Pour moi", percentage: 40, order: 3 },
  ];

  for (const cat of categories) {
    await prisma.distributionCategory.create({ data: cat });
  }

  console.log(`Inserted ${categories.length} distribution categories`);

  // ------ Insert Default Cake Types (Recipes) ------
  const cakeTypes = [
    "Bento cake",
    "Layer cake",
    "Number cake",
    "Cupcakes",
    "Cookies",
    "Cake design",
  ];

  for (const cakeType of cakeTypes) {
    await prisma.recipe.create({
      data: {
        cakeType,
        ingredient: "(a remplir)",
        quantity: 0,
        unit: "",
      },
    });
  }

  console.log(`Inserted ${cakeTypes.length} default cake type placeholders`);

  console.log("\nImport complete!");
}

main()
  .catch((err) => {
    console.error("Import failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
