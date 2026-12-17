import React, { useState } from "react";
import { AlertCircle, ArrowRight, CheckCircle2, X } from "lucide-react";
import { isSupabaseConfigured, signInWithEmail, signUpWithEmail } from "../lib/supabase";

export default function AuthModal({ initialMode = "signup", onClose, onAuthenticate }) {
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [targetRole, setTargetRole] = useState("Any suitable role");
  const [targetLocation, setTargetLocation] = useState("India & Worldwide / Remote");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");

    if (!isSupabaseConfigured) {
      setErrorMsg(
        "Supabase Auth is not configured in frontend/.env (missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY). Add your Supabase project keys to sign in with cloud persistence."
      );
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
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-3xl border border-stone-200 shadow-2xl p-6 sm:p-7 space-y-5 fade-up"
      >
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-[#111111] text-white flex items-center justify-center font-bold text-xs">
                N
              </div>
              <span className="font-bold text-sm">NeuralJobs</span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                {isSupabaseConfigured ? "Supabase Auth" : "Local Dev Mode"}
              </span>
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight pt-1">
              {mode === "signup" ? "Create your cloud account" : "Welcome back"}
            </h2>
            <p className="text-xs text-stone-500">
              {mode === "signup"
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

        {/* Mode Switcher */}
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
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#111111] hover:bg-stone-800 disabled:opacity-50 text-white font-semibold text-sm transition shadow-sm"
          >
            {submitting
              ? "Authenticating..."
              : mode === "signup"
              ? "Create cloud account"
              : "Log in with Supabase"}
            <ArrowRight className="h-4 w-4" />
          </button>

          {!isSupabaseConfigured && (
            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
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
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition shadow-xs"
              >
                Launch Instant Free Workspace (No Sign-Up · Saves in Browser)
              </button>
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
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-800 font-semibold text-xs transition"
              >
                Connect Local FastAPI Backend (localhost:8000)
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
