import "server-only";

import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { emailOTP } from "better-auth/plugins";
import { prisma } from "@/lib/db/prisma";
import { sendOtpEmail } from "@/lib/auth/email";
import { hashOtp } from "@/lib/auth/otp";

const secret = process.env.BETTER_AUTH_SECRET;
const baseURL = process.env.BETTER_AUTH_URL;

if (!secret || secret.length < 32) {
  throw new Error("BETTER_AUTH_SECRET must contain at least 32 characters.");
}

if (!baseURL) {
  throw new Error("BETTER_AUTH_URL must be configured before starting OTW.");
}

export const auth = betterAuth({
  appName: "OTW",
  baseURL,
  secret,
  trustedOrigins: [new URL(baseURL).origin],
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  user: {
    additionalFields: {
      role: {
        type: ["USER", "PLATFORM_ADMIN"],
        required: false,
        defaultValue: "USER",
        input: false,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await prisma.workspace.create({
            data: {
              name: `${user.name} - Pribadi`,
              type: "PERSONAL",
              currency: "IDR",
              members: {
                create: {
                  userId: user.id,
                  role: "OWNER",
                },
              },
            },
          });
        },
      },
    },
  },
  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: 600,
      allowedAttempts: 5,
      rateLimit: {
        window: 60,
        max: 3,
      },
      sendVerificationOnSignUp: true,
      overrideDefaultEmailVerification: true,
      storeOTP: { hash: async (otp) => hashOtp(otp, secret) },
      async sendVerificationOTP({ email, otp, type }) {
        void sendOtpEmail(email, otp, type).catch((error: unknown) => {
          console.error(
            JSON.stringify({
              level: "error",
              event: "auth.otp_email_delivery_failed",
              type,
              error: error instanceof Error ? error.message : "Unknown SMTP error",
            }),
          );
        });
      },
    }),
  ],
});
