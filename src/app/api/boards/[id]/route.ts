import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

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
    .prepare("SELECT id, title, data_json FROM boards WHERE id = ? AND user_id = ?")
    .get(id, user.id) as
    | { id: string; title: string; data_json: string }
    | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Board not found" }, { status: 404 });
  }

  const body = (await req.json()) as { title?: string; data?: unknown };
  const title =
    body.title !== undefined
      ? body.title.trim().slice(0, 100) || existing.title
      : existing.title;
  const dataJson =
    body.data !== undefined ? JSON.stringify(body.data) : existing.data_json;
  const now = Date.now();

  db.prepare(
    "UPDATE boards SET title = ?, data_json = ?, updated_at = ? WHERE id = ? AND user_id = ?"
  ).run(title, dataJson, now, id, user.id);

  return NextResponse.json({
    board: {
      id,
      title,
      data: JSON.parse(dataJson),
      updated_at: now,
    },
  });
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
  const res = db
    .prepare("DELETE FROM boards WHERE id = ? AND user_id = ?")
    .run(id, user.id);

  if (res.changes === 0) {
    return NextResponse.json({ error: "Board not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
