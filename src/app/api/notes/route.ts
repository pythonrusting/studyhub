import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

const ALLOWED_COLORS = new Set(["amber", "sky", "emerald", "rose", "violet"]);

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const notes = db
    .prepare(
      "SELECT id, title, content, color, pinned, created_at, updated_at FROM sticky_notes WHERE user_id = ? ORDER BY pinned DESC, updated_at DESC"
    )
    .all(user.id);

  return NextResponse.json({ notes });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as {
    title?: string;
    content?: string;
    color?: string;
    pinned?: boolean;
  };

  const title = (body.title || "Untitled Note").trim().slice(0, 120);
  const content = (body.content || "").trim().slice(0, 4000);
  const color = ALLOWED_COLORS.has(body.color || "")
    ? (body.color as string)
    : "amber";
  const pinned = body.pinned ? 1 : 0;
  const now = Date.now();
  const id = crypto.randomUUID();

  const db = getDb();
  db.prepare(
    "INSERT INTO sticky_notes (id, user_id, title, content, color, pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(id, user.id, title || "Untitled Note", content, color, pinned, now, now);

  const note = db
    .prepare(
      "SELECT id, title, content, color, pinned, created_at, updated_at FROM sticky_notes WHERE id = ? AND user_id = ?"
    )
    .get(id, user.id);

  return NextResponse.json({ note }, { status: 201 });
}
