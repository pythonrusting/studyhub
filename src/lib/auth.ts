import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";
import nodemailer from "nodemailer";
import { getDb } from "./db";

export const SESSION_COOKIE_NAME = "studyhub_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
export const OTP_TTL_MS = 1000 * 60 * 10; // 10 minutes
export const MAX_OTP_ATTEMPTS = 5;
export const OTP_RATE_LIMIT_COUNT = 3;
export const OTP_RATE_LIMIT_WINDOW_MS = 1000 * 60 * 10; // 10 minutes

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

function getAuthSecret(): string {
  if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 16) {
    return process.env.AUTH_SECRET;
  }
  const secretPath = path.join(process.cwd(), "data", ".auth_secret");
  try {
    if (fs.existsSync(secretPath)) {
      return fs.readFileSync(secretPath, "utf8").trim();
    }
    const dir = path.dirname(secretPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const generated = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(secretPath, generated, { mode: 0o600 });
    return generated;
  } catch {
    return "studyhub-fallback-dev-secret-change-in-prod";
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

export function hmacHash(value: string): string {
  return crypto
    .createHmac("sha256", getAuthSecret())
    .update(value)
    .digest("hex");
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export async function sendOtpEmail(
  email: string,
  code: string
): Promise<{ deliveredVia: "smtp" | "dev-preview"; devOtp?: string }> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const port = Number(process.env.SMTP_PORT || "587");
  const from = process.env.SMTP_FROM || "StudyHub <noreply@studyhub.local>";

  if (host && user && pass) {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from,
      to: email,
      subject: `Your StudyHub Login Code: ${code}`,
      text: `Your one-time verification code is ${code}. It expires in 10 minutes. Never share this code with anyone.`,
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="margin: 0 0 12px; color: #0f172a;">StudyHub Verification Code</h2>
          <p style="color: #475569; font-size: 15px;">Use this one-time password to sign in to your free student workspace:</p>
          <div style="font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #4f46e5; background: #eef2ff; padding: 16px; text-align: center; border-radius: 8px; margin: 20px 0;">
            ${code}
          </div>
          <p style="color: #64748b; font-size: 13px;">This code expires in 10 minutes. If you didn't request this, you can safely ignore this email.</p>
        </div>
      `,
    });

    return { deliveredVia: "smtp" };
  }

  console.log(`\n[StudyHub OTP] Email: ${email} | Code: ${code} (expires in 10m)\n`);
  return {
    deliveredVia: "dev-preview",
    devOtp: process.env.NODE_ENV === "production" ? undefined : code,
  };
}

export async function createSession(userId: string): Promise<void> {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hmacHash(rawToken);
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;

  db.prepare(
    "INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)"
  ).run(crypto.randomUUID(), userId, tokenHash, expiresAt, now);

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export async function getSessionUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const db = getDb();
  const tokenHash = hmacHash(rawToken);
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.name, u.role, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | { id: string; email: string; name: string; role: string; expires_at: number }
    | undefined;

  if (!row) return null;
  if (row.expires_at < Date.now()) {
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
    return null;
  }

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
  };
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const db = getDb();
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(
      hmacHash(rawToken)
    );
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export function seedStarterData(userId: string): void {
  const db = getDb();
  const now = Date.now();

  const noteInsert = db.prepare(
    "INSERT INTO sticky_notes (id, user_id, title, content, color, pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  );
  noteInsert.run(
    crypto.randomUUID(),
    userId,
    "Exam Week Formula Check",
    "Review integration by parts, Bayes' theorem, and Newton's cooling law before Friday.",
    "amber",
    1,
    now,
    now
  );
  noteInsert.run(
    crypto.randomUUID(),
    userId,
    "Presentation Tip",
    "Keep slides visual: max 3 bullet points per slide and use the Presentation Board to sketch diagrams first.",
    "sky",
    0,
    now,
    now
  );

  const mathId = crypto.randomUUID();
  const csId = crypto.randomUUID();
  const subjectInsert = db.prepare(
    "INSERT INTO subjects (id, user_id, name, color, created_at) VALUES (?, ?, ?, ?, ?)"
  );
  subjectInsert.run(mathId, userId, "Mathematics", "indigo", now);
  subjectInsert.run(csId, userId, "Computer Science", "emerald", now);

  const chapterInsert = db.prepare(
    "INSERT INTO chapters (id, user_id, subject_id, title, status, priority, notes, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  );
  chapterInsert.run(
    crypto.randomUUID(),
    userId,
    mathId,
    "1. Limits & Continuity",
    "covered",
    "medium",
    "Solved 25 practice problems.",
    now
  );
  chapterInsert.run(
    crypto.randomUUID(),
    userId,
    mathId,
    "2. Differential Calculus",
    "in_progress",
    "high",
    "Chain rule & implicit differentiation remaining.",
    now
  );
  chapterInsert.run(
    crypto.randomUUID(),
    userId,
    mathId,
    "3. Integral Calculus",
    "backlog",
    "high",
    "Pending backlog chapter — start with substitution method.",
    now
  );
  chapterInsert.run(
    crypto.randomUUID(),
    userId,
    csId,
    "1. Data Structures & Arrays",
    "covered",
    "medium",
    "Completed arrays, stacks, and queues.",
    now
  );
  chapterInsert.run(
    crypto.randomUUID(),
    userId,
    csId,
    "2. Trees & Graphs",
    "backlog",
    "high",
    "Need to practice BFS/DFS traversal.",
    now
  );

  const starterBoard = {
    slides: [
      {
        id: "slide-1",
        title: "Title Slide",
        elements: [
          {
            id: "el-1",
            type: "rect",
            x: 80,
            y: 60,
            w: 640,
            h: 120,
            color: "#eef2ff",
            stroke: "#4f46e5",
            text: "",
          },
          {
            id: "el-2",
            type: "text",
            x: 110,
            y: 95,
            w: 580,
            h: 50,
            color: "#1e1b4b",
            stroke: "#4f46e5",
            text: "My Class Presentation Outline",
          },
          {
            id: "el-3",
            type: "text",
            x: 110,
            y: 220,
            w: 580,
            h: 80,
            color: "#334155",
            stroke: "#64748b",
            text: "Use shapes, freehand pen, and text boxes to rehearse your talk!",
          },
        ],
        paths: [],
      },
    ],
  };

  db.prepare(
    "INSERT INTO boards (id, user_id, title, data_json, updated_at) VALUES (?, ?, ?, ?, ?)"
  ).run(
    crypto.randomUUID(),
    userId,
    "Starter Presentation Deck",
    JSON.stringify(starterBoard),
    now
  );
}
