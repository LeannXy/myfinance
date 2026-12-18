import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AdminTwoFactorSetupView } from "@/components/admin/admin-two-factor-setup-view";
import { getActiveAccount } from "@/lib/auth/guards";

export default function AdminTwoFactorSetupPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#fcf8f8]" />}>
      <RequireAdminSetup />
    </Suspense>
  );
}

async function RequireAdminSetup() {
  const account = await getActiveAccount(await headers());
  if (!account) redirect("/login");
  if (account.user.role !== "PLATFORM_ADMIN") redirect("/dashboard");
  if (!account.settings.requireTwoFactor || account.user.twoFactorEnabled) {
    redirect("/admin");
  }

  return <AdminTwoFactorSetupView />;
}
