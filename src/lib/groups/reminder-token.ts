import { createHmac, timingSafeEqual } from "node:crypto";

const reminderTokenContext = "otw:group-reminder-worker:v1";

export function deriveGroupReminderToken(secret: string) {
  return createHmac("sha256", secret).update(reminderTokenContext).digest("hex");
}

export function isValidGroupReminderToken(request: Request, secret: string) {
  const provided = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!/^[a-f0-9]{64}$/i.test(provided)) return false;

  const expectedBuffer = Buffer.from(deriveGroupReminderToken(secret), "hex");
  const providedBuffer = Buffer.from(provided, "hex");
  return timingSafeEqual(providedBuffer, expectedBuffer);
}
