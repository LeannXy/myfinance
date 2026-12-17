import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AdminLayout } from "@/components/admin/admin-layout";
import { AdminUserDetailView } from "@/components/admin/admin-user-detail-view";
import { demoAdminUsers } from "@/components/admin/admin-users-data";

export const metadata: Metadata = {
  title: "Detail Pengguna | OTW Admin",
};

export function generateStaticParams() {
  return demoAdminUsers.map((user) => ({ id: String(user.id) }));
}

async function AdminUserDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const userId = Number(id);
  const user = Number.isSafeInteger(userId)
    ? demoAdminUsers.find((candidate) => candidate.id === userId)
    : undefined;

  if (!user) notFound();

  return <AdminUserDetailView user={user} />;
}

function DetailLoading() {
  return (
    <AdminLayout activePage="users">
      <div role="status" className="p-8 text-sm text-[#444749]">
        Memuat detail pengguna...
      </div>
    </AdminLayout>
  );
}

export default function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<DetailLoading />}>
      <AdminUserDetailContent params={params} />
    </Suspense>
  );
}
