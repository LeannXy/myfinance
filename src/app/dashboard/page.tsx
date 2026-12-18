import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { getActiveAccount } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Ringkasan arus kas | OTW",
};

export default async function DashboardPage() {
  const account = await getActiveAccount(await headers());
  if (!account) redirect("/login");

  return <DashboardView userName={account.user.name} />;
}
