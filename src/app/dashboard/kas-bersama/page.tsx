import type { Metadata } from "next";
import { SharedCashView } from "@/components/groups/shared-cash-view";

export const metadata: Metadata = {
  title: "Kas Bersama | OTW",
};

export default function SharedCashPage() {
  return <SharedCashView />;
}
