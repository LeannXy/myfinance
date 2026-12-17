import type { Metadata } from "next";
import { IncomeView } from "@/components/dashboard/income-view";

export const metadata: Metadata = {
  title: "Pemasukan | OTW",
};

export default function IncomePage() {
  return <IncomeView />;
}
