import { exportPersonalTransactions } from "@/lib/transactions/personal-transaction-export";

export function GET(request: Request) {
  return exportPersonalTransactions(request, "expense");
}
