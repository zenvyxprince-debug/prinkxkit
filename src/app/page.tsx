"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import PrinkxKitLogo from "@/components/PrinkxKitLogo";
import AuthPromptModal from "@/components/AuthPromptModal";
import {
  getStoredUser,
  getUsageCount,
  incrementUsageCount,
  setStoredUser,
  shouldShowSoftPrompt,
  snoozeSoftPrompt,
  type PrinkxUser,
} from "@/lib/usageSession";

type CategoryKey = "All" | "PDF & Docs" | "Image Studio" | "Text & QR";

type ToolDefinition = {
  id: string;
  title: string;
  navName: string;
  href: string;
  category: Exclude<CategoryKey, "All">;
  badge: string;
  summary: string;
  capabilities: string[];
  accentDot: string;
};

const TOOLS: ToolDefinition[] = [
  {
    id: "pdf-tools",
    title: "PDF Reader & Page Studio",
    navName: "PDF Studio",
    href: "/pdf-tools",
    category: "PDF & Docs",
    badge: "Flagship Suite",
    summary:
      "Inspect pages with live zoom and thumbnails, rotate, reorder, delete/restore, merge PDFs, undo/redo edits, and add watermarks, page numbers, or notes.",
    capabilities: ["Thumbnails & Zoom", "Watermark & Notes", "Merge & Undo/Redo"],
    accentDot: "bg-blue-500",
  },
  {
    id: "image-compressor",
    title: "Smart Image Compressor",
    navName: "Image Compressor",
    href: "/image-compressor",
    category: "Image Studio",
    badge: "Browser Media",
    summary:
      "Reduce photo and graphic file sizes locally without server uploads while keeping visual clarity sharp for forms, portals, and web uploads.",
    capabilities: ["Local Compression", "Size Reduction", "Instant Download"],
    accentDot: "bg-emerald-500",
  },
  {
    id: "images-to-pdf",
    title: "Images to PDF Builder",
    navName: "Images to PDF",
    href: "/images-to-pdf",
    category: "PDF & Docs",
    badge: "Document Builder",
    summary:
      "Bundle multiple photos, notes, or scanned sheets into a clean, shareable PDF document right inside your browser.",
    capabilities: ["Multi-Photo Batch", "Clean PDF Output", "Fast Export"],
    accentDot: "bg-violet-500",
  },
  {
    id: "qr-generator",
    title: "Instant QR Generator",
    navName: "QR Generator",
    href: "/qr-generator",
    category: "Text & QR",
    badge: "Quick Utility",
    summary:
      "Generate crisp QR codes immediately for URLs, text, or quick sharing with zero external tracking or server upload.",
    capabilities: ["Instant Render", "Zero Upload", "Easy Export"],
    accentDot: "bg-amber-500",
  },
  {
    id: "text-toolkit",
    title: "Text & Formatting Toolkit",
    navName: "Text Toolkit",
    href: "/text-toolkit",
    category: "Text & QR",
    badge: "Text Workbench",
    summary:
      "Clean messy text, count words and characters, and format notes or drafts rapidly in one focused workspace.",
    capabilities: ["Word & Char Count", "Text Cleanup", "Rapid Formatting"],
    accentDot: "bg-cyan-500",
  },
];

const CATEGORIES: CategoryKey[] = [
  "All",
  "PDF & Docs",
  "Image Studio",
  "Text & QR",
];

export default function HomePage() {
  const [user, setUser] = useState<PrinkxUser | null>(null);
  const [usageCount, setUsageCount] = useState<number>(0);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);

  const pathname = usePathname();
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [pinnedIds, setPinnedIds] = useState<string[]>([
    "pdf-tools",
    "image-compressor",
  ]);
  const [recentHref, setRecentHref] = useState<string | null>(null);

  useEffect(() => {
    setUser(getStoredUser());
    setUsageCount(getUsageCount());
    try {
      const savedRecent = window.localStorage.getItem("prinkxkit_recent_href");
      if (savedRecent && TOOLS.some((t) => t.href === savedRecent)) {
        setRecentHref(savedRecent);
      }
      const savedPins = window.localStorage.getItem("prinkxkit_pinned_ids");
      if (savedPins) {
        const parsed = JSON.parse(savedPins);
        if (Array.isArray(parsed)) {
          setPinnedIds(
            parsed.filter((id) => TOOLS.some((t) => t.id === id))
          );
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if (!isTyping && e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  function recordToolOpen(href: string) {
    setRecentHref(href);
    try {
      window.localStorage.setItem("prinkxkit_recent_href", href);
    } catch {
      // Ignore storage errors
    }

    const nextCount = incrementUsageCount();
    setUsageCount(nextCount);
    if (shouldShowSoftPrompt(nextCount)) {
      setAuthModalOpen(true);
    }
  }

  function togglePin(id: string) {
    setPinnedIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id];
      try {
        window.localStorage.setItem("prinkxkit_pinned_ids", JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  const pinnedTools = useMemo(
    () => TOOLS.filter((t) => pinnedIds.includes(t.id)),
    [pinnedIds]
  );

  const recentTool = useMemo(
    () => TOOLS.find((t) => t.href === recentHref) || null,
    [recentHref]
  );

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return TOOLS.filter((tool) => {
      const catMatch =
        selectedCategory === "All" || tool.category === selectedCategory;
      const queryMatch =
        !q ||
        tool.title.toLowerCase().includes(q) ||
        tool.summary.toLowerCase().includes(q) ||
        tool.category.toLowerCase().includes(q) ||
        tool.capabilities.some((c) => c.toLowerCase().includes(q));
      return catMatch && queryMatch;
    });
  }, [selectedCategory, searchQuery]);

  function getCategoryCount(cat: CategoryKey) {
    if (cat === "All") return TOOLS.length;
    return TOOLS.filter((t) => t.category === cat).length;
  }

  return (
    <div className="min-h-screen bg-neutral-100/70 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100 flex flex-col transition-colors">
      {/* Top Command Header */}
      <header className="sticky top-0 z-30 h-14 border-b border-neutral-200 dark:border-neutral-800 bg-white/90 dark:bg-neutral-900/90 backdrop-blur-md px-3 sm:px-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen((v) => !v)}
            className="lg:hidden rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 px-2.5 py-1.5 text-xs font-medium"
          >
            {mobileDrawerOpen ? "✕" : "☰"}
          </button>

          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            title="Toggle sidebar width"
            className="hidden lg:inline-flex items-center justify-center rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-100/80 dark:bg-neutral-800/70 hover:bg-neutral-200/80 dark:hover:bg-neutral-800 h-8 w-8 text-xs"
          >
            {sidebarCollapsed ? "⇥" : "⇤"}
          </button>

          <Link href="/" className="flex items-center">
            <PrinkxKitLogo showSubtitle />
          </Link>
        </div>

        {/* Search Bar */}
        <div className="flex-1 max-w-md relative">
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search PrinkxKit tools... (press /)"
            className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950 px-3.5 py-1.5 pr-14 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
            >
              Clear
            </button>
          ) : (
            <span className="hidden sm:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-neutral-300 dark:border-neutral-700 px-1.5 py-0.5 text-[10px] font-mono text-neutral-400">
              /
            </span>
          )}
        </div>

        {/* Quick Primary Action + Auth */}
        <div className="flex items-center gap-2">
          {user ? (
            <button
              type="button"
              onClick={() => {
                setStoredUser(null);
                setUser(null);
              }}
              title="Sign out"
              className="rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 px-3 py-1.5 text-xs font-medium transition"
            >
              {user.name} · Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 px-3 py-1.5 text-xs font-medium transition"
            >
              Sign In
            </button>
          )}

          <Link
            href="/pdf-tools"
            onClick={() => recordToolOpen("/pdf-tools")}
            className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 text-xs font-semibold transition shadow-xs"
          >
            PDF Studio
          </Link>
        </div>
      </header>

      {/* Main Split Shell: Side Options + Canvas */}
      <div className="flex-1 flex min-h-0">
        {/* Left Navigation & Filter Sidebar */}
        <aside
          className={`${
            mobileDrawerOpen
              ? "fixed inset-y-14 left-0 z-20 w-72 shadow-xl"
              : "hidden"
          } lg:block ${
            sidebarCollapsed ? "lg:w-20" : "lg:w-64"
          } shrink-0 border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/80 p-3 space-y-6 transition-all overflow-y-auto`}
        >
          {/* All Pages Navigation */}
          <div className="space-y-1">
            {!sidebarCollapsed && (
              <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                PrinkxKit Tools
              </div>
            )}
            {TOOLS.map((tool) => {
              const active = pathname === tool.href;
              return (
                <Link
                  key={tool.id}
                  href={tool.href}
                  onClick={() => {
                    recordToolOpen(tool.href);
                    setMobileDrawerOpen(false);
                  }}
                  title={tool.title}
                  className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium transition ${
                    active
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800/80"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      active ? "bg-white" : tool.accentDot
                    }`}
                  />
                  {!sidebarCollapsed && (
                    <span className="truncate flex-1">{tool.navName}</span>
                  )}
                </Link>
              );
            })}
          </div>

          {/* Categories */}
          {!sidebarCollapsed && (
            <div className="space-y-1 pt-2 border-t border-neutral-200/80 dark:border-neutral-800">
              <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                Categories
              </div>
              {CATEGORIES.map((cat) => {
                const isSelected = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat);
                      setMobileDrawerOpen(false);
                    }}
                    className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium transition ${
                      isSelected
                        ? "bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900"
                        : "text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800/70"
                    }`}
                  >
                    <span>{cat}</span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono ${
                        isSelected
                          ? "bg-white/20 dark:bg-black/10"
                          : "bg-neutral-200/70 dark:bg-neutral-800"
                      }`}
                    >
                      {getCategoryCount(cat)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Last Visited Quick Card */}
          {!sidebarCollapsed && recentTool && (
            <div className="pt-2 border-t border-neutral-200/80 dark:border-neutral-800">
              <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950/70 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                    Recent Session
                  </span>
                  <span
                    className={`h-2 w-2 rounded-full ${recentTool.accentDot}`}
                  />
                </div>
                <div className="text-xs font-semibold truncate">
                  {recentTool.title}
                </div>
                <Link
                  href={recentTool.href}
                  onClick={() => recordToolOpen(recentTool.href)}
                  className="block text-center w-full rounded-lg bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white dark:text-neutral-900 text-[11px] font-semibold py-1.5 transition"
                >
                  Resume Tool →
                </Link>
              </div>
            </div>
          )}
        </aside>

        {/* Main Studio Workspace */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 overflow-y-auto">
          {/* Hero Command Banner + Featured Tool */}
          <section className="grid grid-cols-1 xl:grid-cols-[1.45fr_1fr] gap-4">
            <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 sm:p-6 flex flex-col justify-between shadow-xs">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <PrinkxKitLogo />
                  <div className="inline-flex items-center gap-2 rounded-full border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 px-3 py-1 text-[11px] font-medium text-neutral-600 dark:text-neutral-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    <span>Auto System Theme</span>
                  </div>
                </div>

                <h1 className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight">
                  PrinkxKit — Precision Tools for PDFs, Images & Daily Work
                </h1>

                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-neutral-600 dark:text-neutral-400 max-w-2xl">
                  Switch between dedicated workspaces from the sidebar or launch any
                  tool below. Every utility runs directly in your browser and
                  adapts automatically to your system light or dark theme.
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-neutral-200/80 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/pdf-tools"
                    onClick={() => recordToolOpen("/pdf-tools")}
                    className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-xs font-semibold transition"
                  >
                    Launch PDF Studio
                  </Link>
                  <Link
                    href="/images-to-pdf"
                    onClick={() => recordToolOpen("/images-to-pdf")}
                    className="rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 px-4 py-2 text-xs font-medium transition"
                  >
                    Images → PDF
                  </Link>
                  <Link
                    href="/text-toolkit"
                    onClick={() => recordToolOpen("/text-toolkit")}
                    className="rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 px-4 py-2 text-xs font-medium transition"
                  >
                    Text Toolkit
                  </Link>
                </div>

                <div className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                  {TOOLS.length} Active Modules
                </div>
              </div>
            </div>

            {/* Featured Flagship Card */}
            <div className="rounded-2xl border border-blue-500/30 dark:border-blue-400/30 bg-gradient-to-br from-blue-50/70 via-white to-neutral-50 dark:from-blue-950/30 dark:via-neutral-900 dark:to-neutral-900 p-5 sm:p-6 flex flex-col justify-between shadow-xs">
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-blue-600/10 dark:bg-blue-400/15 text-blue-700 dark:text-blue-300 px-2.5 py-1 text-[11px] font-semibold">
                    Spotlight · Phase 2 Ready
                  </span>
                  <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
                    /pdf-tools
                  </span>
                </div>

                <h2 className="mt-3 text-lg sm:text-xl font-bold tracking-tight">
                  PDF Reader & Page Studio
                </h2>

                <p className="mt-1.5 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                  Complete page management with zoom, thumbnail strip, rotation,
                  reordering, PDF merging, Undo/Redo history, watermarks, page
                  numbering, and page notes.
                </p>

                <div className="mt-4 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white/80 dark:bg-neutral-950/60 p-2.5">
                    <div className="font-semibold">Page Control</div>
                    <div className="text-neutral-500 dark:text-neutral-400 text-[10px]">
                      Rotate, order, merge & delete
                    </div>
                  </div>
                  <div className="rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white/80 dark:bg-neutral-950/60 p-2.5">
                    <div className="font-semibold">Markups & Export</div>
                    <div className="text-neutral-500 dark:text-neutral-400 text-[10px]">
                      Watermark, numbering & notes
                    </div>
                  </div>
                </div>
              </div>

              <Link
                href="/pdf-tools"
                onClick={() => recordToolOpen("/pdf-tools")}
                className="mt-4 inline-flex items-center justify-center w-full rounded-xl bg-blue-600 hover:bg-blue-700 text-white py-2.5 text-xs font-semibold transition"
              >
                Open PDF Reader & Studio →
              </Link>
            </div>
          </section>

          {/* Pinned Tools Bar */}
          {pinnedTools.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                  Pinned Quick Access
                </h2>
                <span className="text-[11px] text-neutral-400">
                  {pinnedTools.length} pinned
                </span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {pinnedTools.map((pt) => (
                  <div
                    key={pt.id}
                    className="inline-flex items-center gap-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-2 text-xs shadow-2xs"
                  >
                    <span className={`h-2 w-2 rounded-full ${pt.accentDot}`} />
                    <Link
                      href={pt.href}
                      onClick={() => recordToolOpen(pt.href)}
                      className="font-semibold hover:text-blue-600 dark:hover:text-blue-400 transition"
                    >
                      {pt.title}
                    </Link>
                    <button
                      type="button"
                      onClick={() => togglePin(pt.id)}
                      title="Unpin tool"
                      className="text-[11px] text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 pl-1"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Section Header + Active Filter Controls */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-bold tracking-tight">
                  {selectedCategory === "All"
                    ? "All PrinkxKit Workspaces"
                    : `${selectedCategory} Workspaces`}
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Showing {filteredTools.length} of {TOOLS.length} tools
                </p>
              </div>

              {(selectedCategory !== "All" || searchQuery.trim() !== "") && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory("All");
                    setSearchQuery("");
                  }}
                  className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3 py-1.5 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                >
                  Reset Filters
                </button>
              )}
            </div>

            {filteredTools.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 p-10 text-center space-y-2">
                <p className="text-sm font-semibold">No matching tool found</p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Try another search keyword or switch back to All categories.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredTools.map((tool) => {
                  const isPinned = pinnedIds.includes(tool.id);
                  return (
                    <div
                      key={tool.id}
                      className="group rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-blue-500/70 dark:hover:border-blue-400/70 p-5 flex flex-col justify-between transition shadow-xs"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`h-2.5 w-2.5 rounded-full ${tool.accentDot}`}
                            />
                            <span className="rounded-md bg-neutral-100 dark:bg-neutral-800 px-2.5 py-0.5 text-[11px] font-medium text-neutral-700 dark:text-neutral-300">
                              {tool.badge}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => togglePin(tool.id)}
                            className={`rounded-lg border px-2 py-0.5 text-[11px] font-medium transition ${
                              isPinned
                                ? "border-blue-500/40 bg-blue-500/10 text-blue-600 dark:text-blue-400"
                                : "border-neutral-200 dark:border-neutral-800 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                            }`}
                          >
                            {isPinned ? "Pinned" : "Pin"}
                          </button>
                        </div>

                        <Link
                          href={tool.href}
                          onClick={() => recordToolOpen(tool.href)}
                          className="block mt-3.5"
                        >
                          <h3 className="text-base font-bold tracking-tight group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                            {tool.title}
                          </h3>
                        </Link>

                        <p className="mt-1.5 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                          {tool.summary}
                        </p>

                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {tool.capabilities.map((cap) => (
                            <span
                              key={cap}
                              className="rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 px-2 py-0.5 text-[10px] font-medium text-neutral-600 dark:text-neutral-400"
                            >
                              {cap}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="mt-5 pt-3.5 border-t border-neutral-200/80 dark:border-neutral-800 flex items-center justify-between">
                        <span className="text-[11px] font-mono text-neutral-400">
                          {tool.href}
                        </span>
                        <Link
                          href={tool.href}
                          onClick={() => recordToolOpen(tool.href)}
                          className="rounded-lg bg-neutral-900 hover:bg-blue-600 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-blue-500 dark:hover:text-white text-white px-3 py-1.5 text-xs font-semibold transition"
                        >
                          Open →
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      </div>

      <AuthPromptModal
        open={authModalOpen}
        usageCount={usageCount}
        onCloseGuest={() => {
          snoozeSoftPrompt(usageCount, 4);
          setAuthModalOpen(false);
        }}
        onSignIn={(signedInUser) => {
          setStoredUser(signedInUser);
          setUser(signedInUser);
          setAuthModalOpen(false);
        }}
      />
    </div>
  );
}