"use client";

import React, {
  Suspense,
  useState,
  useRef,
  useEffect,
  useCallback,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  Upload,
  Download,
  RefreshCw,
  Image as ImageIcon,
  Sliders,
  CheckCircle2,
  Lock,
  Unlock,
  Trash2,
  Sparkles,
} from "lucide-react";
import { recordToolRun } from "@/lib/workspaceStore";

type OutputFormat = "image/jpeg" | "image/webp" | "image/png";

interface CompressedResult {
  blob: Blob;
  url: string;
  sizeKB: number;
  width: number;
  height: number;
  qualityUsed: number;
}

const KB_PRESETS = [20, 30, 50, 100, 200, 500];

const FORM_TEMPLATES = [
  {
    id: "photo-50",
    label: "Exam Photo (50 KB • 350×450)",
    kb: 50,
    w: 350,
    h: 450,
  },
  {
    id: "sign-20",
    label: "Signature (20 KB • 400×150)",
    kb: 20,
    w: 400,
    h: 150,
  },
  {
    id: "doc-100",
    label: "Document Scan (100 KB)",
    kb: 100,
    w: 0,
    h: 0,
  },
];

function formatBytesToKB(bytes: number): number {
  return Number((bytes / 1024).toFixed(2));
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: OutputFormat,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Failed to encode image from canvas."));
          return;
        }
        resolve(blob);
      },
      mimeType,
      mimeType === "image/png" ? undefined : quality
    );
  });
}

async function compressImageToTargetKB(
  sourceUrl: string,
  targetKB: number,
  width: number,
  height: number,
  format: OutputFormat
): Promise<CompressedResult> {
  const img = await loadImageElement(sourceUrl);
  const safeWidth = Math.max(1, Math.round(width));
  const safeHeight = Math.max(1, Math.round(height));

  const canvas = document.createElement("canvas");
  canvas.width = safeWidth;
  canvas.height = safeHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context is not available.");
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (format === "image/jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, safeWidth, safeHeight);
  } else {
    ctx.clearRect(0, 0, safeWidth, safeHeight);
  }

  ctx.drawImage(img, 0, 0, safeWidth, safeHeight);

  const targetBytes = Math.max(2, targetKB) * 1024;

  if (format === "image/png") {
    const pngBlob = await canvasToBlob(canvas, format, 1);
    return {
      blob: pngBlob,
      url: URL.createObjectURL(pngBlob),
      sizeKB: formatBytesToKB(pngBlob.size),
      width: safeWidth,
      height: safeHeight,
      qualityUsed: 100,
    };
  }

  let low = 0.05;
  let high = 0.98;
  let bestBlob: Blob | null = null;
  let bestQuality = 0.8;

  for (let i = 0; i < 9; i++) {
    const mid = (low + high) / 2;
    const candidate = await canvasToBlob(canvas, format, mid);

    if (candidate.size <= targetBytes) {
      bestBlob = candidate;
      bestQuality = mid;
      low = mid;
    } else {
      high = mid;
    }
  }

  if (!bestBlob) {
    bestBlob = await canvasToBlob(canvas, format, 0.05);
    bestQuality = 0.05;
  }

  return {
    blob: bestBlob,
    url: URL.createObjectURL(bestBlob),
    sizeKB: formatBytesToKB(bestBlob.size),
    width: safeWidth,
    height: safeHeight,
    qualityUsed: Math.round(bestQuality * 100),
  };
}

function ImageCompressorWorkspace() {
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [originalDimensions, setOriginalDimensions] = useState<{
    width: number;
    height: number;
  }>({ width: 0, height: 0 });

  const [targetKB, setTargetKB] = useState<number>(50);
  const [customWidth, setCustomWidth] = useState<number>(800);
  const [customHeight, setCustomHeight] = useState<number>(600);
  const [keepAspectRatio, setKeepAspectRatio] = useState<boolean>(true);
  const [format, setFormat] = useState<OutputFormat>("image/jpeg");

  const [presetBanner, setPresetBanner] = useState<string | null>(null);
  const [result, setResult] = useState<CompressedResult | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Apply URL query parameters if launched from Home Quick Workflows
  useEffect(() => {
    const kbParam = Number(searchParams.get("kb"));
    const wParam = Number(searchParams.get("w"));
    const hParam = Number(searchParams.get("h"));

    const hasKb = Number.isFinite(kbParam) && kbParam >= 2;
    const hasCustomDims =
      Number.isFinite(wParam) &&
      wParam > 0 &&
      Number.isFinite(hParam) &&
      hParam > 0;

    if (hasKb) {
      setTargetKB(Math.round(kbParam));
    }

    if (hasCustomDims) {
      setKeepAspectRatio(false);
      setCustomWidth(Math.round(wParam));
      setCustomHeight(Math.round(hParam));
    }

    if (hasKb || hasCustomDims) {
      setPresetBanner(
        `Preset Active: Target ${hasKb ? `${Math.round(kbParam)} KB` : "Auto KB"}${
          hasCustomDims ? ` • ${Math.round(wParam)}×${Math.round(hParam)} px` : ""
        }`
      );
    }
  }, [searchParams]);

  const cleanupUrls = useCallback(() => {
    setSourceUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setResult((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  useEffect(() => {
    return () => {
      cleanupUrls();
    };
  }, [cleanupUrls]);

  const handleFileSelected = async (file: File) => {
    setErrorMsg(null);

    if (!file.type.startsWith("image/")) {
      setErrorMsg("Please select a valid image file (JPG, PNG, or WebP).");
      return;
    }

    cleanupUrls();

    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await loadImageElement(objectUrl);
      const origKB = formatBytesToKB(file.size);

      setSourceFile(file);
      setSourceUrl(objectUrl);
      setOriginalDimensions({
        width: img.naturalWidth,
        height: img.naturalHeight,
      });

      const hasQueryDims =
        Boolean(searchParams.get("w")) && Boolean(searchParams.get("h"));

      if (!hasQueryDims) {
        setCustomWidth(img.naturalWidth);
        setCustomHeight(img.naturalHeight);
      }

      if (!searchParams.get("kb")) {
        if (origKB > 100) {
          setTargetKB(50);
        } else {
          setTargetKB(Math.max(10, Math.floor(origKB * 0.7)));
        }
      }
    } catch {
      URL.revokeObjectURL(objectUrl);
      setErrorMsg("Could not read this image file. Try another image.");
    }
  };

  const runCompression = useCallback(async () => {
    if (!sourceUrl) return;

    setIsProcessing(true);
    setErrorMsg(null);

    try {
      const compressed = await compressImageToTargetKB(
        sourceUrl,
        targetKB,
        customWidth,
        customHeight,
        format
      );

      setResult((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return compressed;
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to compress image."
      );
    } finally {
      setIsProcessing(false);
    }
  }, [sourceUrl, targetKB, customWidth, customHeight, format]);

  useEffect(() => {
    if (!sourceUrl) return;
    const timer = setTimeout(() => {
      void runCompression();
    }, 180);
    return () => clearTimeout(timer);
  }, [sourceUrl, runCompression]);

  const handleWidthChange = (nextWidth: number) => {
    const cleanW = Math.max(1, nextWidth || 1);
    setCustomWidth(cleanW);

    if (
      keepAspectRatio &&
      originalDimensions.width > 0 &&
      originalDimensions.height > 0
    ) {
      const ratio = originalDimensions.height / originalDimensions.width;
      setCustomHeight(Math.max(1, Math.round(cleanW * ratio)));
    }
  };

  const handleHeightChange = (nextHeight: number) => {
    const cleanH = Math.max(1, nextHeight || 1);
    setCustomHeight(cleanH);

    if (
      keepAspectRatio &&
      originalDimensions.width > 0 &&
      originalDimensions.height > 0
    ) {
      const ratio = originalDimensions.width / originalDimensions.height;
      setCustomWidth(Math.max(1, Math.round(cleanH * ratio)));
    }
  };

  const applyTemplate = (tpl: (typeof FORM_TEMPLATES)[number]) => {
    setTargetKB(tpl.kb);
    if (tpl.w > 0 && tpl.h > 0) {
      setKeepAspectRatio(false);
      setCustomWidth(tpl.w);
      setCustomHeight(tpl.h);
      setPresetBanner(`Template Applied: ${tpl.label}`);
    } else {
      setPresetBanner(`Template Applied: ${tpl.label}`);
    }
  };

  const handleDownload = () => {
    if (!result || !sourceFile) return;

    const extMap: Record<OutputFormat, string> = {
      "image/jpeg": "jpg",
      "image/webp": "webp",
      "image/png": "png",
    };

    const baseName = sourceFile.name.replace(/\.[^/.]+$/, "");
    const link = document.createElement("a");
    link.href = result.url;
    link.download = `${baseName}-${Math.round(result.sizeKB)}kb.${extMap[format]}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    recordToolRun({
      toolId: "image-compressor",
      toolTitle: "KB Image Compressor",
      href: "/image-compressor",
      summary: `${result.sizeKB} KB • ${result.width}×${result.height}`,
    });
  };

  const handleResetAll = () => {
    cleanupUrls();
    setSourceFile(null);
    setOriginalDimensions({ width: 0, height: 0 });
    setErrorMsg(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const originalSizeKB = sourceFile ? formatBytesToKB(sourceFile.size) : 0;
  const savingsPercent =
    sourceFile && result && originalSizeKB > 0
      ? Math.max(
          0,
          Math.round(((originalSizeKB - result.sizeKB) / originalSizeKB) * 100)
        )
      : 0;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
            <ImageIcon className="h-3.5 w-3.5" />
            <span>Image Studio • Exam & Form Ready</span>
          </div>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Exact KB Image Compressor & Resizer
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Set exact KB size and pixel dimensions directly in your browser with
            instant form templates.
          </p>
        </div>

        {sourceFile && (
          <button
            type="button"
            onClick={handleResetAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear Image</span>
          </button>
        )}
      </div>

      {/* Form Templates Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/80">
        <span className="inline-flex items-center gap-1.5 px-2 text-xs font-bold text-slate-700 dark:text-slate-300">
          <Sparkles className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
          <span>Form Presets:</span>
        </span>
        {FORM_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => applyTemplate(tpl)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-500 hover:bg-blue-50/70 hover:text-blue-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:border-blue-500 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
          >
            {tpl.label}
          </button>
        ))}
        {presetBanner && (
          <span className="ml-auto text-[11px] font-semibold text-blue-600 dark:text-blue-400">
            {presetBanner}
          </span>
        )}
      </div>

      {/* Error Banner */}
      {errorMsg && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Upload Dropzone */}
      {!sourceFile ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) void handleFileSelected(dropped);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed p-12 text-center transition ${
            isDragging
              ? "border-blue-500 bg-blue-50/70 dark:bg-blue-950/30"
              : "border-slate-300 bg-white hover:border-blue-400 hover:bg-slate-50/70 dark:border-slate-700 dark:bg-slate-900/70 dark:hover:border-blue-500 dark:hover:bg-slate-900"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => {
              const selected = e.target.files?.[0];
              if (selected) void handleFileSelected(selected);
            }}
            className="hidden"
          />

          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
            <Upload className="h-7 w-7" />
          </div>

          <h2 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
            Click to choose an image or drag & drop here
          </h2>
          <p className="mt-1.5 max-w-md text-xs text-slate-500 dark:text-slate-400">
            Supports JPG, PNG, and WebP. Ideal for application form photos,
            signatures, documents, and ID scans.
          </p>

          <span className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs">
            Select Image from Device
          </span>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: Controls */}
          <div className="space-y-5 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Sliders className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Compression & Resize Controls</span>
            </div>

            {/* Target KB */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="target-kb-input"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Target Size (KB)
                </label>
                <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                  {targetKB} KB
                </span>
              </div>

              <input
                id="target-kb-input"
                type="number"
                min={2}
                max={10240}
                value={targetKB}
                onChange={(e) =>
                  setTargetKB(Math.max(2, Number(e.target.value) || 2))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />

              <div className="flex flex-wrap gap-1.5 pt-1">
                {KB_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTargetKB(preset)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      targetKB === preset
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    }`}
                  >
                    {preset} KB
                  </button>
                ))}
              </div>
            </div>

            {/* Dimensions */}
            <div className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Dimensions (px)
                </span>
                <button
                  type="button"
                  onClick={() => setKeepAspectRatio((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  {keepAspectRatio ? (
                    <>
                      <Lock className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                      <span>Ratio Locked</span>
                    </>
                  ) : (
                    <>
                      <Unlock className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                      <span>Ratio Free</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="width-input"
                    className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400"
                  >
                    Width (px)
                  </label>
                  <input
                    id="width-input"
                    type="number"
                    min={1}
                    max={8000}
                    value={customWidth}
                    onChange={(e) => handleWidthChange(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="height-input"
                    className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400"
                  >
                    Height (px)
                  </label>
                  <input
                    id="height-input"
                    type="number"
                    min={1}
                    max={8000}
                    value={customHeight}
                    onChange={(e) => handleHeightChange(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>
            </div>

            {/* Output Format */}
            <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Output Format
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { label: "JPG", mime: "image/jpeg" },
                    { label: "WEBP", mime: "image/webp" },
                    { label: "PNG", mime: "image/png" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.mime}
                    type="button"
                    onClick={() => setFormat(item.mime)}
                    className={`rounded-xl border py-2 text-xs font-bold transition ${
                      format === item.mime
                        ? "border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {format === "image/png" && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400">
                  Note: PNG is lossless; use JPG or WEBP for strict KB targets.
                </p>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => void runCompression()}
                disabled={isProcessing}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold text-slate-800 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isProcessing ? "animate-spin" : ""}`}
                />
                <span>Re-run</span>
              </button>

              <button
                type="button"
                onClick={handleDownload}
                disabled={!result || isProcessing}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-xs font-bold text-white shadow-xs transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                <span>
                  Download {result ? `(${result.sizeKB} KB)` : ""}
                </span>
              </button>
            </div>
          </div>

          {/* Right Column: Stats & Live Preview */}
          <div className="space-y-5 lg:col-span-7">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Original Size
                </p>
                <p className="mt-1 text-base font-extrabold text-slate-900 dark:text-white">
                  {originalSizeKB} KB
                </p>
                <p className="text-[11px] text-slate-400">
                  {originalDimensions.width} × {originalDimensions.height}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Compressed Size
                </p>
                <p className="mt-1 text-base font-extrabold text-blue-600 dark:text-blue-400">
                  {isProcessing
                    ? "Working..."
                    : result
                    ? `${result.sizeKB} KB`
                    : "—"}
                </p>
                <p className="text-[11px] text-slate-400">
                  {result ? `${result.width} × ${result.height}` : "Waiting"}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Space Saved
                </p>
                <p className="mt-1 text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                  {result ? `${savingsPercent}%` : "—"}
                </p>
                <p className="text-[11px] text-slate-400">
                  {result ? `Quality ~${result.qualityUsed}%` : "—"}
                </p>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Compressed Output Preview
                </span>
                {result && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Ready in Browser</span>
                  </span>
                )}
              </div>

              <div className="flex min-h-[280px] items-center justify-center rounded-2xl border border-slate-200/80 bg-slate-100/70 p-4 dark:border-slate-800 dark:bg-slate-950/70">
                {result?.url ? (
                  <img
                    src={result.url}
                    alt="Compressed preview"
                    className="max-h-[380px] w-auto rounded-xl object-contain shadow-xs"
                  />
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Preview will appear here after selecting an image.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ImageCompressorPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          Loading Image Compressor workspace...
        </div>
      }
    >
      <ImageCompressorWorkspace />
    </Suspense>
  );
}