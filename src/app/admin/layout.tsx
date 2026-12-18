import { Suspense, type ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  canAccessPlatformAdmin,
  getActiveAccount,
} from "@/lib/auth/guards";

export default function AdminRootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#fcf8f8]" />}>
      <RequirePlatformAdmin>{children}</RequirePlatformAdmin>
    </Suspense>
  );
}

async function RequirePlatformAdmin({ children }: Readonly<{ children: ReactNode }>) {
  const account = await getActiveAccount(await headers());
  if (!account) redirect("/login");
  if (account.user.role !== "PLATFORM_ADMIN") redirect("/dashboard");
  if (!canAccessPlatformAdmin(account)) {
    redirect("/admin-2fa-setup");
  }
  return children;
}
