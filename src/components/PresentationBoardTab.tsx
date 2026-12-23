"use client";

import React, { useRef, useState } from "react";
import {
  Eraser,
  MousePointer2,
  PenTool,
  Play,
  Plus,
  Save,
  Square,
  Trash2,
  Type,
  Undo2,
  X,
} from "lucide-react";

export interface BoardElement {
  id: string;
  type: "rect" | "text";
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  stroke: string;
  text: string;
}

export interface BoardPath {
  id: string;
  color: string;
  points: Array<{ x: number; y: number }>;
}

export interface BoardSlide {
  id: string;
  title: string;
  elements: BoardElement[];
  paths: BoardPath[];
}

export interface BoardRecord {
  id: string;
  title: string;
  data: { slides: BoardSlide[] };
  updated_at: number;
}

const PEN_COLORS = ["#1e293b", "#4f46e5", "#059669", "#e11d48", "#d97706"];

export function PresentationBoardTab({
  boards,
  onBoardsChange,
}: {
  boards: BoardRecord[];
  onBoardsChange: (boards: BoardRecord[]) => void;
}) {
  const [activeBoardId, setActiveBoardId] = useState<string>(
    boards[0]?.id || ""
  );
  const [slideIdx, setSlideIdx] = useState(0);
  const [tool, setTool] = useState<"select" | "pen" | "rect" | "text">(
    "select"
  );
  const [penColor, setPenColor] = useState("#4f46e5");
  const [saving, setSaving] = useState(false);
  const [presentMode, setPresentMode] = useState(false);
  const [selectedElId, setSelectedElId] = useState<string | null>(null);
  const [newDeckTitle, setNewDeckTitle] = useState("");

  const svgRef = useRef<SVGSVGElement | null>(null);
  const drawingPathId = useRef<string | null>(null);
  const draggingEl = useRef<{
    id: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const activeBoard =
    boards.find((b) => b.id === activeBoardId) || boards[0] || null;
  const slides = activeBoard?.data?.slides || [];
  const currentSlide = slides[slideIdx] || slides[0] || null;

  function updateCurrentSlide(updater: (slide: BoardSlide) => BoardSlide) {
    if (!activeBoard || !currentSlide) return;
    const nextSlides = slides.map((s, i) =>
      i === slideIdx ? updater(s) : s
    );
    const nextBoard: BoardRecord = {
      ...activeBoard,
      data: { slides: nextSlides },
      updated_at: Date.now(),
    };
    onBoardsChange(
      boards.map((b) => (b.id === activeBoard.id ? nextBoard : b))
    );
  }

  function getSvgCoords(e: React.PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const scaleX = 800 / rect.width;
    const scaleY = 450 / rect.height;
    return {
      x: Math.round((e.clientX - rect.left) * scaleX),
      y: Math.round((e.clientY - rect.top) * scaleY),
    };
  }

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (!currentSlide) return;
    const pt = getSvgCoords(e);

    if (tool === "pen") {
      const id = `path-${Date.now()}`;
      drawingPathId.current = id;
      updateCurrentSlide((s) => ({
        ...s,
        paths: [...s.paths, { id, color: penColor, points: [pt] }],
      }));
      return;
    }

    if (tool === "rect") {
      const id = `el-${Date.now()}`;
      const el: BoardElement = {
        id,
        type: "rect",
        x: pt.x,
        y: pt.y,
        w: 180,
        h: 90,
        color: "#eef2ff",
        stroke: penColor,
        text: "",
      };
      updateCurrentSlide((s) => ({ ...s, elements: [...s.elements, el] }));
      setSelectedElId(id);
      setTool("select");
      return;
    }

    if (tool === "text") {
      const id = `el-${Date.now()}`;
      const el: BoardElement = {
        id,
        type: "text",
        x: pt.x,
        y: pt.y,
        w: 240,
        h: 48,
        color: penColor,
        stroke: penColor,
        text: "Double-click or edit below",
      };
      updateCurrentSlide((s) => ({ ...s, elements: [...s.elements, el] }));
      setSelectedElId(id);
      setTool("select");
    }
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    const pt = getSvgCoords(e);
    if (drawingPathId.current) {
      const pid = drawingPathId.current;
      updateCurrentSlide((s) => ({
        ...s,
        paths: s.paths.map((p) =>
          p.id === pid ? { ...p, points: [...p.points, pt] } : p
        ),
      }));
      return;
    }

    if (draggingEl.current) {
      const { id, offsetX, offsetY } = draggingEl.current;
      updateCurrentSlide((s) => ({
        ...s,
        elements: s.elements.map((el) =>
          el.id === id
            ? { ...el, x: pt.x - offsetX, y: pt.y - offsetY }
            : el
        ),
      }));
    }
  }

  function handlePointerUp() {
    drawingPathId.current = null;
    draggingEl.current = null;
  }

  async function handleSaveBoard() {
    if (!activeBoard) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/boards/${activeBoard.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: activeBoard.title,
          data: activeBoard.data,
        }),
      });
      const data = await res.json();
      if (res.ok && data.board) {
        onBoardsChange(
          boards.map((b) => (b.id === activeBoard.id ? data.board : b))
        );
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateDeck(e: React.FormEvent) {
    e.preventDefault();
    const title = newDeckTitle.trim() || "New Presentation";
    const res = await fetch("/api/boards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    const data = await res.json();
    if (res.ok && data.board) {
      onBoardsChange([data.board, ...boards]);
      setActiveBoardId(data.board.id);
      setSlideIdx(0);
      setNewDeckTitle("");
    }
  }

  function handleAddSlide() {
    if (!activeBoard) return;
    const newSlide: BoardSlide = {
      id: `slide-${Date.now()}`,
      title: `Slide ${slides.length + 1}`,
      elements: [],
      paths: [],
    };
    const nextBoard: BoardRecord = {
      ...activeBoard,
      data: { slides: [...slides, newSlide] },
      updated_at: Date.now(),
    };
    onBoardsChange(
      boards.map((b) => (b.id === activeBoard.id ? nextBoard : b))
    );
    setSlideIdx(slides.length);
  }

  function handleUndo() {
    if (!currentSlide) return;
    if (currentSlide.paths.length > 0) {
      updateCurrentSlide((s) => ({
        ...s,
        paths: s.paths.slice(0, -1),
      }));
    } else if (currentSlide.elements.length > 0) {
      updateCurrentSlide((s) => ({
        ...s,
        elements: s.elements.slice(0, -1),
      }));
    }
  }

  function handleClearSlide() {
    updateCurrentSlide((s) => ({ ...s, elements: [], paths: [] }));
  }

  const selectedElement =
    currentSlide?.elements.find((el) => el.id === selectedElId) || null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Presentation Prep Board
          </h2>
          <p className="text-sm text-slate-500">
            Sketch slides, organize talking points, and rehearse in Present
            Mode.
          </p>
        </div>

        <form onSubmit={handleCreateDeck} className="flex items-center gap-2">
          <input
            type="text"
            value={newDeckTitle}
            onChange={(e) => setNewDeckTitle(e.target.value)}
            placeholder="New deck title..."
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Deck
          </button>
        </form>
      </div>

      {/* Deck & Slide bar */}
      {activeBoard && (
        <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeBoard.id}
              onChange={(e) => {
                setActiveBoardId(e.target.value);
                setSlideIdx(0);
                setSelectedElId(null);
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-sm font-semibold bg-slate-50"
            >
              {boards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSlideIdx(idx);
                    setSelectedElId(null);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    idx === slideIdx
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  Slide {idx + 1}
                </button>
              ))}
              <button
                type="button"
                onClick={handleAddSlide}
                className="px-2 py-1 rounded-lg border border-dashed border-slate-300 text-xs text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                + Slide
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveBoard}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? "Saving..." : "Save Deck"}
            </button>
            <button
              type="button"
              onClick={() => setPresentMode(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              Present
            </button>
          </div>
        </div>
      )}

      {/* Toolbar + Canvas */}
      {currentSlide && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["select", "Select / Move", MousePointer2],
                  ["pen", "Freehand Pen", PenTool],
                  ["rect", "Add Box", Square],
                  ["text", "Add Text", Type],
                ] as const
              ).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTool(key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                    tool === key
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {PEN_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setPenColor(c)}
                  className={`w-5 h-5 rounded-full cursor-pointer ${
                    penColor === c ? "ring-2 ring-offset-2 ring-slate-900" : ""
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <button
                type="button"
                onClick={handleUndo}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                title="Undo"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleClearSlide}
                className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                title="Clear slide"
              >
                <Eraser className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Selected text editor */}
          {selectedElement && (
            <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-xs font-semibold text-slate-600">
                Selected Label:
              </span>
              <input
                type="text"
                value={selectedElement.text}
                onChange={(e) =>
                  updateCurrentSlide((s) => ({
                    ...s,
                    elements: s.elements.map((el) =>
                      el.id === selectedElement.id
                        ? { ...el, text: e.target.value }
                        : el
                    ),
                  }))
                }
                placeholder="Type text for this box..."
                className="flex-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  updateCurrentSlide((s) => ({
                    ...s,
                    elements: s.elements.filter(
                      (el) => el.id !== selectedElement.id
                    ),
                  }));
                  setSelectedElId(null);
                }}
                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* 16:9 Slide Canvas */}
          <div className="w-full aspect-video bg-slate-50 rounded-xl border border-slate-200 overflow-hidden touch-none">
            <svg
              ref={svgRef}
              viewBox="0 0 800 450"
              className="w-full h-full select-none"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
            >
              <rect width="800" height="450" fill="#ffffff" />
              {currentSlide.elements.map((el) => (
                <g
                  key={el.id}
                  onPointerDown={(e) => {
                    if (tool !== "select") return;
                    e.stopPropagation();
                    setSelectedElId(el.id);
                    const svg = svgRef.current;
                    if (!svg) return;
                    const rect = svg.getBoundingClientRect();
                    const px = ((e.clientX - rect.left) * 800) / rect.width;
                    const py = ((e.clientY - rect.top) * 450) / rect.height;
                    draggingEl.current = {
                      id: el.id,
                      offsetX: px - el.x,
                      offsetY: py - el.y,
                    };
                  }}
                  style={{ cursor: tool === "select" ? "move" : "default" }}
                >
                  {el.type === "rect" && (
                    <rect
                      x={el.x}
                      y={el.y}
                      width={el.w}
                      height={el.h}
                      rx={10}
                      fill={el.color}
                      stroke={selectedElId === el.id ? "#0f172a" : el.stroke}
                      strokeWidth={selectedElId === el.id ? 2.5 : 1.5}
                    />
                  )}
                  {el.text && (
                    <text
                      x={el.type === "rect" ? el.x + 14 : el.x}
                      y={el.type === "rect" ? el.y + 30 : el.y + 22}
                      fill={el.type === "rect" ? "#0f172a" : el.color}
                      fontSize={el.type === "text" ? 20 : 15}
                      fontWeight={el.type === "text" ? 700 : 500}
                    >
                      {el.text}
                    </text>
                  )}
                </g>
              ))}
              {currentSlide.paths.map((p) => (
                <polyline
                  key={p.id}
                  fill="none"
                  stroke={p.color}
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={p.points.map((pt) => `${pt.x},${pt.y}`).join(" ")}
                />
              ))}
            </svg>
          </div>
        </div>
      )}

      {/* Present Mode Modal */}
      {presentMode && currentSlide && (
        <div className="fixed inset-0 z-50 bg-slate-950/95 flex flex-col items-center justify-center p-4">
          <div className="w-full max-w-5xl flex items-center justify-between text-white mb-3">
            <span className="text-sm font-semibold">
              {activeBoard?.title} — Slide {slideIdx + 1} of {slides.length}
            </span>
            <button
              type="button"
              onClick={() => setPresentMode(false)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
            >
              <X className="w-4 h-4" />
              Exit Present Mode
            </button>
          </div>
          <div className="w-full max-w-5xl aspect-video bg-white rounded-2xl overflow-hidden shadow-2xl">
            <svg viewBox="0 0 800 450" className="w-full h-full">
              <rect width="800" height="450" fill="#ffffff" />
              {currentSlide.elements.map((el) => (
                <g key={el.id}>
                  {el.type === "rect" && (
                    <rect
                      x={el.x}
                      y={el.y}
                      width={el.w}
                      height={el.h}
                      rx={10}
                      fill={el.color}
                      stroke={el.stroke}
                      strokeWidth={1.5}
                    />
                  )}
                  {el.text && (
                    <text
                      x={el.type === "rect" ? el.x + 14 : el.x}
                      y={el.type === "rect" ? el.y + 30 : el.y + 22}
                      fill={el.type === "rect" ? "#0f172a" : el.color}
                      fontSize={el.type === "text" ? 20 : 15}
                      fontWeight={el.type === "text" ? 700 : 500}
                    >
                      {el.text}
                    </text>
                  )}
                </g>
              ))}
              {currentSlide.paths.map((p) => (
                <polyline
                  key={p.id}
                  fill="none"
                  stroke={p.color}
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={p.points.map((pt) => `${pt.x},${pt.y}`).join(" ")}
                />
              ))}
            </svg>
          </div>
          <div className="flex items-center gap-3 mt-4">
            <button
              type="button"
              disabled={slideIdx === 0}
              onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white text-sm font-semibold cursor-pointer"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={slideIdx >= slides.length - 1}
              onClick={() =>
                setSlideIdx((i) => Math.min(slides.length - 1, i + 1))
              }
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-sm font-semibold cursor-pointer"
            >
              Next Slide
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
