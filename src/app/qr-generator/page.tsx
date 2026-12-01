"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import PrinkxKitLogo from "@/components/PrinkxKitLogo";

type PresetMode = "custom" | "wifi" | "upi";
type ErrorLevel = "L" | "M" | "Q" | "H";

type HistoryEntry = {
  id: string;
  label: string;
  payload: string;
  createdAt: string;
};

export default function QrGeneratorPage() {
  const [mode, setMode] = useState<PresetMode>("custom");

  // Custom / URL / Text input
  const [customText, setCustomText] = useState<string>("https://prinkxkit.app");

  // Wi-Fi preset fields
  const [wifiSsid, setWifiSsid] = useState<string>("");
  const [wifiPassword, setWifiPassword] = useState<string>("");
  const [wifiEncryption, setWifiEncryption] = useState<"WPA" | "WEP" | "nopass">("WPA");
  const [wifiHidden, setWifiHidden] = useState<boolean>(false);

  // UPI preset fields
  const [upiId, setUpiId] = useState<string>("");
  const [upiName, setUpiName] = useState<string>("");
  const [upiAmount, setUpiAmount] = useState<string>("");

  // QR styling options
  const [size, setSize] = useState<number>(280);
  const [margin, setMargin] = useState<number>(2);
  const [errorLevel, setErrorLevel] = useState<ErrorLevel>("M");
  const [darkColor, setDarkColor] = useState<string>("#0f172a");
  const [lightColor, setLightColor] = useState<string>("#ffffff");

  // Output & history
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("prinkxkit_qr_history");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setHistory(parsed.slice(0, 8));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const payload = useMemo(() => {
    if (mode === "custom") {
      return customText.trim();
    }
    if (mode === "wifi") {
      const ssid = wifiSsid.trim();
      if (!ssid) return "";
      const pass = wifiPassword.replace(/([\\;,:"])/g, "\\$1");
      const escSsid = ssid.replace(/([\\;,:"])/g, "\\$1");
      return `WIFI:T:${wifiEncryption};S:${escSsid};P:${pass};H:${wifiHidden ? "true" : "false"};;`;
    }
    if (mode === "upi") {
      const pa = upiId.trim();
      if (!pa) return "";
      const params = new URLSearchParams();
      params.set("pa", pa);
      if (upiName.trim()) params.set("pn", upiName.trim());
      if (upiAmount.trim() && !Number.isNaN(Number(upiAmount))) {
        params.set("am", Number(upiAmount).toFixed(2));
      }
      params.set("cu", "INR");
      return `upi://pay?${params.toString()}`;
    }
    return "";
  }, [mode, customText, wifiSsid, wifiPassword, wifiEncryption, wifiHidden, upiId, upiName, upiAmount]);

  useEffect(() => {
    let active = true;

    async function generate() {
      if (!payload) {
        if (active) {
          setQrDataUrl("");
          setErrorMsg("Enter text, a link, or preset details to generate a QR code.");
        }
        return;
      }

      try {
        const url = await QRCode.toDataURL(payload, {
          width: size,
          margin,
          errorCorrectionLevel: errorLevel,
          color: {
            dark: darkColor,
            light: lightColor,
          },
        });
        if (active) {
          setQrDataUrl(url);
          setErrorMsg("");
        }
      } catch (err) {
        console.error(err);
        if (active) {
          setQrDataUrl("");
          setErrorMsg("Could not generate QR code for this input.");
        }
      }
    }

    generate();
    return () => {
      active = false;
    };
  }, [payload, size, margin, errorLevel, darkColor, lightColor]);

  function saveToHistory(currentPayload: string) {
    if (!currentPayload) return;
    const label =
      mode === "wifi"
        ? `Wi-Fi: ${wifiSsid || "Network"}`
        : mode === "upi"
        ? `UPI: ${upiId || "Payment"}`
        : currentPayload.slice(0, 36);

    const entry: HistoryEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      payload: currentPayload,
      createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setHistory((prev) => {
      const deduped = prev.filter((item) => item.payload !== currentPayload);
      const next = [entry, ...deduped].slice(0, 8);
      try {
        window.localStorage.setItem("prinkxkit_qr_history", JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  function handleDownloadPng() {
    if (!qrDataUrl || !payload) return;
    saveToHistory(payload);
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `prinkxkit-qr-${Date.now()}.png`;
    link.click();
  }

  async function handleCopyPayload() {
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(payload);
      saveToHistory(payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  }

  return (
    <div className="min-h-screen bg-neutral-100/70 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100 flex flex-col transition-colors">
      {/* Top Header */}
      <header className="sticky top-0 z-20 h-14 border-b border-neutral-200 dark:border-neutral-800 bg-white/90 dark:bg-neutral-900/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/">
            <PrinkxKitLogo />
          </Link>
          <span className="text-neutral-300 dark:text-neutral-700">/</span>
          <span className="text-xs sm:text-sm font-semibold">QR Generator</span>
        </div>

        <Link
          href="/"
          className="rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 px-3 py-1.5 text-xs font-medium transition"
        >
          ← All Tools
        </Link>
      </header>

      {/* Main Split Studio */}
      <main className="flex-1 mx-auto w-full max-w-6xl p-4 sm:p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-[1.2fr_0.9fr] gap-6">
        {/* Left: Inputs & Customization */}
        <section className="space-y-5">
          {/* Preset Switcher */}
          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-lg font-bold tracking-tight">
                  Create QR Code
                </h1>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Generated locally in your browser with automatic system theme support
                </p>
              </div>

              <div className="inline-flex rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-950 p-1 text-xs">
                {(
                  [
                    { id: "custom", label: "Text / URL" },
                    { id: "wifi", label: "Wi-Fi" },
                    { id: "upi", label: "UPI" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMode(tab.id)}
                    className={`rounded-lg px-3 py-1.5 font-medium transition ${
                      mode === tab.id
                        ? "bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 shadow-2xs"
                        : "text-neutral-600 dark:text-neutral-400"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {mode === "custom" && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium">
                  Website URL or Text
                </label>
                <textarea
                  rows={3}
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  placeholder="https://example.com or any text note..."
                  className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950 p-3 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
            )}

            {mode === "wifi" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-medium mb-1">Network Name (SSID)</label>
                  <input
                    type="text"
                    value={wifiSsid}
                    onChange={(e) => setWifiSsid(e.target.value)}
                    placeholder="MyHomeWiFi"
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Password</label>
                  <input
                    type="text"
                    value={wifiPassword}
                    onChange={(e) => setWifiPassword(e.target.value)}
                    placeholder="Enter Wi-Fi password"
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Security</label>
                  <select
                    value={wifiEncryption}
                    onChange={(e) =>
                      setWifiEncryption(e.target.value as "WPA" | "WEP" | "nopass")
                    }
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950 px-3 py-2"
                  >
                    <option value="WPA">WPA / WPA2</option>
                    <option value="WEP">WEP</option>
                    <option value="nopass">No Password</option>
                  </select>
                </div>
                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={wifiHidden}
                      onChange={(e) => setWifiHidden(e.target.checked)}
                    />
                    <span>Hidden Network</span>
                  </label>
                </div>
              </div>
            )}

            {mode === "upi" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-medium mb-1">UPI ID</label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="name@upi"
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Payee Name</label>
                  <input
                    type="text"
                    value={upiName}
                    onChange={(e) => setUpiName(e.target.value)}
                    placeholder="Optional name"
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Amount (INR)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={upiAmount}
                    onChange={(e) => setUpiAmount(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950 px-3 py-2"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Style Controls */}
          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 space-y-4 shadow-xs text-xs">
            <h2 className="text-sm font-bold">Appearance & Precision</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-neutral-600 dark:text-neutral-400">Size</span>
                  <span className="font-mono">{size}px</span>
                </div>
                <input
                  type="range"
                  min={160}
                  max={512}
                  step={16}
                  value={size}
                  onChange={(e) => setSize(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-neutral-600 dark:text-neutral-400">Quiet Margin</span>
                  <span className="font-mono">{margin}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={6}
                  step={1}
                  value={margin}
                  onChange={(e) => setMargin(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-neutral-600 dark:text-neutral-400 mb-1">
                  Error Correction
                </label>
                <select
                  value={errorLevel}
                  onChange={(e) => setErrorLevel(e.target.value as ErrorLevel)}
                  className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950 px-3 py-2"
                >
                  <option value="L">L — Low (7%)</option>
                  <option value="M">M — Medium (15%)</option>
                  <option value="Q">Q — Quartile (25%)</option>
                  <option value="H">H — High (30%)</option>
                </select>
              </div>

              <div>
                <label className="block text-neutral-600 dark:text-neutral-400 mb-1">
                  QR Dots Color
                </label>
                <div className="flex items-center gap-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950 px-2.5 py-1.5">
                  <input
                    type="color"
                    value={darkColor}
                    onChange={(e) => setDarkColor(e.target.value)}
                    className="h-6 w-7 cursor-pointer border-0 bg-transparent"
                  />
                  <span className="font-mono text-[11px]">{darkColor}</span>
                </div>
              </div>

              <div>
                <label className="block text-neutral-600 dark:text-neutral-400 mb-1">
                  Background Color
                </label>
                <div className="flex items-center gap-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950 px-2.5 py-1.5">
                  <input
                    type="color"
                    value={lightColor}
                    onChange={(e) => setLightColor(e.target.value)}
                    className="h-6 w-7 cursor-pointer border-0 bg-transparent"
                  />
                  <span className="font-mono text-[11px]">{lightColor}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Local History */}
          {history.length > 0 && (
            <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 space-y-2.5 shadow-xs text-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">Recent QR Items</h2>
                <button
                  type="button"
                  onClick={() => {
                    setHistory([]);
                    try {
                      window.localStorage.removeItem("prinkxkit_qr_history");
                    } catch {
                      // Ignore
                    }
                  }}
                  className="text-[11px] text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                >
                  Clear
                </button>
              </div>
              <div className="space-y-1.5">
                {history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMode("custom");
                      setCustomText(item.payload);
                    }}
                    className="w-full flex items-center justify-between gap-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 hover:border-blue-500/50 px-3 py-2 text-left transition"
                  >
                    <span className="truncate font-medium">{item.label}</span>
                    <span className="text-[10px] font-mono text-neutral-400 shrink-0">
                      {item.createdAt}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Right: Live Preview & Export */}
        <section className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 sm:p-6 flex flex-col items-center justify-between gap-5 shadow-xs">
          <div className="w-full flex items-center justify-between text-xs">
            <span className="font-bold text-sm">Live Preview</span>
            <span className="font-mono text-neutral-400">
              {size}×{size} · {errorLevel}
            </span>
          </div>

          <div className="flex-1 w-full flex items-center justify-center rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950/70 p-6 min-h-[280px]">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="Generated QR code"
                className="max-w-full h-auto rounded-xl shadow-sm"
              />
            ) : (
              <p className="text-xs text-neutral-500 dark:text-neutral-400 text-center max-w-xs">
                {errorMsg || "Enter content on the left to see your QR code."}
              </p>
            )}
          </div>

          {payload && (
            <div className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 p-3 text-[11px] font-mono break-all text-neutral-600 dark:text-neutral-300">
              {payload}
            </div>
          )}

          <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={!qrDataUrl}
              className="rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white py-2.5 px-4 font-semibold transition"
            >
              Download PNG
            </button>
            <button
              type="button"
              onClick={handleCopyPayload}
              disabled={!payload}
              className="rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 disabled:opacity-40 py-2.5 px-4 font-semibold transition"
            >
              {copied ? "Copied!" : "Copy Data"}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}