import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, getUploadDir } from "@/lib/db";

export async function GET(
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
    .prepare(
      "SELECT filename, stored_name, mime_type FROM books WHERE id = ? AND user_id = ?"
    )
    .get(id, user.id) as
    | { filename: string; stored_name: string; mime_type: string }
    | undefined;

  if (!book) {
    return NextResponse.json({ error: "Book not found" }, { status: 404 });
  }

  const filePath = path.join(getUploadDir(), path.basename(book.stored_name));
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: "File missing on disk" }, { status: 404 });
  }

  const fileBuffer = fs.readFileSync(filePath);
  const safeFilename = book.filename.replace(/["\r\n]/g, "_");

  return new NextResponse(fileBuffer, {
    status: 200,
    headers: {
      "Content-Type": book.mime_type || "application/pdf",
      "Content-Disposition": `inline; filename="${safeFilename}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
