import "server-only";

import nodemailer from "nodemailer";

type VerificationEmailType =
  | "sign-in"
  | "email-verification"
  | "forget-password"
  | "change-email";

export async function sendOtpEmail(
  email: string,
  otp: string,
  type: VerificationEmailType,
) {
  const host = process.env.SMTP_HOST;
  const from = process.env.SMTP_FROM;
  const port = Number(process.env.SMTP_PORT);
  const username = process.env.SMTP_USERNAME;
  const password = process.env.SMTP_PASSWORD;

  if (!host || !from || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("SMTP_HOST, SMTP_PORT, and SMTP_FROM must be configured.");
  }

  if (Boolean(username) !== Boolean(password)) {
    throw new Error("SMTP_USERNAME and SMTP_PASSWORD must be configured together.");
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === "true",
    ...(username && password ? { auth: { user: username, pass: password } } : {}),
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });

  const subject =
    type === "forget-password"
      ? "Kode pemulihan kata sandi OTW"
      : type === "sign-in"
        ? "Kode masuk OTW"
        : "Kode verifikasi akun OTW";
  const purpose =
    type === "forget-password"
      ? "mengatur ulang kata sandi"
      : type === "sign-in"
        ? "masuk ke akun"
        : "memverifikasi alamat email";

  await transporter.sendMail({
    from,
    to: email,
    subject,
    text: `Kode OTP Anda untuk ${purpose}: ${otp}\n\nKode berlaku selama 10 menit. Jika Anda tidak meminta kode ini, abaikan email ini.`,
    html: `<p>Gunakan kode berikut untuk ${purpose}:</p><p style="font-size:28px;font-weight:700;letter-spacing:8px">${otp}</p><p>Kode berlaku selama 10 menit. Jika Anda tidak meminta kode ini, abaikan email ini.</p>`,
  });
}
