"use client";

import React, { useState } from "react";
import { Pin, Plus, Search, Trash2 } from "lucide-react";

export interface StickyNote {
  id: string;
  title: string;
  content: string;
  color: "amber" | "sky" | "emerald" | "rose" | "violet";
  pinned: number;
  updated_at: number;
}

const COLOR_STYLES: Record<
  StickyNote["color"],
  { bg: string; border: string; badge: string }
> = {
  amber: {
    bg: "bg-amber-50",
    border: "border-amber-200",
    badge: "bg-amber-400",
  },
  sky: {
    bg: "bg-sky-50",
    border: "border-sky-200",
    badge: "bg-sky-400",
  },
  emerald: {
    bg: "bg-emerald-50",
    border: "border-emerald-200",
    badge: "bg-emerald-400",
  },
  rose: {
    bg: "bg-rose-50",
    border: "border-rose-200",
    badge: "bg-rose-400",
  },
  violet: {
    bg: "bg-violet-50",
    border: "border-violet-200",
    badge: "bg-violet-400",
  },
};

export function StickyNotesTab({
  notes,
  onNotesChange,
}: {
  notes: StickyNote[];
  onNotesChange: (notes: StickyNote[]) => void;
}) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [color, setColor] = useState<StickyNote["color"]>("amber");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() && !content.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || "Quick Note",
          content: content.trim(),
          color,
        }),
      });
      const data = await res.json();
      if (res.ok && data.note) {
        onNotesChange([data.note, ...notes]);
        setTitle("");
        setContent("");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdate(
    id: string,
    patch: Partial<Pick<StickyNote, "title" | "content" | "color">> & {
      pinned?: boolean | number;
    }
  ) {
    const res = await fetch(`/api/notes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (res.ok && data.note) {
      const updated = notes.map((n) => (n.id === id ? data.note : n));
      updated.sort((a, b) => b.pinned - a.pinned || b.updated_at - a.updated_at);
      onNotesChange(updated);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/notes/${id}`, { method: "DELETE" });
    if (res.ok) {
      onNotesChange(notes.filter((n) => n.id !== id));
    }
  }

  const filtered = notes.filter(
    (n) =>
      n.title.toLowerCase().includes(search.toLowerCase()) ||
      n.content.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Sticky Notes</h2>
          <p className="text-sm text-slate-500">
            Pin key formulas, exam reminders, and quick study ideas.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Create form */}
      <form
        onSubmit={handleCreate}
        className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Note title (e.g., Physics Constants)"
            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <div className="flex items-center gap-2">
            {(Object.keys(COLOR_STYLES) as StickyNote["color"][]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                title={c}
                className={`w-6 h-6 rounded-full ${COLOR_STYLES[c].badge} cursor-pointer transition ${
                  color === c ? "ring-2 ring-offset-2 ring-slate-900 scale-110" : "opacity-75 hover:opacity-100"
                }`}
              />
            ))}
          </div>
        </div>
        <textarea
          rows={2}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Write your note here..."
          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            {saving ? "Adding..." : "Add Sticky Note"}
          </button>
        </div>
      </form>

      {/* Notes grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-slate-300 text-slate-500 text-sm">
          No sticky notes match your filter. Add one above!
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((note) => {
            const style = COLOR_STYLES[note.color] || COLOR_STYLES.amber;
            return (
              <div
                key={note.id}
                className={`rounded-2xl border ${style.border} ${style.bg} p-4 flex flex-col justify-between shadow-sm transition hover:shadow-md`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <input
                      type="text"
                      defaultValue={note.title}
                      onBlur={(e) => {
                        if (e.target.value !== note.title) {
                          handleUpdate(note.id, { title: e.target.value });
                        }
                      }}
                      className="font-bold text-slate-900 bg-transparent border-b border-transparent focus:border-slate-400 focus:outline-none text-sm w-full"
                    />
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdate(note.id, { pinned: !note.pinned })
                        }
                        title={note.pinned ? "Unpin" : "Pin"}
                        className={`p-1.5 rounded-lg transition cursor-pointer ${
                          note.pinned
                            ? "bg-slate-900 text-white"
                            : "text-slate-500 hover:bg-black/5"
                        }`}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(note.id)}
                        title="Delete"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-black/5 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={4}
                    defaultValue={note.content}
                    onBlur={(e) => {
                      if (e.target.value !== note.content) {
                        handleUpdate(note.id, { content: e.target.value });
                      }
                    }}
                    className="w-full bg-transparent text-sm text-slate-700 resize-none focus:outline-none"
                  />
                </div>
                <div className="pt-2 mt-2 border-t border-black/5 flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    {new Date(note.updated_at).toLocaleDateString()}
                  </span>
                  <div className="flex items-center gap-1">
                    {(Object.keys(COLOR_STYLES) as StickyNote["color"][]).map(
                      (c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => handleUpdate(note.id, { color: c })}
                          className={`w-3.5 h-3.5 rounded-full ${COLOR_STYLES[c].badge} cursor-pointer ${
                            note.color === c ? "ring-1 ring-slate-900" : "opacity-50"
                          }`}
                        />
                      )
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
