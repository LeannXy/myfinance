import { createHmac } from "node:crypto";

const endpoint = process.env.GROUP_REMINDER_ENDPOINT;
const secret = process.env.GROUP_REMINDER_CRON_SECRET;
if (!endpoint || !secret) {
  throw new Error("GROUP_REMINDER_ENDPOINT and GROUP_REMINDER_CRON_SECRET must be configured.");
}

const authorization = createHmac("sha256", secret)
  .update("otw:group-reminder-worker:v1")
  .digest("hex");
const intervalMs = 15 * 60 * 1000;
let running = false;

async function triggerReminders() {
  if (running) return;
  running = true;
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { authorization: `Bearer ${authorization}` },
      signal: AbortSignal.timeout(60_000),
    });
    const details = await response.text();
    if (!response.ok) {
      throw new Error(`Reminder endpoint returned ${response.status}: ${details}`);
    }
    console.info("Group reminder run completed.", details);
  } catch (error) {
    console.error("Group reminder run failed; it will retry.", error);
  } finally {
    running = false;
  }
}

void triggerReminders();
setInterval(() => void triggerReminders(), intervalMs);
