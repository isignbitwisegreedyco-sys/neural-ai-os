import React, { useState } from "react";
import { ArrowRight, X } from "lucide-react";

export default function AuthModal({ initialMode = "signup", onClose, onAuthenticate }) {
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [targetRole, setTargetRole] = useState("Any Role");
  const [targetLocation, setTargetLocation] = useState("Worldwide / Remote");

  const handleSubmit = (e) => {
    e.preventDefault();
    onAuthenticate({
      name: name.trim() || (email ? email.split("@")[0] : "Guest User"),
      email: email.trim(),
      target_role: targetRole.trim() || "Any Role",
      target_location: targetLocation.trim() || "Worldwide / Remote",
    });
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
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight pt-1">
              {mode === "signup" ? "Create your free account" : "Welcome back"}
            </h2>
            <p className="text-xs text-stone-500">
              {mode === "signup"
                ? "Set up your global job hunt in 10 seconds—any role, anywhere."
                : "Sign in to continue tracking hidden jobs, applications, and referrals."}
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
            onClick={() => setMode("signup")}
            className={`py-2 rounded-lg transition ${
              mode === "signup" ? "bg-white text-[#111111] shadow-xs" : "text-stone-500"
            }`}
          >
            Sign up
          </button>
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`py-2 rounded-lg transition ${
              mode === "login" ? "bg-white text-[#111111] shadow-xs" : "text-stone-500"
            }`}
          >
            Log in
          </button>
        </div>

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
                  placeholder="Any Role"
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700">Location</label>
                <input
                  type="text"
                  value={targetLocation}
                  onChange={(e) => setTargetLocation(e.target.value)}
                  placeholder="Worldwide / Remote"
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none text-xs"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#111111] hover:bg-stone-800 text-white font-semibold text-sm transition shadow-sm"
          >
            {mode === "signup" ? "Start hunting jobs" : "Log in to workspace"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="pt-2 border-t border-stone-100 text-center">
          <button
            type="button"
            onClick={() =>
              onAuthenticate({
                name: "Guest",
                email: "",
                target_role: "Any Role",
                target_location: "Worldwide / Remote",
              })
            }
            className="text-xs font-semibold text-stone-500 hover:text-[#111111] transition"
          >
            Continue instantly as Guest →
          </button>
        </div>
      </div>
    </div>
  );
}
