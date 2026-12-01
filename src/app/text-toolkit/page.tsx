"use client";

import React, { useState, useMemo } from "react";
import {
  Type,
  Copy,
  Check,
  Download,
  Trash2,
  Sparkles,
  AlignLeft,
} from "lucide-react";

function toTitleCase(input: string): string {
  return input.replace(
    /\w\S*/g,
    (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
  );
}

function toSentenceCase(input: string): string {
  const lower = input.toLowerCase();
  return lower.replace(/(^\s*|[.!?]\s+)([a-z])/g, (_match, prefix, ch) => {
    return `${prefix}${String(ch).toUpperCase()}`;
  });
}

function cleanExtraSpaces(input: string): string {
  return input
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n");
}

function removeBlankLines(input: string): string {
  return input
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .join("\n");
}

export default function TextToolkitPage() {
  const [text, setText] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);

  const stats = useMemo(() => {
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const charsWithSpaces = text.length;
    const charsNoSpaces = text.replace(/\s/g, "").length;
    const sentences = trimmed
      ? trimmed.split(/[.!?]+(?=\s|$)/).filter((s) => s.trim().length > 0)
          .length
      : 0;
    const lines = text.length === 0 ? 0 : text.split("\n").length;
    const readingMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 200));

    return {
      words,
      charsWithSpaces,
      charsNoSpaces,
      sentences,
      lines,
      readingMinutes,
    };
  }, [text]);

  const applyTransform = (fn: (current: string) => string) => {
    setText((prev) => fn(prev));
  };

  const handleCopy = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const handleDownloadTxt = () => {
    if (!text) return;
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "toolboxpro-text.txt";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-cyan-50 px-3 py-1 text-xs font-semibold text-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-300">
            <Type className="h-3.5 w-3.5" />
            <span>Daily Utility • Count, Format & Clean Text</span>
          </div>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Text Analyzer & Case Converter
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Count words and characters, fix text case, remove extra spaces, and
            export clean notes instantly.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            disabled={!text}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-45 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadTxt}
            disabled={!text}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-45 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Save .TXT</span>
          </button>

          <button
            type="button"
            onClick={() => setText("")}
            disabled={!text}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-45 dark:border-slate-800 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Words
          </p>
          <p className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
            {stats.words}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Characters
          </p>
          <p className="mt-1 text-xl font-extrabold text-cyan-600 dark:text-cyan-400">
            {stats.charsWithSpaces}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            No Spaces
          </p>
          <p className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
            {stats.charsNoSpaces}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Sentences
          </p>
          <p className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
            {stats.sentences}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Lines
          </p>
          <p className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
            {stats.lines}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Read Time
          </p>
          <p className="mt-1 text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {stats.readingMinutes} min
          </p>
        </div>
      </div>

      {/* Transformation Controls */}
      <div className="space-y-3 rounded-3xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
          <Sparkles className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
          <span>Transform & Clean Text</span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => applyTransform((t) => t.toUpperCase())}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 transition hover:border-cyan-500 hover:bg-cyan-50/60 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-cyan-500 dark:hover:bg-cyan-950/40"
          >
            UPPERCASE
          </button>

          <button
            type="button"
            onClick={() => applyTransform((t) => t.toLowerCase())}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 transition hover:border-cyan-500 hover:bg-cyan-50/60 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-cyan-500 dark:hover:bg-cyan-950/40"
          >
            lowercase
          </button>

          <button
            type="button"
            onClick={() => applyTransform(toTitleCase)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 transition hover:border-cyan-500 hover:bg-cyan-50/60 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-cyan-500 dark:hover:bg-cyan-950/40"
          >
            Title Case
          </button>

          <button
            type="button"
            onClick={() => applyTransform(toSentenceCase)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 transition hover:border-cyan-500 hover:bg-cyan-50/60 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-cyan-500 dark:hover:bg-cyan-950/40"
          >
            Sentence case
          </button>

          <button
            type="button"
            onClick={() => applyTransform(cleanExtraSpaces)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 transition hover:border-cyan-500 hover:bg-cyan-50/60 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-cyan-500 dark:hover:bg-cyan-950/40"
          >
            Clean Extra Spaces
          </button>

          <button
            type="button"
            onClick={() => applyTransform(removeBlankLines)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 transition hover:border-cyan-500 hover:bg-cyan-50/60 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-cyan-500 dark:hover:bg-cyan-950/40"
          >
            Remove Blank Lines
          </button>
        </div>
      </div>

      {/* Text Editor */}
      <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2.5 flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
          <AlignLeft className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
          <span>Your Text</span>
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={11}
          placeholder="Paste or type your essay, notes, application text, or list here..."
          className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-900 placeholder-slate-400 outline-none transition focus:border-cyan-500 focus:bg-white dark:border-slate-800 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500 dark:focus:border-cyan-400"
        />
      </div>
    </div>
  );
}