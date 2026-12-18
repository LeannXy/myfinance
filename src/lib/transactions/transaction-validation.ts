export type TransactionInput = {
  description: string;
  amount: string;
  category: string;
  date: string;
};

type TransactionInputResult =
  | { success: true; data: TransactionInput }
  | { success: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseTransactionInput(value: unknown): TransactionInputResult {
  if (!isRecord(value)) {
    return { success: false, error: "Invalid transaction payload." };
  }

  const description =
    typeof value.description === "string" ? value.description.trim() : "";
  const amount = typeof value.amount === "string" ? value.amount.trim() : "";
  const category =
    typeof value.category === "string" ? value.category.trim() : "";
  const date = typeof value.date === "string" ? value.date : "";

  if (
    !description ||
    description.length > 160 ||
    !category ||
    category.length > 80
  ) {
    return { success: false, error: "Invalid description or category." };
  }

  if (
    !/^(?:0|[1-9]\d{0,13})(?:\.\d{1,2})?$/.test(amount) ||
    Number(amount) <= 0
  ) {
    return { success: false, error: "Amount must be a positive decimal value." };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { success: false, error: "Date must use the YYYY-MM-DD format." };
  }

  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  if (
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== date
  ) {
    return { success: false, error: "Date is not a valid calendar date." };
  }

  return {
    success: true,
    data: { description, amount, category, date },
  };
}
