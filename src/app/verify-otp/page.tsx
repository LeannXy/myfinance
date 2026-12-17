import type { Metadata } from "next";
import { OtpVerificationView } from "@/components/auth/otp-verification-view";

export const metadata: Metadata = {
  title: "Verifikasi OTP | OTW",
};

export default function VerifyOtpPage() {
  return <OtpVerificationView />;
}
