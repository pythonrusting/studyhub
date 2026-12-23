"use client";

import React, { useEffect, useState } from "react";
import {
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { ChapterProblem, QuizQuestion } from "@/lib/ai";
import type { Chapter, Subject } from "./SyllabusTab";

export function AiStudioTab({
  subjects,
  chapters,
  prefill,
}: {
  subjects: Subject[];
  chapters: Chapter[];
  prefill?: { subject: string; chapter: string; notes: string } | null;
}) {
  const [subject, setSubject] = useState(
    prefill?.subject || subjects[0]?.name || "Mathematics"
  );
  const [chapter, setChapter] = useState(
    prefill?.chapter || chapters[0]?.title || "Differential Calculus"
  );
  const [focusNotes, setFocusNotes] = useState(prefill?.notes || "");
  const [mode, setMode] = useState<"quiz" | "problems">("quiz");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">(
    "medium"
  );
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState<"gemini" | "offline-fallback" | null>(
    null
  );
  const [quizItems, setQuizItems] = useState<QuizQuestion[]>([]);
  const [problemItems, setProblemItems] = useState<ChapterProblem[]>([]);
  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<string, number>
  >({});
  const [submittedQuiz, setSubmittedQuiz] = useState(false);
  const [openHints, setOpenHints] = useState<Record<string, boolean>>({});
  const [openSolutions, setOpenSolutions] = useState<Record<string, boolean>>(
    {}
  );

  useEffect(() => {
    if (prefill) {
      setSubject(prefill.subject);
      setChapter(prefill.chapter);
      setFocusNotes(prefill.notes || "");
    }
  }, [prefill]);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!subject.trim() || !chapter.trim()) return;
    setLoading(true);
    setSubmittedQuiz(false);
    setSelectedAnswers({});
    setOpenHints({});
    setOpenSolutions({});
    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: subject.trim(),
          chapter: chapter.trim(),
          mode,
          difficulty,
          focusNotes: focusNotes.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSource(data.source);
        if (data.mode === "quiz") {
          setQuizItems(data.items);
          setProblemItems([]);
        } else {
          setProblemItems(data.items);
          setQuizItems([]);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  const score = quizItems.reduce(
    (acc, q) => (selectedAnswers[q.id] === q.correctIndex ? acc + 1 : acc),
    0
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          AI Study Studio (Quizzes &amp; Chapter Problems)
        </h2>
        <p className="text-sm text-slate-500">
          Generate chapter-specific quizzes or step-by-step practice problems
          powered by Gemini Free Tier (with instant offline fallback).
        </p>
      </div>

      {/* Generator Form */}
      <form
        onSubmit={handleGenerate}
        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
      >
        {chapters.length > 0 && (
          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5">
              Quick-Pick from Your Syllabus
            </label>
            <select
              onChange={(e) => {
                const ch = chapters.find((c) => c.id === e.target.value);
                if (ch) {
                  const subj = subjects.find((s) => s.id === ch.subject_id);
                  setSubject(subj?.name || "General");
                  setChapter(ch.title);
                  setFocusNotes(ch.notes || "");
                }
              }}
              defaultValue=""
              className="w-full sm:w-96 px-3 py-2 rounded-xl border border-slate-200 text-sm bg-slate-50"
            >
              <option value="" disabled>
                Choose a chapter from your syllabus...
              </option>
              {chapters.map((c) => {
                const subj = subjects.find((s) => s.id === c.subject_id);
                return (
                  <option key={c.id} value={c.id}>
                    {subj?.name || "Subject"} — {c.title} ({c.status})
                  </option>
                );
              })}
            </select>
          </div>
        )}

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Subject
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Chapter / Topic
            </label>
            <input
              type="text"
              required
              value={chapter}
              onChange={(e) => setChapter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Mode
            </label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as "quiz" | "problems")}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="quiz">Interactive Quiz (5 MCQs)</option>
              <option value="problems">Chapter Problems (4 Problems)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Difficulty
            </label>
            <select
              value={difficulty}
              onChange={(e) =>
                setDifficulty(e.target.value as "easy" | "medium" | "hard")
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="easy">Easy (Foundations)</option>
              <option value="medium">Medium (Exam Level)</option>
              <option value="hard">Hard (Challenge)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Focus Notes (optional)
            </label>
            <input
              type="text"
              value={focusNotes}
              onChange={(e) => setFocusNotes(e.target.value)}
              placeholder="e.g., Focus on chain rule & word problems"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {loading ? "Generating..." : "Generate with AI"}
          </button>
        </div>
      </form>

      {source && (
        <div className="text-xs text-slate-500 flex items-center gap-2">
          <Brain className="w-4 h-4 text-indigo-500" />
          <span>
            Generated via{" "}
            <strong>
              {source === "gemini"
                ? "Google Gemini API"
                : "Built-in StudyHub Offline Engine (add GEMINI_API_KEY in .env for live LLM generation)"}
            </strong>
          </span>
        </div>
      )}

      {/* Quiz Runner */}
      {quizItems.length > 0 && (
        <div className="space-y-4">
          {submittedQuiz && (
            <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-between">
              <span className="font-bold text-indigo-900">
                Your Score: {score} / {quizItems.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSubmittedQuiz(false);
                  setSelectedAnswers({});
                }}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-indigo-600 text-white cursor-pointer"
              >
                Retry Quiz
              </button>
            </div>
          )}

          {quizItems.map((q, idx) => {
            const chosen = selectedAnswers[q.id];
            return (
              <div
                key={q.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
              >
                <p className="font-semibold text-slate-900 text-sm">
                  {idx + 1}. {q.question}
                </p>
                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const isSelected = chosen === optIdx;
                    const isCorrect = q.correctIndex === optIdx;
                    let cls =
                      "border-slate-200 bg-white hover:bg-slate-50 text-slate-700";
                    if (submittedQuiz) {
                      if (isCorrect) {
                        cls =
                          "border-emerald-400 bg-emerald-50 text-emerald-900 font-medium";
                      } else if (isSelected && !isCorrect) {
                        cls = "border-rose-400 bg-rose-50 text-rose-900";
                      }
                    } else if (isSelected) {
                      cls =
                        "border-indigo-500 bg-indigo-50 text-indigo-900 font-medium";
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={submittedQuiz}
                        onClick={() =>
                          setSelectedAnswers({
                            ...selectedAnswers,
                            [q.id]: optIdx,
                          })
                        }
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-sm transition flex items-center justify-between cursor-pointer ${cls}`}
                      >
                        <span>{opt}</span>
                        {submittedQuiz && isCorrect && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                        {submittedQuiz && isSelected && !isCorrect && (
                          <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
                {submittedQuiz && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                    <strong>Explanation:</strong> {q.explanation}
                  </div>
                )}
              </div>
            );
          })}

          {!submittedQuiz && (
            <button
              type="button"
              onClick={() => setSubmittedQuiz(true)}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm cursor-pointer"
            >
              Submit &amp; Check Answers
            </button>
          )}
        </div>
      )}

      {/* Chapter Problems */}
      {problemItems.length > 0 && (
        <div className="space-y-4">
          {problemItems.map((prob, idx) => (
            <div
              key={prob.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900 text-sm">
                  Problem {idx + 1}: {prob.title}
                </h3>
                <span className="text-[11px] uppercase font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                  {prob.difficulty}
                </span>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                {prob.prompt}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setOpenHints({
                      ...openHints,
                      [prob.id]: !openHints[prob.id],
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  {openHints[prob.id] ? "Hide Hint" : "Show Hint"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setOpenSolutions({
                      ...openSolutions,
                      [prob.id]: !openSolutions[prob.id],
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold cursor-pointer"
                >
                  {openSolutions[prob.id] ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                  {openSolutions[prob.id] ? "Hide Solution" : "View Solution"}
                </button>
              </div>
              {openHints[prob.id] && (
                <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900">
                  <strong>Hint:</strong> {prob.hint}
                </div>
              )}
              {openSolutions[prob.id] && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 whitespace-pre-line">
                  <strong>Step-by-Step Solution:</strong>
                  {"\n"}
                  {prob.solution}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
