import React, { useEffect, useState } from "react";
import BrandLogo from "./BrandLogo";
import { AlertCircle, ArrowRight, CheckCircle2, Sparkles, X } from "lucide-react";
import {
  ensureSupabaseReady,
  getIsSupabaseConfigured,
  signInWithEmail,
  signUpWithEmail,
} from "../lib/supabase";

export default function AuthModal({ initialMode = "signup", supabaseReady, onClose, onAuthenticate }) {
  const [mode, setMode] = useState(initialMode);
  const [cloudReady, setCloudReady] = useState(
    supabaseReady !== undefined ? Boolean(supabaseReady) : getIsSupabaseConfigured()
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [targetRole, setTargetRole] = useState("Software Engineer");
  const [targetLocation, setTargetLocation] = useState("India & Worldwide / Remote");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  useEffect(() => {
    if (supabaseReady) {
      setCloudReady(true);
      return;
    }
    ensureSupabaseReady().then(({ configured }) => {
      if (configured) setCloudReady(true);
    });
  }, [supabaseReady]);

  const handleLaunchBrowser = async (e) => {
    e?.preventDefault();
    setErrorMsg("");
    setSubmitting(true);
    try {
      await onAuthenticate({
        id: "browser-guest",
        name: name.trim() || "Guest Builder",
        email: email.trim(),
        authProvider: "browser",
        target_role: targetRole.trim() || "Software Engineer",
        target_location: targetLocation.trim() || "India & Worldwide / Remote",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");

    if (!cloudReady) {
      await handleLaunchBrowser();
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "signup") {
        const data = await signUpWithEmail({
          email: email.trim(),
          password,
          name: name.trim() || email.trim().split("@")[0],
          targetRole: targetRole.trim() || "Any suitable role",
          targetLocation: targetLocation.trim() || "Any location",
        });
        if (!data.session) {
          setInfoMsg("Check your inbox to confirm your email address, then log in.");
          setMode("login");
          return;
        }
        await onAuthenticate({
          id: data.user.id,
          name: name.trim() || data.user.email?.split("@")[0] || "Account",
          email: data.user.email || email.trim(),
          accessToken: data.session.access_token,
          authProvider: "supabase",
          target_role: targetRole.trim() || "Any suitable role",
          target_location: targetLocation.trim() || "Any location",
        });
      } else {
        const data = await signInWithEmail({ email: email.trim(), password });
        const meta = data.user?.user_metadata || {};
        await onAuthenticate({
          id: data.user.id,
          name: meta.full_name || data.user.email?.split("@")[0] || "Account",
          email: data.user.email || email.trim(),
          accessToken: data.session.access_token,
          authProvider: "supabase",
          target_role: meta.target_role || "Any suitable role",
          target_location: meta.target_location || "Any location",
        });
      }
    } catch (err) {
      setErrorMsg(err?.message || "Authentication failed. Please check your credentials.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-7 space-y-5 fade-up"
      >
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2">
              <BrandLogo size="sm" animated />
              <span className="font-extrabold text-sm text-[#0F172A]">NeuralJobs</span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                {cloudReady ? "Cloud + Express Pass" : "Zero-Cost Free Mode"}
              </span>
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight pt-1">
              {!cloudReady
                ? "Start free in seconds"
                : mode === "signup"
                ? "Create your cloud account"
                : "Welcome back"}
            </h2>
            <p className="text-xs text-stone-500">
              {!cloudReady
                ? "No sign-up or password required on this public site. Your workspace saves privately in your browser at zero cost."
                : mode === "signup"
                ? "Sign up with Supabase Auth to sync your profile, chat, memory, jobs, and knowledge across devices."
                : "Sign in to load your cloud-persisted workspace and durable agent runs."}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher (only shown when cloud auth is configured) */}
        {cloudReady && (
          <div className="grid grid-cols-2 p-1 rounded-xl bg-stone-100 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setErrorMsg("");
              }}
              className={`py-2 rounded-lg transition ${
                mode === "signup" ? "bg-white text-[#111111] shadow-xs" : "text-stone-500"
              }`}
            >
              Sign up
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setErrorMsg("");
              }}
              className={`py-2 rounded-lg transition ${
                mode === "login" ? "bg-white text-[#111111] shadow-xs" : "text-stone-500"
              }`}
            >
              Log in
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {infoMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        {!cloudReady ? (
          <form onSubmit={handleLaunchBrowser} className="space-y-3.5 text-sm">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-700">Your name (optional)</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Morgan"
                className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-700">Email for apply drafts (optional)</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700">Target role</label>
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="Software Engineer"
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700">Location</label>
                <input
                  type="text"
                  value={targetLocation}
                  onChange={(e) => setTargetLocation(e.target.value)}
                  placeholder="India & Worldwide / Remote"
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-sm transition shadow-sm"
            >
              <Sparkles className="h-4 w-4" />
              {submitting ? "Opening workspace..." : "Launch Free Workspace (No Sign-Up)"}
              <ArrowRight className="h-4 w-4" />
            </button>

            {typeof window !== "undefined" &&
              (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={async () => {
                    setErrorMsg("");
                    setSubmitting(true);
                    try {
                      await onAuthenticate({
                        id: "local-workspace",
                        name: name.trim() || "Local Workspace",
                        email: email.trim(),
                        authProvider: "local",
                        target_role: targetRole.trim() || "Any suitable role",
                        target_location: targetLocation.trim() || "India & Worldwide / Remote",
                      });
                    } catch (err) {
                      setErrorMsg(err?.message || "Local FastAPI backend is not reachable.");
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 font-semibold text-xs transition"
                >
                  Connect Local FastAPI Backend (localhost:8000)
                </button>
              )}

            <details className="text-[11px] text-stone-500 bg-stone-50 rounded-xl px-3 py-2 border border-stone-200/70">
              <summary className="cursor-pointer font-semibold text-stone-600">
                Want cross-device cloud sync?
              </summary>
              <p className="mt-1.5 leading-relaxed">
                This GitHub Pages build runs in zero-cost browser mode (no server or sign-in keys required). If you
                self-host with Vercel + Supabase, add <code>VITE_SUPABASE_URL</code> and{" "}
                <code>VITE_SUPABASE_ANON_KEY</code> to enable account sync.
              </p>
            </details>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
            {mode === "signup" && (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700">Full name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Morgan"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none text-sm"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-700">Email address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-700">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none text-sm"
              />
            </div>

            {mode === "signup" && (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-stone-700">Target role</label>
                  <input
                    type="text"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="Any suitable role"
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-stone-700">Location</label>
                  <input
                    type="text"
                    value={targetLocation}
                    onChange={(e) => setTargetLocation(e.target.value)}
                    placeholder="India & Worldwide / Remote"
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none text-xs"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="cta-shimmer w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-[#0F172A] to-[#1E1B4B] hover:from-[#1E293B] hover:to-[#312E81] disabled:opacity-50 text-white font-semibold text-sm transition shadow-sm"
            >
              {submitting
                ? "Authenticating..."
                : mode === "signup"
                ? "Create cloud account"
                : "Log in with Supabase"}
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={handleLaunchBrowser}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-800 font-semibold text-xs transition"
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
              Continue instantly without an account (Free Workspace)
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
