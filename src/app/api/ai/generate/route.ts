import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { generateStudyContent } from "@/lib/ai";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const rows = db
    .prepare(
      "SELECT id, subject, chapter, mode, items_json, created_at FROM quizzes WHERE user_id = ? ORDER BY created_at DESC LIMIT 15"
    )
    .all(user.id) as Array<{
    id: string;
    subject: string;
    chapter: string;
    mode: string;
    items_json: string;
    created_at: number;
  }>;

  const history = rows.map((r) => ({
    id: r.id,
    subject: r.subject,
    chapter: r.chapter,
    mode: r.mode,
    items: JSON.parse(r.items_json),
    created_at: r.created_at,
  }));

  return NextResponse.json({ history });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as {
    subject?: string;
    chapter?: string;
    mode?: string;
    difficulty?: string;
    focusNotes?: string;
  };

  const subject = (body.subject || "").trim().slice(0, 100);
  const chapter = (body.chapter || "").trim().slice(0, 140);
  if (!subject || !chapter) {
    return NextResponse.json(
      { error: "Subject and chapter are required." },
      { status: 400 }
    );
  }

  const mode = body.mode === "problems" ? "problems" : "quiz";
  const difficulty =
    body.difficulty === "easy" || body.difficulty === "hard"
      ? body.difficulty
      : "medium";
  const focusNotes = (body.focusNotes || "").trim().slice(0, 500);

  const result = await generateStudyContent({
    subject,
    chapter,
    mode,
    difficulty,
    focusNotes,
  });

  const db = getDb();
  const id = crypto.randomUUID();
  const now = Date.now();
  db.prepare(
    "INSERT INTO quizzes (id, user_id, subject, chapter, mode, items_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(
    id,
    user.id,
    subject,
    chapter,
    result.mode,
    JSON.stringify(result.items),
    now
  );

  return NextResponse.json({
    id,
    subject,
    chapter,
    mode: result.mode,
    source: result.source,
    items: result.items,
    created_at: now,
  });
}
