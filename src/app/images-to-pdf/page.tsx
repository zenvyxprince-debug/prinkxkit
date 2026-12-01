"use client";

import React, {
  Suspense,
  useState,
  useRef,
  useEffect,
  useCallback,
} from "react";
import { useSearchParams } from "next/navigation";
import { PDFDocument } from "pdf-lib";
import {
  FileText,
  Upload,
  ArrowUp,
  ArrowDown,
  RotateCw,
  Trash2,
  Download,
  Plus,
  CheckCircle2,
  ArrowUpDown,
} from "lucide-react";
import { recordToolRun } from "@/lib/workspaceStore";

type PageSizeOption = "A4" | "Letter" | "Fit";
type MarginOption = "none" | "small" | "normal";

interface ImagePageItem {
  id: string;
  file: File;
  previewUrl: string;
  rotation: 0 | 90 | 180 | 270;
  width: number;
  height: number;
}

const PAGE_DIMENSIONS_PT: Record<
  Exclude<PageSizeOption, "Fit">,
  { width: number; height: number }
> = {
  A4: { width: 595.28, height: 841.89 },
  Letter: { width: 612, height: 792 },
};

const MARGIN_PT: Record<MarginOption, number> = {
  none: 0,
  small: 24,
  normal: 48,
};

function formatKB(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function getImageDimensions(
  url: string
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () =>
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

async function convertToPngBytes(
  file: File,
  rotation: 0 | 90 | 180 | 270
): Promise<{ bytes: Uint8Array; pixelWidth: number; pixelHeight: number }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = (err) => reject(err);
      img.src = objectUrl;
    });

    const swapSides = rotation === 90 || rotation === 270;
    const canvasW = swapSides ? img.naturalHeight : img.naturalWidth;
    const canvasH = swapSides ? img.naturalWidth : img.naturalHeight;

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, canvasW);
    canvas.height = Math.max(1, canvasH);

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not initialize canvas context.");
    }

    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(
      img,
      -img.naturalWidth / 2,
      -img.naturalHeight / 2,
      img.naturalWidth,
      img.naturalHeight
    );
    ctx.restore();

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) reject(new Error("Canvas PNG conversion failed."));
          else resolve(blob);
        },
        "image/png",
        1
      );
    });

    const arrayBuf = await pngBlob.arrayBuffer();
    return {
      bytes: new Uint8Array(arrayBuf),
      pixelWidth: canvas.width,
      pixelHeight: canvas.height,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function ImagesToPdfWorkspace() {
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [items, setItems] = useState<ImagePageItem[]>([]);
  const [pageSize, setPageSize] = useState<PageSizeOption>("A4");
  const [margin, setMargin] = useState<MarginOption>("small");
  const [fileName, setFileName] = useState<string>("toolboxpro-document");
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isBuilding, setIsBuilding] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<string | null>(null);

  useEffect(() => {
    const sizeParam = searchParams.get("size");
    const marginParam = searchParams.get("margin");

    if (sizeParam === "A4" || sizeParam === "Letter" || sizeParam === "Fit") {
      setPageSize(sizeParam);
    }

    if (
      marginParam === "none" ||
      marginParam === "small" ||
      marginParam === "normal"
    ) {
      setMargin(marginParam);
    }
  }, [searchParams]);

  useEffect(() => {
    return () => {
      setItems((prev) => {
        prev.forEach((item) => URL.revokeObjectURL(item.previewUrl));
        return [];
      });
    };
  }, []);

  const handleAddFiles = useCallback(async (files: FileList | File[]) => {
    setErrorMsg(null);
    setSuccessInfo(null);

    const validFiles = Array.from(files).filter((f) =>
      f.type.startsWith("image/")
    );

    if (validFiles.length === 0) {
      setErrorMsg("Please choose valid image files (JPG, PNG, WebP).");
      return;
    }

    const created: ImagePageItem[] = [];
    for (let i = 0; i < validFiles.length; i++) {
      const file = validFiles[i];
      const previewUrl = URL.createObjectURL(file);
      try {
        const dims = await getImageDimensions(previewUrl);
        created.push({
          id: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          previewUrl,
          rotation: 0,
          width: dims.width,
          height: dims.height,
        });
      } catch {
        URL.revokeObjectURL(previewUrl);
      }
    }

    if (created.length === 0) {
      setErrorMsg("Could not load selected images.");
      return;
    }

    setItems((prev) => [...prev, ...created]);
  }, []);

  const moveItem = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= items.length) return;
    setSuccessInfo(null);
    setItems((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIndex];
      next[targetIndex] = temp;
      return next;
    });
  };

  const reverseOrder = () => {
    if (items.length < 2) return;
    setSuccessInfo(null);
    setItems((prev) => [...prev].reverse());
  };

  const rotateItem = (id: string) => {
    setSuccessInfo(null);
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              rotation: ((item.rotation + 90) % 360) as 0 | 90 | 180 | 270,
            }
          : item
      )
    );
  };

  const removeItem = (id: string) => {
    setSuccessInfo(null);
    setItems((prev) => {
      const found = prev.find((i) => i.id === id);
      if (found) URL.revokeObjectURL(found.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
  };

  const clearAll = () => {
    setSuccessInfo(null);
    setErrorMsg(null);
    setItems((prev) => {
      prev.forEach((i) => URL.revokeObjectURL(i.previewUrl));
      return [];
    });
  };

  const handleGeneratePdf = async () => {
    if (items.length === 0) {
      setErrorMsg("Add at least one image to generate a PDF.");
      return;
    }

    setIsBuilding(true);
    setErrorMsg(null);
    setSuccessInfo(null);

    try {
      const pdfDoc = await PDFDocument.create();
      const marginPt = MARGIN_PT[margin];

      for (const item of items) {
        const isDirectJpg =
          item.file.type === "image/jpeg" && item.rotation === 0;

        let embeddedImage;
        let imgW: number;
        let imgH: number;

        if (isDirectJpg) {
          const buf = await item.file.arrayBuffer();
          embeddedImage = await pdfDoc.embedJpg(buf);
          imgW = embeddedImage.width;
          imgH = embeddedImage.height;
        } else {
          const pngResult = await convertToPngBytes(item.file, item.rotation);
          embeddedImage = await pdfDoc.embedPng(pngResult.bytes);
          imgW = pngResult.pixelWidth;
          imgH = pngResult.pixelHeight;
        }

        if (pageSize === "Fit") {
          const pageW = Math.max(72, imgW + marginPt * 2);
          const pageH = Math.max(72, imgH + marginPt * 2);
          const page = pdfDoc.addPage([pageW, pageH]);
          page.drawImage(embeddedImage, {
            x: marginPt,
            y: marginPt,
            width: imgW,
            height: imgH,
          });
        } else {
          const { width: pageW, height: pageH } = PAGE_DIMENSIONS_PT[pageSize];
          const page = pdfDoc.addPage([pageW, pageH]);

          const availW = Math.max(36, pageW - marginPt * 2);
          const availH = Math.max(36, pageH - marginPt * 2);

          const scale = Math.min(availW / imgW, availH / imgH);
          const drawW = imgW * scale;
          const drawH = imgH * scale;

          const x = (pageW - drawW) / 2;
          const y = (pageH - drawH) / 2;

          page.drawImage(embeddedImage, {
            x,
            y,
            width: drawW,
            height: drawH,
          });
        }
      }

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([new Uint8Array(pdfBytes)], {
        type: "application/pdf",
      });
      const downloadUrl = URL.createObjectURL(blob);

      const safeName =
        fileName
          .trim()
          .replace(/[^a-zA-Z0-9-_]+/g, "-")
          .replace(/^-+|-+$/g, "") || "toolboxpro-document";

      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `${safeName}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 4000);

      const sizeKbStr = formatKB(blob.size);
      setSuccessInfo(
        `Created ${safeName}.pdf with ${items.length} ${
          items.length === 1 ? "page" : "pages"
        } (${sizeKbStr}).`
      );

      recordToolRun({
        toolId: "images-to-pdf",
        toolTitle: "Images to PDF Studio",
        href: "/images-to-pdf",
        summary: `${items.length}p • ${pageSize} • ${sizeKbStr}`,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to build PDF document."
      );
    } finally {
      setIsBuilding(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
            <FileText className="h-3.5 w-3.5" />
            <span>PDF Studio • Multi-Page Document Builder</span>
          </div>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Images to PDF Studio
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Combine multiple photos, notes, or receipts into a single PDF with
            custom page order, rotation, and margins.
          </p>
        </div>

        {items.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {items.length >= 2 && (
              <button
                type="button"
                onClick={reverseOrder}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
                <span>Reverse Order</span>
              </button>
            )}
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 dark:border-slate-800 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear All ({items.length})</span>
            </button>
          </div>
        )}
      </div>

      {/* Messages */}
      {errorMsg && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {successInfo && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successInfo}</span>
        </div>
      )}

      {/* Hidden Multi-File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={(e) => {
          if (e.target.files?.length) {
            void handleAddFiles(e.target.files);
            e.target.value = "";
          }
        }}
        className="hidden"
      />

      {items.length === 0 ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files?.length) {
              void handleAddFiles(e.dataTransfer.files);
            }
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed p-12 text-center transition ${
            isDragging
              ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30"
              : "border-slate-300 bg-white hover:border-emerald-400 hover:bg-slate-50/70 dark:border-slate-700 dark:bg-slate-900/70 dark:hover:border-emerald-500 dark:hover:bg-slate-900"
          }`}
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <Upload className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
            Select images to convert into a PDF
          </h2>
          <p className="mt-1.5 max-w-md text-xs text-slate-500 dark:text-slate-400">
            Choose one or multiple photos, reorder pages, rotate sideways scans,
            and download a clean PDF locally.
          </p>
          <span className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs">
            Choose Images
          </span>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Pages List */}
          <div className="space-y-3 lg:col-span-8">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                PDF Pages ({items.length})
              </span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add More Images</span>
              </button>
            </div>

            <div className="space-y-3">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-extrabold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {idx + 1}
                    </span>

                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
                      <img
                        src={item.previewUrl}
                        alt={item.file.name}
                        style={{ transform: `rotate(${item.rotation}deg)` }}
                        className="max-h-14 max-w-14 object-contain transition-transform duration-200"
                      />
                    </div>

                    <div>
                      <p className="max-w-[200px] truncate text-xs font-bold text-slate-900 sm:max-w-xs sm:text-sm dark:text-white">
                        {item.file.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatKB(item.file.size)} • {item.width}×{item.height}
                        {item.rotation !== 0 ? ` • Rotated ${item.rotation}°` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => moveItem(idx, -1)}
                      disabled={idx === 0}
                      title="Move Up"
                      className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-35 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(idx, 1)}
                      disabled={idx === items.length - 1}
                      title="Move Down"
                      className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-35 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => rotateItem(item.id)}
                      title="Rotate 90°"
                      className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      title="Remove Page"
                      className="rounded-lg border border-slate-200 p-2 text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right PDF Settings */}
          <div className="space-y-5 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              PDF Layout Settings
            </h2>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Page Size
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(["A4", "Letter", "Fit"] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setPageSize(sz)}
                    className={`rounded-xl border py-2 text-xs font-bold transition ${
                      pageSize === sz
                        ? "border-emerald-600 bg-emerald-50 text-emerald-700 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Page Margins
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "none", label: "None" },
                    { id: "small", label: "Small" },
                    { id: "normal", label: "Normal" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMargin(m.id)}
                    className={`rounded-xl border py-2 text-xs font-bold transition ${
                      margin === m.id
                        ? "border-emerald-600 bg-emerald-50 text-emerald-700 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pdf-output-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Output File Name
              </label>
              <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 pr-3 dark:border-slate-700 dark:bg-slate-950">
                <input
                  id="pdf-output-name"
                  type="text"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  className="w-full bg-transparent px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none dark:text-white"
                />
                <span className="text-xs font-semibold text-slate-400">
                  .pdf
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleGeneratePdf()}
              disabled={isBuilding || items.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span>
                {isBuilding
                  ? "Building PDF..."
                  : `Create PDF (${items.length} ${
                      items.length === 1 ? "Page" : "Pages"
                    })`}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ImagesToPdfPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          Loading Images to PDF Studio...
        </div>
      }
    >
      <ImagesToPdfWorkspace />
    </Suspense>
  );
}