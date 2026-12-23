import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

const ALLOWED_COLORS = new Set(["amber", "sky", "emerald", "rose", "violet"]);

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
    .prepare("SELECT id, title, content, color, pinned FROM sticky_notes WHERE id = ? AND user_id = ?")
    .get(id, user.id) as
    | { id: string; title: string; content: string; color: string; pinned: number }
    | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Note not found" }, { status: 404 });
  }

  const body = (await req.json()) as {
    title?: string;
    content?: string;
    color?: string;
    pinned?: boolean;
  };

  const title =
    body.title !== undefined
      ? body.title.trim().slice(0, 120) || "Untitled Note"
      : existing.title;
  const content =
    body.content !== undefined
      ? body.content.trim().slice(0, 4000)
      : existing.content;
  const color =
    body.color && ALLOWED_COLORS.has(body.color)
      ? body.color
      : existing.color;
  const pinned =
    body.pinned !== undefined ? (body.pinned ? 1 : 0) : existing.pinned;
  const now = Date.now();

  db.prepare(
    "UPDATE sticky_notes SET title = ?, content = ?, color = ?, pinned = ?, updated_at = ? WHERE id = ? AND user_id = ?"
  ).run(title, content, color, pinned, now, id, user.id);

  const note = db
    .prepare(
      "SELECT id, title, content, color, pinned, created_at, updated_at FROM sticky_notes WHERE id = ? AND user_id = ?"
    )
    .get(id, user.id);

  return NextResponse.json({ note });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const db = getDb();
  const result = db
    .prepare("DELETE FROM sticky_notes WHERE id = ? AND user_id = ?")
    .run(id, user.id);

  if (result.changes === 0) {
    return NextResponse.json({ error: "Note not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
