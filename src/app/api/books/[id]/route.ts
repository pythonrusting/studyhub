import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, getUploadDir } from "@/lib/db";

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
  const book = db
    .prepare("SELECT id, stored_name FROM books WHERE id = ? AND user_id = ?")
    .get(id, user.id) as { id: string; stored_name: string } | undefined;

  if (!book) {
    return NextResponse.json({ error: "Book not found" }, { status: 404 });
  }

  db.prepare("DELETE FROM books WHERE id = ? AND user_id = ?").run(id, user.id);

  const filePath = path.join(getUploadDir(), path.basename(book.stored_name));
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }

  return NextResponse.json({ ok: true });
}
