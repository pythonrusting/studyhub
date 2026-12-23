import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

const DEFAULT_BOARD_DATA = {
  slides: [
    {
      id: "slide-1",
      title: "Slide 1",
      elements: [],
      paths: [],
    },
  ],
};

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const rows = db
    .prepare(
      "SELECT id, title, data_json, updated_at FROM boards WHERE user_id = ? ORDER BY updated_at DESC"
    )
    .all(user.id) as Array<{
    id: string;
    title: string;
    data_json: string;
    updated_at: number;
  }>;

  const boards = rows.map((r) => ({
    id: r.id,
    title: r.title,
    data: JSON.parse(r.data_json),
    updated_at: r.updated_at,
  }));

  return NextResponse.json({ boards });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as { title?: string; data?: unknown };
  const title = (body.title || "Untitled Presentation").trim().slice(0, 100);
  const data = body.data || DEFAULT_BOARD_DATA;
  const id = crypto.randomUUID();
  const now = Date.now();

  const db = getDb();
  db.prepare(
    "INSERT INTO boards (id, user_id, title, data_json, updated_at) VALUES (?, ?, ?, ?, ?)"
  ).run(id, user.id, title || "Untitled Presentation", JSON.stringify(data), now);

  return NextResponse.json(
    {
      board: {
        id,
        title: title || "Untitled Presentation",
        data,
        updated_at: now,
      },
    },
    { status: 201 }
  );
}
