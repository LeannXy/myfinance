export type DashboardTransactionRecord = {
  id: string;
  amount: number;
  occurredOn: Date;
  description: string;
  category: string;
  type: "INCOME" | "EXPENSE";
};

export type PersonalDashboardSummary = {
  period: string;
  totals: {
    income: number;
    expense: number;
    incomeCount: number;
    expenseCount: number;
  };
  trends: Array<{
    period: string;
    label: string;
    income: number;
    expense: number;
  }>;
  categories: Array<{
    name: string;
    amount: number;
    share: number;
  }>;
  recentTransactions: Array<{
    id: string;
    date: string;
    description: string;
    category: string;
    type: "income" | "expense";
    amount: number;
  }>;
};

function getMonthKey(date: Date) {
  return date.toISOString().slice(0, 7);
}

function getMonthLabel(period: string) {
  return new Intl.DateTimeFormat("id-ID", {
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${period}-01T00:00:00.000Z`));
}

export function buildPersonalDashboardSummary(
  period: string,
  periodTransactions: DashboardTransactionRecord[],
  recentTransactions: DashboardTransactionRecord[],
): PersonalDashboardSummary {
  const selectedTransactions = periodTransactions.filter(
    (transaction) => getMonthKey(transaction.occurredOn) === period,
  );
  const incomeTransactions = selectedTransactions.filter(
    (transaction) => transaction.type === "INCOME",
  );
  const expenseTransactions = selectedTransactions.filter(
    (transaction) => transaction.type === "EXPENSE",
  );
  const income = incomeTransactions.reduce(
    (total, transaction) => total + transaction.amount,
    0,
  );
  const expense = expenseTransactions.reduce(
    (total, transaction) => total + transaction.amount,
    0,
  );

  const periodStart = new Date(`${period}-01T00:00:00.000Z`);
  const trends = Array.from({ length: 6 }, (_, index) => {
    const monthStart = new Date(periodStart);
    monthStart.setUTCMonth(periodStart.getUTCMonth() - 5 + index);
    const month = getMonthKey(monthStart);
    const monthTransactions = periodTransactions.filter(
      (transaction) => getMonthKey(transaction.occurredOn) === month,
    );

    return {
      period: month,
      label: getMonthLabel(month),
      income: monthTransactions
        .filter((transaction) => transaction.type === "INCOME")
        .reduce((total, transaction) => total + transaction.amount, 0),
      expense: monthTransactions
        .filter((transaction) => transaction.type === "EXPENSE")
        .reduce((total, transaction) => total + transaction.amount, 0),
    };
  });

  const categoryTotals = new Map<string, number>();
  for (const transaction of expenseTransactions) {
    categoryTotals.set(
      transaction.category,
      (categoryTotals.get(transaction.category) ?? 0) + transaction.amount,
    );
  }
  const categories = [...categoryTotals.entries()]
    .map(([name, amount]) => ({
      name,
      amount,
      share: expense > 0 ? Math.round((amount / expense) * 100) : 0,
    }))
    .sort((left, right) => right.amount - left.amount);

  return {
    period,
    totals: {
      income,
      expense,
      incomeCount: incomeTransactions.length,
      expenseCount: expenseTransactions.length,
    },
    trends,
    categories,
    recentTransactions: recentTransactions.map((transaction) => ({
      id: transaction.id,
      date: transaction.occurredOn.toISOString().slice(0, 10),
      description: transaction.description,
      category: transaction.category,
      type: transaction.type === "INCOME" ? "income" : "expense",
      amount: transaction.amount,
    })),
  };
}
