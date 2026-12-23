import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  createSession,
  hmacHash,
  isValidEmail,
  MAX_OTP_ATTEMPTS,
  normalizeEmail,
  seedStarterData,
  timingSafeEqualHex,
} from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      email?: string;
      code?: string;
      name?: string;
      role?: string;
    };
    const email = normalizeEmail(body.email || "");
    const code = (body.code || "").trim();

    if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
      return NextResponse.json(
        { error: "Enter a valid email and 6-digit OTP code." },
        { status: 400 }
      );
    }

    const db = getDb();
    const now = Date.now();

    const otpRow = db
      .prepare(
        `SELECT id, code_hash, expires_at, attempts
         FROM otp_codes
         WHERE email = ? AND used = 0
         ORDER BY created_at DESC
         LIMIT 1`
      )
      .get(email) as
      | {
          id: string;
          code_hash: string;
          expires_at: number;
          attempts: number;
        }
      | undefined;

    if (!otpRow) {
      return NextResponse.json(
        { error: "No active OTP found. Please request a new code." },
        { status: 400 }
      );
    }

    if (otpRow.expires_at < now) {
      db.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").run(otpRow.id);
      return NextResponse.json(
        { error: "OTP has expired. Please request a new code." },
        { status: 400 }
      );
    }

    if (otpRow.attempts >= MAX_OTP_ATTEMPTS) {
      db.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").run(otpRow.id);
      return NextResponse.json(
        { error: "Too many failed attempts. Please request a new OTP." },
        { status: 429 }
      );
    }

    const candidateHash = hmacHash(`${email}:${code}`);
    const isMatch = timingSafeEqualHex(candidateHash, otpRow.code_hash);

    if (!isMatch) {
      db.prepare(
        "UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?"
      ).run(otpRow.id);
      const remaining = Math.max(0, MAX_OTP_ATTEMPTS - (otpRow.attempts + 1));
      return NextResponse.json(
        {
          error: `Invalid OTP code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`,
        },
        { status: 401 }
      );
    }

    // Mark OTP as consumed
    db.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").run(otpRow.id);

    let user = db
      .prepare("SELECT id, email, name, role FROM users WHERE email = ?")
      .get(email) as
      | { id: string; email: string; name: string; role: string }
      | undefined;

    if (!user) {
      const userId = crypto.randomUUID();
      const defaultName =
        (body.name || "").trim().slice(0, 60) || email.split("@")[0];
      const role = body.role === "teacher" ? "teacher" : "student";
      db.prepare(
        "INSERT INTO users (id, email, name, role, created_at) VALUES (?, ?, ?, ?, ?)"
      ).run(userId, email, defaultName, role, now);
      seedStarterData(userId);
      user = { id: userId, email, name: defaultName, role };
    }

    await createSession(user.id);

    return NextResponse.json({
      ok: true,
      user,
    });
  } catch (err) {
    console.error("verify-otp error:", err);
    return NextResponse.json(
      { error: "Verification failed. Please try again." },
      { status: 500 }
    );
  }
}
