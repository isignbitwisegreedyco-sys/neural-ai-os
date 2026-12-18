import React, { useEffect, useState } from "react";
import BrandLogo from "./BrandLogo";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Chrome,
  Clock,
  ExternalLink,
  Github,
  Linkedin,
  Mail,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import {
  ensureSupabaseReady,
  fetchAuthProviderSettings,
  getIsSupabaseConfigured,
  getSupabaseProjectRef,
  signInWithEmail,
  signInWithMagicLink,
  signInWithOAuthProvider,
  signUpWithEmail,
} from "../lib/supabase";

const SOCIAL_PROVIDERS = [
  { id: "google", label: "Google", icon: Chrome, tint: "hover:border-rose-300 hover:bg-rose-50/50" },
  { id: "linkedin_oidc", label: "LinkedIn", icon: Linkedin, tint: "hover:border-sky-300 hover:bg-sky-50/50" },
  { id: "github", label: "GitHub", icon: Github, tint: "hover:border-slate-400 hover:bg-slate-100" },
  { id: "azure", label: "Microsoft", icon: Mail, tint: "hover:border-indigo-300 hover:bg-indigo-50/50" },
];

export default function AuthModal({
  initialMode = "signup",
  supabaseReady,
  rememberedAccounts = [],
  workspaceStats = { jobsCount: 0, orgsCount: 0, hasResume: false },
  onClose,
  onAuthenticate,
}) {
  const [mode, setMode] = useState(initialMode === "magic" ? "magic" : initialMode);
  const [cloudReady, setCloudReady] = useState(
    supabaseReady !== undefined ? Boolean(supabaseReady) : getIsSupabaseConfigured()
  );
  const [providerSettings, setProviderSettings] = useState(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [targetRole, setTargetRole] = useState("Software Engineer");
  const [targetLocation, setTargetLocation] = useState("India & Worldwide / Remote");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");
  const [setupHintProvider, setSetupHintProvider] = useState("");

  useEffect(() => {
    let active = true;
    const loadProviders = async () => {
      if (!supabaseReady) {
        const { configured } = await ensureSupabaseReady();
        if (active && configured) setCloudReady(true);
      } else if (active) {
        setCloudReady(true);
      }
      const ext = await fetchAuthProviderSettings();
      if (active && ext) setProviderSettings(ext);
    };
    loadProviders();
    return () => {
      active = false;
    };
  }, [supabaseReady]);

  const handleLaunchBrowser = async (e, presetAccount = null) => {
    e?.preventDefault();
    setErrorMsg("");
    setSubmitting(true);
    try {
      await onAuthenticate({
        id: "browser-guest",
        name: (presetAccount?.name || name.trim() || "Guest Builder"),
        email: (presetAccount?.email || email.trim()),
        authProvider: "browser",
        providerLabel: presetAccount?.providerLabel || "Free Workspace",
        target_role: (presetAccount?.target_role || targetRole.trim() || "Software Engineer"),
        target_location: targetLocation.trim() || "India & Worldwide / Remote",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSocialAuth = async (prov) => {
    setErrorMsg("");
    setInfoMsg("");
    setSetupHintProvider("");

    if (!cloudReady) {
      setErrorMsg("Cloud Auth is not enabled on this static host — launch Free Workspace or configure Supabase env keys.");
      return;
    }

    if (providerSettings && providerSettings[prov.id] === false) {
      setSetupHintProvider(prov.label);
      return;
    }

    setSubmitting(true);
    try {
      await signInWithOAuthProvider(prov.id);
    } catch (err) {
      const msg = err?.message || "";
      if (msg.toLowerCase().includes("not enabled") || msg.toLowerCase().includes("unsupported provider")) {
        setSetupHintProvider(prov.label);
      } else {
        setErrorMsg(msg || `Could not sign in with ${prov.label}.`);
      }
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");
    setSetupHintProvider("");

    if (!cloudReady) {
      await handleLaunchBrowser();
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "magic") {
        await signInWithMagicLink({ email: email.trim() });
        setInfoMsg(
          `Magic Sign-In link sent to ${email.trim()}! Click the link in your inbox — your saved profile, jobs & orgs will sync automatically.`
        );
        return;
      }

      if (mode === "signup") {
        const data = await signUpWithEmail({
          email: email.trim(),
          password,
          name: name.trim() || email.trim().split("@")[0],
          targetRole: targetRole.trim() || "Any suitable role",
          targetLocation: targetLocation.trim() || "Any location",
        });
        if (!data.session) {
          setInfoMsg("Confirmation email sent! Verify your inbox once and log in to sync your Express Pass.");
          setMode("login");
          return;
        }
        await onAuthenticate({
          id: data.user.id,
          name: name.trim() || data.user.email?.split("@")[0] || "Account",
          email: data.user.email || email.trim(),
          accessToken: data.session.access_token,
          authProvider: "supabase",
          providerLabel: "Cloud Email",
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
          providerLabel: "Cloud Email",
          target_role: meta.target_role || "Any suitable role",
          target_location: meta.target_location || "Any location",
        });
      }
    } catch (err) {
      setErrorMsg(err?.message || "Authentication failed. Please check your details.");
    } finally {
      setSubmitting(false);
    }
  };

  const projRef = getSupabaseProjectRef();
  const dashboardProvidersUrl = projRef
    ? `https://supabase.com/dashboard/project/${projRef}/auth/providers`
    : "https://supabase.com/dashboard";

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh] fade-up"
      >
        {/* Top Express Pass Identity Strip */}
        <div className="pass-foil px-5 sm:px-6 py-4 text-white flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2">
              <BrandLogo size="sm" animated />
              <span className="font-extrabold text-sm">NeuralJobs</span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 border border-emerald-400/35">
                {cloudReady ? "All-Account Sync Ready" : "Free Mode"}
              </span>
            </div>
            <h2 className="text-xl font-extrabold tracking-tight pt-0.5">
              {rememberedAccounts.length > 0
                ? `Welcome back, ${rememberedAccounts[0].name}`
                : "Sign in with any major account"}
            </h2>
            {(workspaceStats.jobsCount > 0 || workspaceStats.orgsCount > 0 || workspaceStats.hasResume) && (
              <p className="text-[11px] text-emerald-300 font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                Ready to sync: {workspaceStats.hasResume ? "Resume + " : ""}
                {workspaceStats.jobsCount} roles · {workspaceStats.orgsCount} orgs
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close Sign In"
            className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto">
          {/* Remembered Saved Account Cards */}
          {rememberedAccounts.length > 0 && (
            <div className="space-y-2">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Clock className="h-3 w-3" /> Remembered Accounts (1-Click Resume)
              </div>
              <div className="space-y-1.5">
                {rememberedAccounts.slice(0, 2).map((acc) => (
                  <button
                    key={acc.key}
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      if (acc.authProvider === "browser") {
                        handleLaunchBrowser(null, acc);
                      } else if (acc.email) {
                        setEmail(acc.email);
                        setName(acc.name);
                        setTargetRole(acc.target_role || "Software Engineer");
                        setMode("magic");
                        setInfoMsg(`Filled ${acc.email} — send a 1-Click Magic Link or sign in with password below.`);
                      }
                    }}
                    className="w-full p-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between gap-2.5 text-left transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="h-8 w-8 rounded-full bg-gradient-to-br from-[#0F172A] to-[#1E1B4B] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                        {(acc.name || "U").slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#0F172A] truncate flex items-center gap-1.5">
                          {acc.name}
                          <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 font-semibold">
                            {acc.providerLabel}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {acc.email || acc.target_role} · {acc.jobsCount || 0} roles saved
                        </div>
                      </div>
                    </div>
                    <UserCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Major Social / Work Accounts Grid */}
          {cloudReady && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                <span>Connect Major Accounts</span>
                <span className="text-emerald-700 font-bold">Auto-merges Express Pass</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {SOCIAL_PROVIDERS.map((prov) => {
                  const Icon = prov.icon;
                  const enabled = providerSettings ? Boolean(providerSettings[prov.id]) : true;
                  return (
                    <button
                      key={prov.id}
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSocialAuth(prov)}
                      className={`px-3 py-2.5 rounded-2xl border border-slate-200 bg-white ${prov.tint} flex items-center justify-between gap-2 text-xs font-bold text-[#0F172A] transition cursor-pointer`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Icon className="h-4 w-4" />
                        {prov.label}
                      </span>
                      <span
                        className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full ${
                          providerSettings === null
                            ? "bg-slate-100 text-slate-500"
                            : enabled
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {providerSettings === null ? "OAuth" : enabled ? "Live" : "Setup"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {setupHintProvider && (
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs space-y-1.5">
              <div className="font-bold">
                {setupHintProvider} OAuth isn&apos;t toggled ON in Supabase yet
              </div>
              <p className="text-[11px] leading-relaxed">
                Add your {setupHintProvider} Client ID/Secret once in Supabase Providers, or use{" "}
                <strong>1-Click Email Magic Link</strong> or <strong>Free Workspace</strong> right below right now!
              </p>
              <a
                href={dashboardProvidersUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:underline"
              >
                Enable in Supabase Auth Providers <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}

          {cloudReady && (
            <div className="grid grid-cols-3 p-1 rounded-xl bg-slate-100 text-[11px] font-bold">
              {[
                { id: "magic", label: "Magic Link" },
                { id: "signup", label: "Sign up" },
                { id: "login", label: "Password" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMode(m.id);
                    setErrorMsg("");
                    setInfoMsg("");
                  }}
                  className={`py-1.5 rounded-lg transition cursor-pointer ${
                    mode === m.id ? "bg-white text-[#0F172A] shadow-xs" : "text-slate-500"
                  }`}
                >
                  {m.label}
                </button>
              ))}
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
            <form onSubmit={handleLaunchBrowser} className="space-y-3 text-sm">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Your name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Morgan"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0F172A] focus:outline-none text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Email for apply drafts</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0F172A] focus:outline-none text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition"
              >
                <Sparkles className="h-4 w-4" /> Save &amp; Launch Free Workspace <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3 text-sm">
              {mode === "signup" && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Full name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0F172A] focus:outline-none text-xs"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Email address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0F172A] focus:outline-none text-xs"
                />
              </div>

              {mode !== "magic" && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0F172A] focus:outline-none text-xs"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="cta-shimmer w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-[#0F172A] to-[#1E1B4B] hover:opacity-95 disabled:opacity-50 text-white font-bold text-xs transition shadow-sm cursor-pointer"
              >
                {submitting
                  ? "Connecting..."
                  : mode === "magic"
                  ? "Send 1-Click Email Magic Link"
                  : mode === "signup"
                  ? "Create Account & Sync Express Pass"
                  : "Sign In & Remember Workspace"}
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={handleLaunchBrowser}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-xs transition cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                Continue without sign-in (Saves locally in browser)
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
