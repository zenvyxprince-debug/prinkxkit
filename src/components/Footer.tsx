import React from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200/80 bg-white/60 dark:border-slate-800/80 dark:bg-slate-950/60">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <span>
            <strong>Zero Server Uploads:</strong> All files are processed 100%
            locally inside your browser.
          </span>
        </div>

        <div className="flex items-center gap-4">
          <Link href="/" className="hover:text-slate-900 dark:hover:text-white">
            All Tools
          </Link>
          <Link
            href="/image-compressor"
            className="hover:text-slate-900 dark:hover:text-white"
          >
            Image KB
          </Link>
          <Link
            href="/pdf-tools"
            className="hover:text-slate-900 dark:hover:text-white"
          >
            PDF Suite
          </Link>
        </div>
      </div>
    </footer>
  );
}