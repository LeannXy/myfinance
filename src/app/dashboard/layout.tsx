import { Suspense, type ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getActiveAccount } from "@/lib/auth/guards";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f7f5f1]" />}>
      <RequireSession>{children}</RequireSession>
    </Suspense>
  );
}

async function RequireSession({ children }: Readonly<{ children: ReactNode }>) {
  const account = await getActiveAccount(await headers());
  if (!account) redirect("/login");
  if (account.settings.maintenanceMode && account.user.role !== "PLATFORM_ADMIN") {
    redirect("/maintenance");
  }

  return children;
}
