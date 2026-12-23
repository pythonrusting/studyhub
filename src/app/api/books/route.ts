import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, getUploadDir } from "@/lib/db";

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const books = db
    .prepare(
      "SELECT id, title, subject, filename, file_size, mime_type, created_at FROM books WHERE user_id = ? ORDER BY created_at DESC"
    )
    .all(user.id);

  return NextResponse.json({ books });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const titleInput = String(formData.get("title") || "").trim();
    const subjectInput = String(formData.get("subject") || "General").trim();

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a PDF file." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File must be between 1 byte and 25 MB." },
        { status: 400 }
      );
    }

    const originalName = path.basename(file.name || "document.pdf");
    const isPdf =
      file.type === "application/pdf" ||
      originalName.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      return NextResponse.json(
        { error: "Only PDF files are supported for secure reading." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    // Verify PDF magic header (%PDF-)
    if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      return NextResponse.json(
        { error: "Invalid PDF file signature." },
        { status: 400 }
      );
    }

    const id = crypto.randomUUID();
    const storedName = `${id}.pdf`;
    const uploadDir = getUploadDir();
    fs.writeFileSync(path.join(uploadDir, storedName), buffer);

    const title = (
      titleInput || originalName.replace(/\.pdf$/i, "")
    ).slice(0, 120);
    const subject = (subjectInput || "General").slice(0, 80);
    const now = Date.now();

    const db = getDb();
    db.prepare(
      "INSERT INTO books (id, user_id, title, subject, filename, stored_name, file_size, mime_type, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(
      id,
      user.id,
      title,
      subject,
      originalName,
      storedName,
      file.size,
      "application/pdf",
      now
    );

    const book = db
      .prepare(
        "SELECT id, title, subject, filename, file_size, mime_type, created_at FROM books WHERE id = ?"
      )
      .get(id);

    return NextResponse.json({ book }, { status: 201 });
  } catch (err) {
    console.error("upload book error:", err);
    return NextResponse.json(
      { error: "Failed to upload PDF." },
      { status: 500 }
    );
  }
}
