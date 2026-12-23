import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  generateOtpCode,
  hmacHash,
  isValidEmail,
  normalizeEmail,
  OTP_RATE_LIMIT_COUNT,
  OTP_RATE_LIMIT_WINDOW_MS,
  OTP_TTL_MS,
  sendOtpEmail,
} from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { email?: string };
    const email = normalizeEmail(body.email || "");

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const db = getDb();
    const now = Date.now();
    const windowStart = now - OTP_RATE_LIMIT_WINDOW_MS;

    const recentCountRow = db
      .prepare(
        "SELECT COUNT(*) as cnt FROM otp_codes WHERE email = ? AND created_at > ?"
      )
      .get(email, windowStart) as { cnt: number };

    if (recentCountRow.cnt >= OTP_RATE_LIMIT_COUNT) {
      return NextResponse.json(
        {
          error:
            "Too many OTP requests. Please wait a few minutes before requesting another code.",
        },
        { status: 429 }
      );
    }

    const code = generateOtpCode();
    const codeHash = hmacHash(`${email}:${code}`);
    const expiresAt = now + OTP_TTL_MS;

    // Invalidate any previous unused OTPs for this email
    db.prepare(
      "UPDATE otp_codes SET used = 1 WHERE email = ? AND used = 0"
    ).run(email);

    db.prepare(
      "INSERT INTO otp_codes (id, email, code_hash, expires_at, attempts, used, created_at) VALUES (?, ?, ?, ?, 0, 0, ?)"
    ).run(crypto.randomUUID(), email, codeHash, expiresAt, now);

    const delivery = await sendOtpEmail(email, code);

    return NextResponse.json({
      ok: true,
      message:
        delivery.deliveredVia === "smtp"
          ? "Verification code sent to your email."
          : "Verification code generated (Dev Preview mode — configure SMTP in .env for live email).",
      deliveredVia: delivery.deliveredVia,
      devOtp: delivery.devOtp,
      expiresInMinutes: 10,
    });
  } catch (err) {
    console.error("request-otp error:", err);
    return NextResponse.json(
      { error: "Unable to send verification code. Please try again." },
      { status: 500 }
    );
  }
}
