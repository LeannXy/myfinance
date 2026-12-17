import type { Metadata } from "next";
import { AdminSettingsView } from "@/components/admin/admin-settings-view";

export const metadata: Metadata = {
  title: "Pengaturan | OTW Admin",
};

export default function AdminSettingsPage() {
  return <AdminSettingsView />;
}
