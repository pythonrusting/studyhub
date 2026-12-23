"use client";

import React, { useEffect, useState } from "react";
import {
  BookOpen,
  CheckSquare,
  LogOut,
  Presentation,
  Sparkles,
  StickyNote as StickyNoteIcon,
} from "lucide-react";
import { AuthView, type UserInfo } from "./AuthView";
import { StickyNotesTab, type StickyNote } from "./StickyNotesTab";
import { SyllabusTab, type Chapter, type Subject } from "./SyllabusTab";
import { AiStudioTab } from "./AiStudioTab";
import {
  PresentationBoardTab,
  type BoardRecord,
} from "./PresentationBoardTab";
import { BooksLibraryTab, type BookItem } from "./BooksLibraryTab";

type TabKey = "notes" | "syllabus" | "ai" | "board" | "books";

export function StudyHubApp({ initialUser }: { initialUser: UserInfo | null }) {
  const [user, setUser] = useState<UserInfo | null>(initialUser);
  const [activeTab, setActiveTab] = useState<TabKey>("notes");
  const [loadingData, setLoadingData] = useState(false);

  const [notes, setNotes] = useState<StickyNote[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [boards, setBoards] = useState<BoardRecord[]>([]);
  const [books, setBooks] = useState<BookItem[]>([]);
  const [aiPrefill, setAiPrefill] = useState<{
    subject: string;
    chapter: string;
    notes: string;
  } | null>(null);

  async function loadWorkspace() {
    setLoadingData(true);
    try {
      const [notesRes, syllabusRes, boardsRes, booksRes] = await Promise.all([
        fetch("/api/notes"),
        fetch("/api/syllabus"),
        fetch("/api/boards"),
        fetch("/api/books"),
      ]);
      if (notesRes.ok) {
        const d = await notesRes.json();
        setNotes(d.notes || []);
      }
      if (syllabusRes.ok) {
        const d = await syllabusRes.json();
        setSubjects(d.subjects || []);
        setChapters(d.chapters || []);
      }
      if (boardsRes.ok) {
        const d = await boardsRes.json();
        setBoards(d.boards || []);
      }
      if (booksRes.ok) {
        const d = await booksRes.json();
        setBooks(d.books || []);
      }
    } finally {
      setLoadingData(false);
    }
  }

  useEffect(() => {
    if (user) {
      loadWorkspace();
    }
  }, [user]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setNotes([]);
    setSubjects([]);
    setChapters([]);
    setBoards([]);
    setBooks([]);
  }

  if (!user) {
    return <AuthView onAuthenticated={(u) => setUser(u)} />;
  }

  const coveredCount = chapters.filter((c) => c.status === "covered").length;
  const backlogCount = chapters.filter((c) => c.status === "backlog").length;

  const navItems: Array<{
    key: TabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: "notes", label: "Sticky Notes", icon: StickyNoteIcon },
    { key: "syllabus", label: "Syllabus & Backlog", icon: CheckSquare },
    { key: "ai", label: "AI Quiz & Problems", icon: Sparkles },
    { key: "board", label: "Presentation Board", icon: Presentation },
    { key: "books", label: "Books & PDFs", icon: BookOpen },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-lg shadow-sm">
              S
            </div>
            <div>
              <span className="font-bold text-slate-900 text-base tracking-tight">
                StudyHub
              </span>
              <span className="hidden sm:inline-block ml-2 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold border border-emerald-200">
                Free Forever
              </span>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="hidden md:flex items-center gap-4 text-xs font-medium text-slate-600">
            <span>
              Notes: <strong className="text-slate-900">{notes.length}</strong>
            </span>
            <span>
              Covered:{" "}
              <strong className="text-emerald-600">{coveredCount}</strong>
            </span>
            <span>
              Backlog:{" "}
              <strong className="text-rose-600">{backlogCount}</strong>
            </span>
            <span>
              PDFs: <strong className="text-slate-900">{books.length}</strong>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-semibold text-slate-900">
                {user.name}
              </div>
              <div className="text-[11px] text-slate-500 capitalize">
                {user.role} • {user.email}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto pb-2 pt-1">
          {navItems.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                activeTab === key
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {loadingData ? (
          <div className="py-16 text-center text-sm text-slate-500">
            Loading your workspace...
          </div>
        ) : (
          <>
            {activeTab === "notes" && (
              <StickyNotesTab notes={notes} onNotesChange={setNotes} />
            )}
            {activeTab === "syllabus" && (
              <SyllabusTab
                subjects={subjects}
                chapters={chapters}
                onSubjectsChange={setSubjects}
                onChaptersChange={setChapters}
                onPracticeWithAi={(subject, chapter, chNotes) => {
                  setAiPrefill({ subject, chapter, notes: chNotes });
                  setActiveTab("ai");
                }}
              />
            )}
            {activeTab === "ai" && (
              <AiStudioTab
                subjects={subjects}
                chapters={chapters}
                prefill={aiPrefill}
              />
            )}
            {activeTab === "board" && (
              <PresentationBoardTab
                boards={boards}
                onBoardsChange={setBoards}
              />
            )}
            {activeTab === "books" && (
              <BooksLibraryTab books={books} onBooksChange={setBooks} />
            )}
          </>
        )}
      </main>
    </div>
  );
}
