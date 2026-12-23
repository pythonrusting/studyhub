import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

const ALLOWED_STATUSES = new Set(["backlog", "in_progress", "covered"]);
const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const subjects = db
    .prepare(
      "SELECT id, name, color, created_at FROM subjects WHERE user_id = ? ORDER BY created_at ASC"
    )
    .all(user.id);
  const chapters = db
    .prepare(
      "SELECT id, subject_id, title, status, priority, notes, updated_at FROM chapters WHERE user_id = ? ORDER BY updated_at DESC"
    )
    .all(user.id);

  return NextResponse.json({ subjects, chapters });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as {
    type?: "subject" | "chapter";
    name?: string;
    color?: string;
    subjectId?: string;
    title?: string;
    status?: string;
    priority?: string;
    notes?: string;
  };

  const db = getDb();
  const now = Date.now();

  if (body.type === "subject") {
    const name = (body.name || "").trim().slice(0, 80);
    if (!name) {
      return NextResponse.json(
        { error: "Subject name is required." },
        { status: 400 }
      );
    }
    const id = crypto.randomUUID();
    const color = (body.color || "indigo").slice(0, 20);
    db.prepare(
      "INSERT INTO subjects (id, user_id, name, color, created_at) VALUES (?, ?, ?, ?, ?)"
    ).run(id, user.id, name, color, now);

    const subject = db
      .prepare("SELECT id, name, color, created_at FROM subjects WHERE id = ?")
      .get(id);
    return NextResponse.json({ subject }, { status: 201 });
  }

  // Default: create chapter
  const subjectId = (body.subjectId || "").trim();
  const title = (body.title || "").trim().slice(0, 140);
  if (!subjectId || !title) {
    return NextResponse.json(
      { error: "Subject and chapter title are required." },
      { status: 400 }
    );
  }

  const subjectOwned = db
    .prepare("SELECT id FROM subjects WHERE id = ? AND user_id = ?")
    .get(subjectId, user.id);
  if (!subjectOwned) {
    return NextResponse.json({ error: "Subject not found" }, { status: 404 });
  }

  const status = ALLOWED_STATUSES.has(body.status || "")
    ? (body.status as string)
    : "backlog";
  const priority = ALLOWED_PRIORITIES.has(body.priority || "")
    ? (body.priority as string)
    : "medium";
  const notes = (body.notes || "").trim().slice(0, 1000);
  const id = crypto.randomUUID();

  db.prepare(
    "INSERT INTO chapters (id, user_id, subject_id, title, status, priority, notes, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(id, user.id, subjectId, title, status, priority, notes, now);

  const chapter = db
    .prepare(
      "SELECT id, subject_id, title, status, priority, notes, updated_at FROM chapters WHERE id = ?"
    )
    .get(id);

  return NextResponse.json({ chapter }, { status: 201 });
}
