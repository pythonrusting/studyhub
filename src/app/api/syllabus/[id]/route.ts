import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

const ALLOWED_STATUSES = new Set(["backlog", "in_progress", "covered"]);
const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const db = getDb();
  const existing = db
    .prepare(
      "SELECT id, title, status, priority, notes FROM chapters WHERE id = ? AND user_id = ?"
    )
    .get(id, user.id) as
    | {
        id: string;
        title: string;
        status: string;
        priority: string;
        notes: string;
      }
    | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
  }

  const body = (await req.json()) as {
    title?: string;
    status?: string;
    priority?: string;
    notes?: string;
  };

  const title =
    body.title !== undefined
      ? body.title.trim().slice(0, 140) || existing.title
      : existing.title;
  const status =
    body.status && ALLOWED_STATUSES.has(body.status)
      ? body.status
      : existing.status;
  const priority =
    body.priority && ALLOWED_PRIORITIES.has(body.priority)
      ? body.priority
      : existing.priority;
  const notes =
    body.notes !== undefined
      ? body.notes.trim().slice(0, 1000)
      : existing.notes;
  const now = Date.now();

  db.prepare(
    "UPDATE chapters SET title = ?, status = ?, priority = ?, notes = ?, updated_at = ? WHERE id = ? AND user_id = ?"
  ).run(title, status, priority, notes, now, id, user.id);

  const chapter = db
    .prepare(
      "SELECT id, subject_id, title, status, priority, notes, updated_at FROM chapters WHERE id = ? AND user_id = ?"
    )
    .get(id, user.id);

  return NextResponse.json({ chapter });
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind") || "chapter";
  const db = getDb();

  if (kind === "subject") {
    const res = db
      .prepare("DELETE FROM subjects WHERE id = ? AND user_id = ?")
      .run(id, user.id);
    if (res.changes === 0) {
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  }

  const res = db
    .prepare("DELETE FROM chapters WHERE id = ? AND user_id = ?")
    .run(id, user.id);
  if (res.changes === 0) {
    return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
