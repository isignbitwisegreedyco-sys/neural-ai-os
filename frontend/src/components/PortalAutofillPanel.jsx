import React, { useMemo, useState } from "react";
import {
  BookmarkPlus,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FileText,
  KeyRound,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  DEFAULT_JOB_PORTALS,
  buildAutofillBookmarklet,
  buildAutofillFields,
  buildAutofillSheet,
} from "../lib/portalAutofill";

export default function PortalAutofillPanel({
  profile = {},
  applicationVault = {},
  portalSessions = {},
  activeResumeName = "",
  autoFillNotice = "",
  onUploadResume,
  onUpdateVault,
  onTogglePortalSession,
  onUpdateProfileFields,
  onOpenRadarQuery,
  onOpenPortalBots,
}) {
  const [copiedKey, setCopiedKey] = useState("");
  const [uploadingResume, setUploadingResume] = useState(false);

  const handleResumeSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !onUploadResume) return;
    setUploadingResume(true);
    try {
      await onUploadResume(file);
    } finally {
      setUploadingResume(false);
    }
  };

  const copyVal = (key, text) => {
    navigator.clipboard?.writeText(text || "");
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 1600);
  };

  const fields = useMemo(
    () => buildAutofillFields(applicationVault, profile),
    [applicationVault, profile]
  );

  const filledCount = fields.filter((f) => Boolean(f.value)).length;
  const bookmarkletHref = useMemo(
    () => buildAutofillBookmarklet(applicationVault, profile),
    [applicationVault, profile]
  );

  const confirmedCount = DEFAULT_JOB_PORTALS.filter(
    (p) => portalSessions?.[p.id]?.confirmed
  ).length;

  const openPortalAuth = (portal) => {
    const query = `site:${portal.domain} sign in OR login OR register`;
    onOpenRadarQuery?.(query);
  };

  const openPortalJobSearch = (portal) => {
    const role = profile?.target_role || "Software Engineer";
    const loc = profile?.target_location || "India";
    onOpenRadarQuery?.(`site:${portal.domain} "${role}" "${loc}"`);
  };

  return (
    <div className="space-y-6">
      {/* Safety & How-It-Works Banner */}
      <div className="rounded-3xl bg-indigo-950 text-white p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-indigo-300">
              <ShieldCheck className="h-3.5 w-3.5" /> Portal Sign-In &amp; 1-Click Auto-Fill Agent
            </div>
            <h3 className="text-xl font-extrabold tracking-tight">
              Confirm sign-in once per portal, then fill every job form in 1 click.
            </h3>
          </div>
          <div className="px-3.5 py-2 rounded-2xl bg-white/10 text-xs font-bold text-indigo-100">
            {confirmedCount} / {DEFAULT_JOB_PORTALS.length} Portals Ready · {filledCount} Fields Loaded
          </div>
        </div>
        <p className="text-xs text-indigo-200 leading-relaxed max-w-3xl">
          For your security, this agent <strong>never asks for or stores passwords</strong>, OTPs, or cookies. Click{" "}
          <strong>Sign In / Up</strong> to log in or create an account safely inside your own browser, toggle{" "}
          <strong>Confirm Signed In</strong>, and click your <strong>1-Click Auto-Fill Bookmarklet</strong> on any job
          application page to populate all matching fields automatically before you review and submit.
        </p>
      </div>

      {/* Resume -> Auto-Fill Vault Extractor Bar */}
      <div className="surface-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4 border border-emerald-200/80 bg-emerald-50/40">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-extrabold text-[#111111] flex items-center gap-1.5">
              <FileText className="h-4 w-4 text-emerald-700" /> Sync Resume into Auto-Fill Vault
            </span>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white border border-stone-200 text-stone-700">
              {activeResumeName ? `Active: ${activeResumeName}` : "No resume parsed yet"}
            </span>
          </div>
          <p className="text-xs text-stone-600">
            Upload your PDF, DOCX, or TXT resume once to auto-fill Name, Email, Phone, LinkedIn, GitHub, Degree, College, Skills, and Cover Pitch.
          </p>
          {autoFillNotice && (
            <p className="text-xs font-semibold text-emerald-800">{autoFillNotice}</p>
          )}
        </div>
        <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#111111] hover:bg-stone-800 text-white text-xs font-semibold transition shrink-0">
          {uploadingResume ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          {uploadingResume ? "Extracting Fields..." : "Upload Resume to Auto-Fill"}
          <input
            type="file"
            accept=".pdf,.docx,.txt,.md"
            disabled={uploadingResume}
            onChange={handleResumeSelect}
            className="hidden"
          />
        </label>
      </div>

      {/* 1-Click Bookmarklet + Copy All Bar */}
      <div className="surface-card rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-extrabold flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-indigo-600" /> 1-Click Auto-Fill Bookmarklet (Works on Any Portal)
            </h4>
            <p className="text-xs text-stone-500 mt-0.5">
              Copy this bookmarklet code into one browser bookmark named <strong>Auto-Fill Job</strong>. When you open
              any signed-in application form (LinkedIn, Naukri, Greenhouse, Lever, Workday, Google Forms), click that
              bookmark to fill every matching field instantly.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenPortalBots && (
              <button
                type="button"
                onClick={onOpenPortalBots}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-xs font-bold transition"
              >
                <Sparkles className="h-3.5 w-3.5" /> Portal AI Bots
              </button>
            )}
            <button
              type="button"
              onClick={() => copyVal("bookmarklet", bookmarkletHref)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#111111] hover:bg-stone-800 text-white text-xs font-semibold transition"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              {copiedKey === "bookmarklet" ? "Copied Workday+ATS Bookmarklet!" : "Copy 1-Click Bookmarklet"}
            </button>
            <button
              type="button"
              onClick={() => copyVal("sheet", buildAutofillSheet(applicationVault, profile))}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-stone-100 hover:bg-stone-200 text-[#111111] text-xs font-semibold transition"
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              {copiedKey === "sheet" ? "Copied Sheet!" : "Copy All ATS Fields"}
            </button>
          </div>
        </div>

        {/* One-Click Individual Field Copy Chips */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {fields
            .filter((f) => Boolean(f.value))
            .map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => copyVal(f.key, f.value)}
                title={f.value}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-50 hover:bg-stone-100 border border-stone-200 text-[11px] font-medium text-stone-700 transition"
              >
                {copiedKey === f.key ? (
                  <Check className="h-3 w-3 text-emerald-600" />
                ) : (
                  <Copy className="h-3 w-3 text-stone-400" />
                )}
                <span className="font-bold">{f.label}</span>
              </button>
            ))}
        </div>
      </div>

      {/* Main 2-Column Layout: Portal Sign-In Tracker + Master Application Vault */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Portal Sign-In / Sign-Up Confirmation Tracker */}
        <div className="lg:col-span-6 surface-card rounded-3xl p-6 space-y-4">
          <div>
            <h4 className="text-base font-extrabold flex items-center gap-1.5">
              <KeyRound className="h-4 w-4 text-indigo-600" /> Portal Sign-In &amp; Sign-Up Tracker
            </h4>
            <p className="text-xs text-stone-500 mt-0.5">
              Confirm which portals you are signed into so the agent knows where you&apos;re ready to search &amp; apply in 1 click.
            </p>
          </div>

          <div className="space-y-2.5">
            {DEFAULT_JOB_PORTALS.map((portal) => {
              const confirmed = Boolean(portalSessions?.[portal.id]?.confirmed);
              return (
                <div
                  key={portal.id}
                  className={`p-3.5 rounded-2xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    confirmed ? "bg-emerald-50/70 border-emerald-200" : "bg-stone-50 border-stone-200"
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-[#111111]">{portal.name}</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-stone-200 text-stone-600">
                        {portal.category}
                      </span>
                    </div>
                    <div className="text-[11px] text-stone-500">{portal.authHint}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openPortalAuth(portal)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white hover:bg-stone-100 border border-stone-200 text-[11px] font-semibold text-stone-700"
                    >
                      <ExternalLink className="h-3 w-3" /> Sign In / Up
                    </button>
                    <button
                      type="button"
                      onClick={() => openPortalJobSearch(portal)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white hover:bg-stone-100 border border-stone-200 text-[11px] font-semibold text-stone-700"
                    >
                      <Search className="h-3 w-3" /> Jobs
                    </button>
                    <button
                      type="button"
                      onClick={() => onTogglePortalSession?.(portal.id)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold transition ${
                        confirmed
                          ? "bg-emerald-600 text-white"
                          : "bg-[#111111] text-white hover:bg-stone-800"
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {confirmed ? "Confirmed Ready" : "Confirm Signed In"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Master One-Click Application Vault (Zero Passwords) */}
        <div className="lg:col-span-6 surface-card rounded-3xl p-6 space-y-4">
          <div>
            <h4 className="text-base font-extrabold">Master 1-Click Application Details Vault</h4>
            <p className="text-xs text-stone-500 mt-0.5">
              Fill this once. Saved only in your browser&apos;s local storage — feeds your Auto-Fill Bookmarklet and copy chips.{" "}
              <strong>Never enter passwords here.</strong>
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-stone-600">Full Name</label>
              <input
                type="text"
                value={profile?.candidate_name || ""}
                onChange={(e) => onUpdateProfileFields?.({ candidate_name: e.target.value })}
                placeholder="Your full name"
                className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-stone-600">Email</label>
              <input
                type="email"
                value={profile?.candidate_email || ""}
                onChange={(e) => onUpdateProfileFields?.({ candidate_email: e.target.value })}
                placeholder="Your email address"
                className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-stone-600">Phone / WhatsApp</label>
              <input
                type="text"
                value={applicationVault?.phone || ""}
                onChange={(e) => onUpdateVault?.({ phone: e.target.value })}
                placeholder="+91 phone number"
                className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-stone-600">Current City</label>
              <input
                type="text"
                value={applicationVault?.city || ""}
                onChange={(e) => onUpdateVault?.({ city: e.target.value })}
                placeholder="Kanpur / Bengaluru / Remote"
                className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-stone-600">LinkedIn Profile</label>
              <input
                type="text"
                value={applicationVault?.linkedin_url || ""}
                onChange={(e) => onUpdateVault?.({ linkedin_url: e.target.value })}
                placeholder="Your LinkedIn profile link"
                className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-stone-600">GitHub Profile</label>
              <input
                type="text"
                value={applicationVault?.github_url || ""}
                onChange={(e) => onUpdateVault?.({ github_url: e.target.value })}
                placeholder="Your GitHub profile link"
                className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-stone-600">Portfolio / Website</label>
              <input
                type="text"
                value={applicationVault?.portfolio_url || ""}
                onChange={(e) => onUpdateVault?.({ portfolio_url: e.target.value })}
                placeholder="Your portfolio link"
                className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-stone-600">Current Company</label>
              <input
                type="text"
                value={applicationVault?.current_company || ""}
                onChange={(e) => onUpdateVault?.({ current_company: e.target.value })}
                placeholder="Company or Fresher"
                className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-stone-600">Current / Target Role</label>
              <input
                type="text"
                value={applicationVault?.current_title || ""}
                onChange={(e) => onUpdateVault?.({ current_title: e.target.value })}
                placeholder="Software Engineer"
                className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-stone-600">Years of Experience</label>
              <input
                type="text"
                value={applicationVault?.years_experience || ""}
                onChange={(e) => onUpdateVault?.({ years_experience: e.target.value })}
                placeholder="e.g. 2"
                className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-stone-600">Current CTC / Salary</label>
              <input
                type="text"
                value={applicationVault?.current_ctc || ""}
                onChange={(e) => onUpdateVault?.({ current_ctc: e.target.value })}
                placeholder="e.g. 8 LPA / Negotiable"
                className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-stone-600">Expected CTC / Salary</label>
              <input
                type="text"
                value={applicationVault?.expected_ctc || ""}
                onChange={(e) => onUpdateVault?.({ expected_ctc: e.target.value })}
                placeholder="e.g. 14 LPA"
                className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-stone-600">Notice Period</label>
              <input
                type="text"
                value={applicationVault?.notice_period || ""}
                onChange={(e) => onUpdateVault?.({ notice_period: e.target.value })}
                placeholder="Immediate / 15 days / 30 days"
                className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-stone-600">Degree &amp; Graduation Year</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={applicationVault?.degree || ""}
                  onChange={(e) => onUpdateVault?.({ degree: e.target.value })}
                  placeholder="B.Tech CS"
                  className="flex-1 min-w-0 px-2.5 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
                />
                <input
                  type="text"
                  value={applicationVault?.graduation_year || ""}
                  onChange={(e) => onUpdateVault?.({ graduation_year: e.target.value })}
                  placeholder="2025"
                  className="w-20 px-2.5 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1 text-xs">
            <label className="font-semibold text-stone-600">Reusable Cover Letter / Why Hire Me Pitch</label>
            <textarea
              rows={3}
              value={applicationVault?.cover_pitch || ""}
              onChange={(e) => onUpdateVault?.({ cover_pitch: e.target.value })}
              placeholder="2–3 punchy sentences about what you built and the measurable impact you bring on Day 1..."
              className="w-full p-3 rounded-2xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
