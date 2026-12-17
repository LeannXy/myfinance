import type { Metadata } from "next";
import { UserSettingsView } from "@/components/dashboard/user-settings-view";

export const metadata: Metadata = {
  title: "Pengaturan | OTW",
};

export default function UserSettingsPage() {
  return <UserSettingsView />;
}
