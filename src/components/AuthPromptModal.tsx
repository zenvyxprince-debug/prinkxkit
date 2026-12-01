"use client";

import React, { useState } from "react";
import PrinkxKitLogo from "@/components/PrinkxKitLogo";
import type { PrinkxUser } from "@/lib/usageSession";

type AuthPromptModalProps = {
  open: boolean;
  usageCount: number;
  onCloseGuest: () => void;
  onSignIn: (user: PrinkxUser) => void;
};

export default function AuthPromptModal({
  open,
  usageCount,
  onCloseGuest,
  onSignIn,
}: AuthPromptModalProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  if (!open) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = email.trim();
    const cleanName = name.trim() || cleanEmail.split("@")[0] || "PrinkxKit User";

    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    setError("");
    onSignIn({
      name: cleanName,
      email: cleanEmail,
      signedInAt: new Date().toISOString(),
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prinkx-auth-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <PrinkxKitLogo />
          <button
            type="button"
            onClick={onCloseGuest}
            aria-label="Close modal"
            className="rounded-lg px-2 py-1 text-xs text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            ✕
          </button>
        </div>

        <div className="space-y-1.5">
          <span className="inline-block rounded-md bg-blue-600/10 dark:bg-blue-400/15 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300">
            {usageCount} tool actions used
          </span>
          <h2 id="prinkx-auth-title" className="text-lg font-bold tracking-tight">
            Save your PrinkxKit workspace
          </h2>
          <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
            You can keep using all tools as a guest, or sign in to keep your
            pinned tools, recent sessions, and QR history organized with your
            account.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium mb-1">Your Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Optional display name"
              className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          <div>
            <label className="block font-medium mb-1">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          {error && (
            <p className="text-[11px] font-medium text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 text-white py-2.5 px-4 font-semibold transition"
          >
            Sign In to PrinkxKit
          </button>
        </form>

        <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2 text-xs">
          <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
            No forced paywall or lock
          </span>
          <button
            type="button"
            onClick={onCloseGuest}
            className="rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 px-3 py-1.5 font-medium transition"
          >
            Continue as Guest
          </button>
        </div>
      </div>
    </div>
  );
}