import "server-only";

import nodemailer from "nodemailer";

type VerificationEmailType =
  | "sign-in"
  | "email-verification"
  | "forget-password"
  | "change-email";

function createSmtpTransport() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT);
  const username = process.env.SMTP_USERNAME;
  const password = process.env.SMTP_PASSWORD;

  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("SMTP_HOST and SMTP_PORT must be configured.");
  }

  if (Boolean(username) !== Boolean(password)) {
    throw new Error("SMTP_USERNAME and SMTP_PASSWORD must be configured together.");
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === "true",
    ...(username && password ? { auth: { user: username, pass: password } } : {}),
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
}

export async function sendOtpEmail(
  email: string,
  otp: string,
  type: VerificationEmailType,
) {
  const from = process.env.SMTP_FROM;
  if (!from) throw new Error("SMTP_FROM must be configured.");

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

  await createSmtpTransport().sendMail({
    from,
    to: email,
    subject,
    text: `Kode OTP Anda untuk ${purpose}: ${otp}\n\nKode berlaku selama 10 menit. Jika Anda tidak meminta kode ini, abaikan email ini.`,
    html: `<p>Gunakan kode berikut untuk ${purpose}:</p><p style="font-size:28px;font-weight:700;letter-spacing:8px">${otp}</p><p>Kode berlaku selama 10 menit. Jika Anda tidak meminta kode ini, abaikan email ini.</p>`,
  });
}

export async function sendChangeEmailConfirmation(
  userEmail: string,
  newEmail: string,
  url: string,
) {
  const from = process.env.SMTP_FROM;
  if (!from) throw new Error("SMTP_FROM must be configured.");

  await createSmtpTransport().sendMail({
    from,
    to: userEmail,
    subject: "Konfirmasi perubahan email OTW",
    text: `Permintaan ini akan mengganti email akun OTW menjadi ${newEmail}. Konfirmasi perubahan: ${url}\n\nJika Anda tidak meminta perubahan ini, abaikan email ini.`,
    html: `<p>Permintaan ini akan mengganti email akun OTW menjadi <strong>${newEmail}</strong>.</p><p><a href="${url}">Konfirmasi perubahan email</a></p><p>Jika Anda tidak meminta perubahan ini, abaikan email ini.</p>`,
  });
}

export async function sendFailedLoginAlert(recipientEmails: string[]) {
  if (recipientEmails.length === 0) return;
  const from = process.env.SMTP_FROM;
  if (!from) throw new Error("SMTP_FROM must be configured.");

  await createSmtpTransport().sendMail({
    from,
    to: recipientEmails,
    subject: "Peringatan keamanan akun OTW",
    text: "Terdeteksi sedikitnya tiga percobaan masuk yang gagal dalam 15 menit. Jika aktivitas ini tidak dikenali, tinjau keamanan akun administrator.",
  });
}
