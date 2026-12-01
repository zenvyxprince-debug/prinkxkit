"use client";

import React, { useState } from "react";
import PrinkxKitLogo from "@/components/PrinkxKitLogo";
import { supabase } from "@/lib/supabase";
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
  const [authTab, setAuthTab] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");

    const cleanEmail = email.trim();
    const cleanName = name.trim() || cleanEmail.split("@")[0] || "PrinkxKit User";

    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (!supabase) {
      setError(
        "Supabase keys are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local and Vercel."
      );
      return;
    }

    setLoading(true);
    try {
      if (authTab === "signup") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { full_name: cleanName },
          },
        });

        if (signUpError) {
          setError(signUpError.message);
          return;
        }

        if (data.user && data.session) {
          onSignIn({
            name:
              (data.user.user_metadata?.full_name as string) ||
              cleanName,
            email: data.user.email || cleanEmail,
            signedInAt: new Date().toISOString(),
          });
          return;
        }

        setNotice(
          "Account created! Check your email inbox if confirmation is enabled, then sign in."
        );
        setAuthTab("signin");
        return;
      }

      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      if (data.user) {
        onSignIn({
          name:
            (data.user.user_metadata?.full_name as string) ||
            data.user.email?.split("@")[0] ||
            cleanName,
          email: data.user.email || cleanEmail,
          signedInAt: new Date().toISOString(),
        });
      }
    } catch {
      setError("Network or authentication error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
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
            {authTab === "signin"
              ? "Sign in to PrinkxKit"
              : "Create your PrinkxKit account"}
          </h2>
          <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
            Continue as a guest anytime, or sign in with your account to keep
            your session active across reloads.
          </p>
        </div>

        {/* Sign In / Sign Up Switch */}
        <div className="grid grid-cols-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-950 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setAuthTab("signin");
              setError("");
              setNotice("");
            }}
            className={`rounded-lg py-1.5 transition ${
              authTab === "signin"
                ? "bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 shadow-2xs"
                : "text-neutral-600 dark:text-neutral-400"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthTab("signup");
              setError("");
              setNotice("");
            }}
            className={`rounded-lg py-1.5 transition ${
              authTab === "signup"
                ? "bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 shadow-2xs"
                : "text-neutral-600 dark:text-neutral-400"
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {authTab === "signup" && (
            <div>
              <label className="block font-medium mb-1">Your Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Display name"
                className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
          )}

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

          <div>
            <label className="block font-medium mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              required
              minLength={6}
              className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          {error && (
            <p className="text-[11px] font-medium text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          {notice && (
            <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-2.5 px-4 font-semibold transition"
          >
            {loading
              ? "Please wait..."
              : authTab === "signin"
              ? "Sign In"
              : "Create Account"}
          </button>
        </form>

        <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2 text-xs">
          <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
            Powered by Supabase Auth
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