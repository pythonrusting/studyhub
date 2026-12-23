"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";

export interface Subject {
  id: string;
  name: string;
  color: string;
}

export interface Chapter {
  id: string;
  subject_id: string;
  title: string;
  status: "backlog" | "in_progress" | "covered";
  priority: "low" | "medium" | "high";
  notes: string;
  updated_at: number;
}

const STATUS_META = {
  backlog: {
    label: "Backlog Pending",
    badge: "bg-rose-100 text-rose-800 border-rose-200",
    icon: AlertCircle,
  },
  in_progress: {
    label: "In Progress",
    badge: "bg-amber-100 text-amber-800 border-amber-200",
    icon: Clock,
  },
  covered: {
    label: "Covered",
    badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
    icon: CheckCircle2,
  },
};

export function SyllabusTab({
  subjects,
  chapters,
  onSubjectsChange,
  onChaptersChange,
  onPracticeWithAi,
}: {
  subjects: Subject[];
  chapters: Chapter[];
  onSubjectsChange: (subjects: Subject[]) => void;
  onChaptersChange: (chapters: Chapter[]) => void;
  onPracticeWithAi: (subject: string, chapter: string, notes: string) => void;
}) {
  const [filter, setFilter] = useState<
    "all" | "backlog" | "in_progress" | "covered"
  >("all");
  const [newSubject, setNewSubject] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    subjects[0]?.id || ""
  );
  const [newChapterTitle, setNewChapterTitle] = useState("");
  const [newChapterStatus, setNewChapterStatus] = useState<
    "backlog" | "in_progress" | "covered"
  >("backlog");
  const [newChapterPriority, setNewChapterPriority] = useState<
    "low" | "medium" | "high"
  >("medium");
  const [newChapterNotes, setNewChapterNotes] = useState("");

  const total = chapters.length;
  const coveredCount = chapters.filter((c) => c.status === "covered").length;
  const backlogCount = chapters.filter((c) => c.status === "backlog").length;
  const inProgressCount = chapters.filter(
    (c) => c.status === "in_progress"
  ).length;
  const pct = total > 0 ? Math.round((coveredCount / total) * 100) : 0;

  async function handleAddSubject(e: React.FormEvent) {
    e.preventDefault();
    if (!newSubject.trim()) return;
    const res = await fetch("/api/syllabus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "subject", name: newSubject.trim() }),
    });
    const data = await res.json();
    if (res.ok && data.subject) {
      const next = [...subjects, data.subject];
      onSubjectsChange(next);
      setSelectedSubjectId(data.subject.id);
      setNewSubject("");
    }
  }

  async function handleAddChapter(e: React.FormEvent) {
    e.preventDefault();
    const targetSubject = selectedSubjectId || subjects[0]?.id;
    if (!targetSubject || !newChapterTitle.trim()) return;
    const res = await fetch("/api/syllabus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "chapter",
        subjectId: targetSubject,
        title: newChapterTitle.trim(),
        status: newChapterStatus,
        priority: newChapterPriority,
        notes: newChapterNotes.trim(),
      }),
    });
    const data = await res.json();
    if (res.ok && data.chapter) {
      onChaptersChange([data.chapter, ...chapters]);
      setNewChapterTitle("");
      setNewChapterNotes("");
    }
  }

  async function handleUpdateChapter(
    id: string,
    patch: Partial<Pick<Chapter, "status" | "priority" | "notes" | "title">>
  ) {
    const res = await fetch(`/api/syllabus/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (res.ok && data.chapter) {
      onChaptersChange(
        chapters.map((c) => (c.id === id ? data.chapter : c))
      );
    }
  }

  async function handleDeleteChapter(id: string) {
    const res = await fetch(`/api/syllabus/${id}?kind=chapter`, {
      method: "DELETE",
    });
    if (res.ok) {
      onChaptersChange(chapters.filter((c) => c.id !== id));
    }
  }

  async function handleDeleteSubject(id: string) {
    const res = await fetch(`/api/syllabus/${id}?kind=subject`, {
      method: "DELETE",
    });
    if (res.ok) {
      const nextSubjects = subjects.filter((s) => s.id !== id);
      onSubjectsChange(nextSubjects);
      onChaptersChange(chapters.filter((c) => c.subject_id !== id));
      if (selectedSubjectId === id) {
        setSelectedSubjectId(nextSubjects[0]?.id || "");
      }
    }
  }

  const visibleChapters = chapters.filter((c) =>
    filter === "all" ? true : c.status === filter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Syllabus &amp; Backlog Tracker
          </h2>
          <p className="text-sm text-slate-500">
            Track covered chapters, in-progress topics, and pending backlogs.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", `All (${total})`],
              ["backlog", `Backlog (${backlogCount})`],
              ["in_progress", `In Progress (${inProgressCount})`],
              ["covered", `Covered (${coveredCount})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                filter === key
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Progress summary */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <div className="flex items-center justify-between text-sm mb-2">
          <span className="font-semibold text-slate-800">
            Overall Syllabus Completion
          </span>
          <span className="font-bold text-indigo-600">{pct}% Covered</span>
        </div>
        <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Add subject + add chapter */}
      <div className="grid lg:grid-cols-3 gap-4">
        <form
          onSubmit={handleAddSubject}
          className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
        >
          <h3 className="text-sm font-bold text-slate-800">Add Subject</h3>
          <input
            type="text"
            value={newSubject}
            onChange={(e) => setNewSubject(e.target.value)}
            placeholder="e.g., Organic Chemistry"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Subject
          </button>
        </form>

        <form
          onSubmit={handleAddChapter}
          className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
        >
          <h3 className="text-sm font-bold text-slate-800">Add Chapter</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            <select
              value={selectedSubjectId || subjects[0]?.id || ""}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {subjects.length === 0 && (
                <option value="">Create a subject first</option>
              )}
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newChapterTitle}
              onChange={(e) => setNewChapterTitle(e.target.value)}
              placeholder="Chapter title (e.g., Ch 4: Thermodynamics)"
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <select
              value={newChapterStatus}
              onChange={(e) =>
                setNewChapterStatus(
                  e.target.value as "backlog" | "in_progress" | "covered"
                )
              }
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="backlog">Backlog Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="covered">Covered</option>
            </select>
            <select
              value={newChapterPriority}
              onChange={(e) =>
                setNewChapterPriority(
                  e.target.value as "low" | "medium" | "high"
                )
              }
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>
            <input
              type="text"
              value={newChapterNotes}
              onChange={(e) => setNewChapterNotes(e.target.value)}
              placeholder="Quick note (optional)"
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={subjects.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Chapter
            </button>
          </div>
        </form>
      </div>

      {/* Grouped by Subject */}
      <div className="space-y-4">
        {subjects.map((subj) => {
          const subjChapters = visibleChapters.filter(
            (c) => c.subject_id === subj.id
          );
          if (filter !== "all" && subjChapters.length === 0) return null;

          return (
            <div
              key={subj.id}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm"
            >
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">{subj.name}</span>
                  <span className="text-xs text-slate-500">
                    ({subjChapters.length} chapters shown)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteSubject(subj.id)}
                  className="text-xs text-slate-400 hover:text-rose-600 flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove Subject
                </button>
              </div>

              {subjChapters.length === 0 ? (
                <div className="p-4 text-sm text-slate-500">
                  No chapters in this subject yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {subjChapters.map((ch) => {
                    const meta = STATUS_META[ch.status];
                    const Icon = meta.icon;
                    return (
                      <div
                        key={ch.id}
                        className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50/60"
                      >
                        <div className="space-y-1 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-slate-900 text-sm">
                              {ch.title}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${meta.badge}`}
                            >
                              <Icon className="w-3 h-3" />
                              {meta.label}
                            </span>
                            <span className="text-[11px] uppercase font-semibold text-slate-400">
                              {ch.priority} priority
                            </span>
                          </div>
                          {ch.notes && (
                            <p className="text-xs text-slate-600">{ch.notes}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={ch.status}
                            onChange={(e) =>
                              handleUpdateChapter(ch.id, {
                                status: e.target.value as Chapter["status"],
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white font-medium"
                          >
                            <option value="backlog">Backlog Pending</option>
                            <option value="in_progress">In Progress</option>
                            <option value="covered">Covered</option>
                          </select>

                          <button
                            type="button"
                            onClick={() =>
                              onPracticeWithAi(subj.name, ch.title, ch.notes)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            AI Quiz / Problems
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteChapter(ch.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete chapter"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
