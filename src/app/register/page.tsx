import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = {
  title: "Daftar akun | OTW",
};

export default function RegisterPage() {
  return <AuthForm mode="register" />;
}
