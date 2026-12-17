import { describe, expect, it } from "vitest";
import { hashOtp } from "@/lib/auth/otp";

describe("hashOtp", () => {
  it("uses a keyed digest so a stored OTP cannot be checked without the server secret", () => {
    expect(hashOtp("123456", "first-secret")).not.toBe(
      hashOtp("123456", "second-secret"),
    );
    expect(hashOtp("123456", "first-secret")).not.toBe("123456");
  });

  it("produces the same digest for verification of the same OTP and secret", () => {
    expect(hashOtp("123456", "test-secret")).toBe(
      hashOtp("123456", "test-secret"),
    );
    expect(hashOtp("123456", "test-secret")).not.toBe(
      hashOtp("654321", "test-secret"),
    );
  });
});
