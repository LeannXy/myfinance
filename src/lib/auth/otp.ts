import { createHmac } from "node:crypto";

export function hashOtp(otp: string, secret: string) {
  return createHmac("sha256", secret).update(otp).digest("hex");
}
