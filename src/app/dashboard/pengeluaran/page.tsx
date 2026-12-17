import type { Metadata } from "next";
import { ExpenseView } from "@/components/dashboard/expense-view";

export const metadata: Metadata = {
  title: "Pengeluaran | OTW",
};

export default function ExpensePage() {
  return <ExpenseView />;
}
