"use client";

import React, { useEffect, useRef, useState } from "react";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";

type PageNote = {
  id: string;
  text: string;
  xPercent: number; // 0 - 100
  yPercent: number; // 0 - 100
};

type PageItem = {
  id: string;
  sourceIndex: number;
  pdfBytes: Uint8Array;
  fileName: string;
  displayPageNum: number;
  rotation: number; // 0, 90, 180, 270
  deleted: boolean;
  thumbnailUrl: string;
  notes: PageNote[];
};

export default function PdfToolsPage() {
  const [pages, setPages] = useState<PageItem[]>([]);
  const [past, setPast] = useState<PageItem[][]>([]);
  const [future, setFuture] = useState<PageItem[][]>([]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(100);
  const [loading, setLoading] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>(
    "Open a PDF to view, edit pages, add watermarks, page numbers, or notes."
  );

  // Phase 2 Controls State
  const [watermarkText, setWatermarkText] = useState<string>("");
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(0.18);
  const [addPageNumbers, setAddPageNumbers] = useState<boolean>(true);
  const [noteInput, setNoteInput] = useState<string>("");
  const [notePosX, setNotePosX] = useState<number>(10);
  const [notePosY, setNotePosY] = useState<number>(10);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mergeInputRef = useRef<HTMLInputElement | null>(null);
  const pdfjsLibRef = useRef<any>(null);

  // Commit changes to pages with Undo history support
  function commitPages(
    updater: (prev: PageItem[]) => PageItem[],
    recordHistory = true
  ) {
    setPages((prev) => {
      const next = updater(prev);
      if (next === prev) return prev;
      if (recordHistory) {
        setPast((p) => [...p.slice(-29), prev]);
        setFuture([]);
      }
      return next;
    });
  }

  function handleUndo() {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [pages, ...f]);
    setPages(previous);
    setStatusMsg("Undid last page change.");
  }

  function handleRedo() {
    if (future.length === 0) return;
    const nextState = future[0];
    setFuture((f) => f.slice(1));
    setPast((p) => [...p, pages]);
    setPages(nextState);
    setStatusMsg("Redid page change.");
  }

  // Keyboard shortcuts: Ctrl+Z / Cmd+Z for Undo, Ctrl+Y / Cmd+Shift+Z for Redo
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  async function getPdfJs() {
    if (pdfjsLibRef.current) return pdfjsLibRef.current;
    const pdfjs = await import("pdfjs-dist");
    try {
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/build/pdf.worker.min.mjs",
        import.meta.url
      ).toString();
    } catch {
      // Fallback if bundler handles worker differently
    }
    pdfjsLibRef.current = pdfjs;
    return pdfjs;
  }

  async function renderPageToDataUrl(
    pdfjsDoc: any,
    pageNum: number,
    scale: number
  ): Promise<string> {
    const page = await pdfjsDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    return canvas.toDataURL("image/png");
  }

  async function loadPdfFile(file: File, appendMode: boolean) {
    setLoading(true);
    setStatusMsg(
      appendMode
        ? `Merging pages from "${file.name}"...`
        : `Loading "${file.name}"...`
    );

    try {
      const arrayBuffer = await file.arrayBuffer();
      const rawBytes = new Uint8Array(arrayBuffer);
      const bytesForPdfJs = new Uint8Array(rawBytes);
      const bytesForStore = new Uint8Array(rawBytes);

      const pdfjs = await getPdfJs();
      const pdfDoc = await pdfjs.getDocument({ data: bytesForPdfJs }).promise;

      const createdItems: PageItem[] = [];
      for (let i = 1; i <= pdfDoc.numPages; i++) {
        const thumb = await renderPageToDataUrl(pdfDoc, i, 0.28);
        createdItems.push({
          id: `${file.name}-${Date.now()}-${i}-${Math.random()
            .toString(36)
            .slice(2, 7)}`,
          sourceIndex: i - 1,
          pdfBytes: bytesForStore,
          fileName: file.name,
          displayPageNum: i,
          rotation: 0,
          deleted: false,
          thumbnailUrl: thumb,
          notes: [],
        });
      }

      if (!appendMode) {
        setPast([]);
        setFuture([]);
      }

      commitPages((prev) => {
        const next = appendMode ? [...prev, ...createdItems] : createdItems;
        if (!appendMode && next.length > 0) {
          setSelectedId(next[0].id);
        } else if (next.length > 0 && !selectedId) {
          setSelectedId(next[0].id);
        }
        return next;
      }, appendMode);

      setStatusMsg(`Loaded ${pdfDoc.numPages} page(s) from "${file.name}".`);
    } catch (err) {
      console.error(err);
      setStatusMsg("Could not read this PDF. Please try another valid PDF file.");
    } finally {
      setLoading(false);
    }
  }

  const selectedPage =
    pages.find((p) => p.id === selectedId) ||
    pages.find((p) => !p.deleted) ||
    null;

  // Render page preview + live watermark & notes overlay
  useEffect(() => {
    let cancelled = false;

    async function drawPreview() {
      const canvas = previewCanvasRef.current;
      if (!canvas || !selectedPage) return;

      try {
        const pdfjs = await getPdfJs();
        const doc = await pdfjs.getDocument({
          data: new Uint8Array(selectedPage.pdfBytes),
        }).promise;
        const pdfPage = await doc.getPage(selectedPage.sourceIndex + 1);

        const baseScale = (zoom / 100) * 1.25;
        const viewport = pdfPage.getViewport({
          scale: baseScale,
          rotation: selectedPage.rotation,
        });

        const ctx = canvas.getContext("2d");
        if (!ctx || cancelled) return;

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        await pdfPage.render({ canvasContext: ctx, viewport }).promise;

        if (cancelled) return;

        // Live Watermark preview
        if (watermarkText.trim()) {
          ctx.save();
          ctx.globalAlpha = watermarkOpacity;
          ctx.fillStyle = "#64748b";
          const fontSize = Math.max(20, Math.floor(canvas.width * 0.06));
          ctx.font = `bold ${fontSize}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.translate(canvas.width / 2, canvas.height / 2);
          ctx.rotate((-35 * Math.PI) / 180);
          ctx.fillText(watermarkText.trim(), 0, 0);
          ctx.restore();
        }

        // Live Page Notes preview
        for (const note of selectedPage.notes) {
          const x = (note.xPercent / 100) * canvas.width;
          const y = (note.yPercent / 100) * canvas.height;
          ctx.save();
          ctx.font = "600 13px sans-serif";
          const textWidth = ctx.measureText(note.text).width;
          const padX = 8;
          const boxH = 24;

          ctx.fillStyle = "rgba(250, 204, 21, 0.92)";
          ctx.fillRect(x, y, textWidth + padX * 2, boxH);

          ctx.strokeStyle = "rgba(161, 98, 7, 0.9)";
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y, textWidth + padX * 2, boxH);

          ctx.fillStyle = "#111827";
          ctx.textBaseline = "middle";
          ctx.fillText(note.text, x + padX, y + boxH / 2);
          ctx.restore();
        }
      } catch (err) {
        console.error("Preview render error:", err);
      }
    }

    drawPreview();
    return () => {
      cancelled = true;
    };
  }, [selectedPage, zoom, watermarkText, watermarkOpacity]);

  function rotateSelected(delta: number) {
    if (!selectedPage) return;
    commitPages((prev) =>
      prev.map((p) =>
        p.id === selectedPage.id
          ? { ...p, rotation: (p.rotation + delta + 360) % 360 }
          : p
      )
    );
  }

  function moveSelected(direction: -1 | 1) {
    if (!selectedPage) return;
    commitPages((prev) => {
      const idx = prev.findIndex((p) => p.id === selectedPage.id);
      const targetIdx = idx + direction;
      if (idx < 0 || targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return copy;
    });
  }

  function toggleDelete(id: string) {
    commitPages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, deleted: !p.deleted } : p))
    );
  }

  function addNoteToSelected() {
    if (!selectedPage || !noteInput.trim()) return;
    const newNote: PageNote = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text: noteInput.trim(),
      xPercent: Math.min(85, Math.max(0, notePosX)),
      yPercent: Math.min(90, Math.max(0, notePosY)),
    };
    commitPages((prev) =>
      prev.map((p) =>
        p.id === selectedPage.id ? { ...p, notes: [...p.notes, newNote] } : p
      )
    );
    setNoteInput("");
    setStatusMsg("Added note to selected page.");
  }

  function removeNoteFromSelected(noteId: string) {
    if (!selectedPage) return;
    commitPages((prev) =>
      prev.map((p) =>
        p.id === selectedPage.id
          ? { ...p, notes: p.notes.filter((n) => n.id !== noteId) }
          : p
      )
    );
  }

  async function handleExportPdf() {
    const activePages = pages.filter((p) => !p.deleted);
    if (activePages.length === 0) {
      setStatusMsg("No active pages left to export.");
      return;
    }

    setExporting(true);
    setStatusMsg("Applying edits and building final PDF...");

    try {
      const outPdf = await PDFDocument.create();
      const font = await outPdf.embedFont(StandardFonts.HelveticaBold);
      const docCache = new Map<Uint8Array, PDFDocument>();

      const total = activePages.length;

      for (let i = 0; i < total; i++) {
        const item = activePages[i];
        let srcDoc = docCache.get(item.pdfBytes);
        if (!srcDoc) {
          srcDoc = await PDFDocument.load(item.pdfBytes);
          docCache.set(item.pdfBytes, srcDoc);
        }

        const [copiedPage] = await outPdf.copyPages(srcDoc, [item.sourceIndex]);
        const currentAngle = copiedPage.getRotation().angle;
        copiedPage.setRotation(degrees((currentAngle + item.rotation) % 360));

        const { width, height } = copiedPage.getSize();

        if (watermarkText.trim()) {
          const wmSize = Math.max(24, Math.min(width, height) * 0.07);
          copiedPage.drawText(watermarkText.trim(), {
            x: width * 0.2,
            y: height * 0.45,
            size: wmSize,
            font,
            color: rgb(0.45, 0.48, 0.55),
            opacity: watermarkOpacity,
            rotate: degrees(35),
          });
        }

        if (addPageNumbers) {
          const label = `Page ${i + 1} of ${total}`;
          const labelWidth = font.widthOfTextAtSize(label, 10);
          copiedPage.drawText(label, {
            x: Math.max(16, (width - labelWidth) / 2),
            y: 18,
            size: 10,
            font,
            color: rgb(0.35, 0.38, 0.45),
          });
        }

        for (const note of item.notes) {
          const noteX = (note.xPercent / 100) * width;
          const noteY = height - (note.yPercent / 100) * height - 16;
          copiedPage.drawText(`[Note: ${note.text}]`, {
            x: Math.max(12, Math.min(width - 120, noteX)),
            y: Math.max(28, Math.min(height - 20, noteY)),
            size: 11,
            font,
            color: rgb(0.55, 0.32, 0.02),
          });
        }

        outPdf.addPage(copiedPage);
      }

      const pdfBytes = await outPdf.save();
      const blob = new Blob([pdfBytes as unknown as BlobPart], {
        type: "application/pdf",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "toolboxpro-edited.pdf";
      a.click();
      URL.revokeObjectURL(url);

      setStatusMsg(`Exported ${total} page(s) to toolboxpro-edited.pdf`);
    } catch (err) {
      console.error(err);
      setStatusMsg("Error while exporting PDF.");
    } finally {
      setExporting(false);
    }
  }

  const activeCount = pages.filter((p) => !p.deleted).length;

  return (
    <div className="min-h-screen bg-white text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100 flex flex-col transition-colors">
      {/* Top Bar */}
      <header className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">
            PDF Reader & Studio
          </h1>
          <p className="text-xs text-neutral-600 dark:text-neutral-400">
            {statusMsg}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="cursor-pointer rounded-lg bg-blue-600 hover:bg-blue-700 px-3.5 py-2 text-xs font-medium text-white transition">
            {loading ? "Working..." : "Open PDF"}
            <input
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) loadPdfFile(file, false);
                e.currentTarget.value = "";
              }}
            />
          </label>

          <button
            type="button"
            onClick={() => mergeInputRef.current?.click()}
            disabled={pages.length === 0 || loading}
            className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 disabled:opacity-40 px-3 py-2 text-xs font-medium transition"
          >
            + Merge PDF
          </button>
          <input
            ref={mergeInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) loadPdfFile(file, true);
              e.currentTarget.value = "";
            }}
          />

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={activeCount === 0 || exporting}
            className="rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 px-4 py-2 text-xs font-semibold text-white transition"
          >
            {exporting ? "Exporting..." : `Export PDF (${activeCount})`}
          </button>
        </div>
      </header>

      {/* Page Controls, Undo/Redo & Zoom Strip */}
      <div className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-100/70 dark:bg-neutral-900/60 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={past.length === 0}
            title="Undo (Ctrl+Z)"
            className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 disabled:opacity-40 px-2.5 py-1.5"
          >
            ↶ Undo ({past.length})
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={future.length === 0}
            title="Redo (Ctrl+Y)"
            className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 disabled:opacity-40 px-2.5 py-1.5"
          >
            ↷ Redo ({future.length})
          </button>

          <span className="mx-1 text-neutral-300 dark:text-neutral-700">|</span>

          <button
            type="button"
            onClick={() => rotateSelected(-90)}
            disabled={!selectedPage}
            className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 disabled:opacity-40 px-2.5 py-1.5"
          >
            ↺ Rotate Left
          </button>
          <button
            type="button"
            onClick={() => rotateSelected(90)}
            disabled={!selectedPage}
            className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 disabled:opacity-40 px-2.5 py-1.5"
          >
            ↻ Rotate Right
          </button>
          <button
            type="button"
            onClick={() => moveSelected(-1)}
            disabled={!selectedPage}
            className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 disabled:opacity-40 px-2.5 py-1.5"
          >
            ↑ Move Up
          </button>
          <button
            type="button"
            onClick={() => moveSelected(1)}
            disabled={!selectedPage}
            className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 disabled:opacity-40 px-2.5 py-1.5"
          >
            ↓ Move Down
          </button>
          {selectedPage && (
            <button
              type="button"
              onClick={() => toggleDelete(selectedPage.id)}
              className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-2.5 py-1.5"
            >
              {selectedPage.deleted ? "Restore Page" : "Delete Page"}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-neutral-600 dark:text-neutral-400">Zoom:</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(50, z - 15))}
            className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-2 py-1"
          >
            −
          </button>
          <span className="w-12 text-center font-mono">{zoom}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(180, z + 15))}
            className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-2 py-1"
          >
            +
          </button>
        </div>
      </div>

      {/* Main 3-Column Studio */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[220px_1fr_300px] min-h-0">
        {/* Left: Thumbnails */}
        <aside className="border-b lg:border-b-0 lg:border-r border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/40 p-3 overflow-y-auto max-h-[240px] lg:max-h-[calc(100vh-105px)]">
          <div className="text-[11px] uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-2 flex justify-between">
            <span>Pages ({pages.length})</span>
            <span>Active: {activeCount}</span>
          </div>

          {pages.length === 0 ? (
            <div className="rounded-lg border border-dashed border-neutral-300 dark:border-neutral-800 p-4 text-center text-xs text-neutral-500">
              No pages loaded yet.
            </div>
          ) : (
            <div className="grid grid-cols-3 lg:grid-cols-1 gap-2">
              {pages.map((p, index) => {
                const isSelected = selectedPage?.id === p.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => setSelectedId(p.id)}
                    className={`cursor-pointer rounded-lg border p-2 transition ${
                      isSelected
                        ? "border-blue-600 bg-blue-50/70 dark:border-blue-400 dark:bg-blue-950/30"
                        : "border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900"
                    } ${p.deleted ? "opacity-45" : ""}`}
                  >
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="font-mono">
                        #{index + 1}{" "}
                        <span className="text-neutral-400">
                          (p.{p.displayPageNum})
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleDelete(p.id);
                        }}
                        className="text-[10px] text-neutral-500 hover:text-neutral-900 dark:hover:text-white px-1"
                      >
                        {p.deleted ? "Undo" : "✕"}
                      </button>
                    </div>

                    {p.thumbnailUrl && (
                      <div className="flex justify-center bg-neutral-100 dark:bg-neutral-950 rounded p-1">
                        <img
                          src={p.thumbnailUrl}
                          alt={`Page ${index + 1}`}
                          style={{ transform: `rotate(${p.rotation}deg)` }}
                          className="max-h-24 w-auto object-contain transition-transform"
                        />
                      </div>
                    )}

                    <div className="mt-1 flex items-center justify-between text-[10px] text-neutral-500 dark:text-neutral-400">
                      <span>{p.notes.length} note(s)</span>
                      {p.rotation !== 0 && <span>{p.rotation}°</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        {/* Center: Reader Preview */}
        <main className="p-4 overflow-auto flex items-start justify-center bg-neutral-100/40 dark:bg-neutral-950">
          {!selectedPage ? (
            <div className="my-auto max-w-md rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 text-center">
              <p className="text-sm font-medium">PDF Studio Ready</p>
              <p className="mt-1.5 text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Open a PDF to manage pages, undo/redo edits, add a watermark,
                include page numbers, or attach notes to specific pages.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              {selectedPage.deleted && (
                <div className="rounded-md border border-amber-400/60 bg-amber-100/70 dark:bg-amber-950/50 px-3 py-1 text-xs text-amber-900 dark:text-amber-200">
                  This page is deleted and will not be included in export.
                </div>
              )}
              <div className="rounded-lg border border-neutral-300 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-2 shadow-md">
                <canvas ref={previewCanvasRef} className="block max-w-full" />
              </div>
            </div>
          )}
        </main>

        {/* Right: Watermark, Page Numbers & Notes Panel */}
        <aside className="border-t lg:border-t-0 lg:border-l border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/40 p-4 space-y-5 overflow-y-auto text-xs">
          <section className="space-y-2">
            <h2 className="font-semibold text-sm">Watermark</h2>
            <input
              type="text"
              value={watermarkText}
              onChange={(e) => setWatermarkText(e.target.value)}
              placeholder="e.g. DRAFT or CONFIDENTIAL"
              className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3 py-2 text-xs"
            />
            <div className="flex items-center justify-between text-neutral-600 dark:text-neutral-400">
              <span>Opacity</span>
              <span className="font-mono">
                {Math.round(watermarkOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.05}
              max={0.6}
              step={0.05}
              value={watermarkOpacity}
              onChange={(e) => setWatermarkOpacity(parseFloat(e.target.value))}
              className="w-full"
            />
          </section>

          <hr className="border-neutral-200 dark:border-neutral-800" />

          <section className="space-y-2">
            <h2 className="font-semibold text-sm">Page Numbers</h2>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={addPageNumbers}
                onChange={(e) => setAddPageNumbers(e.target.checked)}
                className="rounded"
              />
              <span>Add &ldquo;Page X of Y&rdquo; at bottom</span>
            </label>
          </section>

          <hr className="border-neutral-200 dark:border-neutral-800" />

          <section className="space-y-2.5">
            <h2 className="font-semibold text-sm">Page Notes</h2>
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Write a short note for this page..."
              disabled={!selectedPage}
              className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 disabled:opacity-40 px-3 py-2 text-xs"
            />

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-neutral-500 dark:text-neutral-400 mb-1">
                  Left % ({notePosX}%)
                </label>
                <input
                  type="range"
                  min={0}
                  max={85}
                  value={notePosX}
                  onChange={(e) => setNotePosX(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-[11px] text-neutral-500 dark:text-neutral-400 mb-1">
                  Top % ({notePosY}%)
                </label>
                <input
                  type="range"
                  min={0}
                  max={90}
                  value={notePosY}
                  onChange={(e) => setNotePosY(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={addNoteToSelected}
              disabled={!selectedPage || !noteInput.trim()}
              className="w-full rounded-lg bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 disabled:opacity-40 py-2 font-medium transition"
            >
              Add Note to Page
            </button>

            {selectedPage && selectedPage.notes.length > 0 && (
              <ul className="space-y-1.5 pt-1">
                {selectedPage.notes.map((n) => (
                  <li
                    key={n.id}
                    className="flex items-center justify-between gap-2 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 py-1.5"
                  >
                    <span className="truncate">{n.text}</span>
                    <button
                      type="button"
                      onClick={() => removeNoteFromSelected(n.id)}
                      className="text-[11px] text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}