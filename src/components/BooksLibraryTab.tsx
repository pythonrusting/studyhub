"use client";

import React, { useState } from "react";
import { BookOpen, ExternalLink, FileText, Trash2, Upload } from "lucide-react";

export interface BookItem {
  id: string;
  title: string;
  subject: string;
  filename: string;
  file_size: number;
  mime_type: string;
  created_at: number;
}

export function BooksLibraryTab({
  books,
  onBooksChange,
}: {
  books: BookItem[];
  onBooksChange: (books: BookItem[]) => void;
}) {
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeBook, setActiveBook] = useState<BookItem | null>(
    books[0] || null
  );

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setErrorMsg("Please select a PDF file.");
      return;
    }
    setErrorMsg(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", title.trim());
      fd.append("subject", subject.trim() || "General");

      const res = await fetch("/api/books", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Upload failed.");
        return;
      }
      onBooksChange([data.book, ...books]);
      setActiveBook(data.book);
      setTitle("");
      setSubject("");
      setFile(null);
    } catch {
      setErrorMsg("Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/books/${id}`, { method: "DELETE" });
    if (res.ok) {
      const next = books.filter((b) => b.id !== id);
      onBooksChange(next);
      if (activeBook?.id === id) {
        setActiveBook(next[0] || null);
      }
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          Books &amp; PDF Library
        </h2>
        <p className="text-sm text-slate-500">
          Upload textbooks, lecture notes, and study PDFs (up to 25 MB) and read
          them securely inside your workspace.
        </p>
      </div>

      {/* Upload Form */}
      <form
        onSubmit={handleUpload}
        className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
      >
        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {errorMsg}
          </div>
        )}
        <div className="grid sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Book / PDF Title (optional)"
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject (e.g., Physics)"
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 text-sm file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-semibold"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={uploading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            {uploading ? "Uploading PDF..." : "Add PDF to Library"}
          </button>
        </div>
      </form>

      {/* Split view: List + In-app PDF Reader */}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm space-y-2 max-h-[600px] overflow-y-auto">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-2 py-1">
            Your Books ({books.length})
          </h3>
          {books.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              No PDFs uploaded yet.
            </div>
          ) : (
            books.map((b) => (
              <div
                key={b.id}
                onClick={() => setActiveBook(b)}
                className={`p-3 rounded-xl border transition cursor-pointer flex items-start justify-between gap-2 ${
                  activeBook?.id === b.id
                    ? "border-indigo-500 bg-indigo-50/70"
                    : "border-slate-100 hover:bg-slate-50"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-semibold text-sm text-slate-900 truncate">
                    <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span className="truncate">{b.title}</span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {b.subject} • {(b.file_size / (1024 * 1024)).toFixed(2)} MB
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(b.id);
                  }}
                  className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                  title="Delete PDF"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col min-h-[520px]">
          {activeBook ? (
            <>
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                <div className="flex items-center gap-2 min-w-0">
                  <BookOpen className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span className="font-bold text-sm text-slate-900 truncate">
                    {activeBook.title}
                  </span>
                </div>
                <a
                  href={`/api/books/${activeBook.id}/file`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline shrink-0"
                >
                  Open Full Tab
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <iframe
                key={activeBook.id}
                src={`/api/books/${activeBook.id}/file`}
                title={activeBook.title}
                className="w-full flex-1 min-h-[460px] rounded-xl border border-slate-200 bg-slate-100"
              />
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 text-sm">
              <BookOpen className="w-10 h-10 mb-2 opacity-40" />
              Select or upload a PDF to read it here.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
