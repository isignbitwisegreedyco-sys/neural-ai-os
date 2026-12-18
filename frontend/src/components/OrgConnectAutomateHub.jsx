import React, { useMemo, useState } from "react";
import {
  BookmarkPlus,
  Bot,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  KeyRound,
  Linkedin,
  Loader2,
  Mic,
  Presentation,
  Radar,
  RefreshCw,
  Rocket,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
  Zap,
} from "lucide-react";
import { DEFAULT_JOB_PORTALS, buildAutofillBookmarklet } from "../lib/portalAutofill";

const PRESET_ORGS = [
  { name: "Stripe", url: "https://boards.greenhouse.io/stripe", hint: "Greenhouse · Global & India" },
  { name: "Razorpay", url: "https://boards.greenhouse.io/razorpaysoftwareprivatelimited", hint: "Greenhouse · Bengaluru" },
  { name: "Groww", url: "https://boards.greenhouse.io/groww", hint: "Greenhouse · Bengaluru" },
  { name: "Meesho", url: "https://jobs.lever.co/meesho", hint: "Lever · Bengaluru" },
  { name: "CRED", url: "https://jobs.lever.co/cred", hint: "Lever · Bengaluru" },
  { name: "Figma", url: "https://boards.greenhouse.io/figma", hint: "Greenhouse · Global" },
  { name: "Notion", url: "https://jobs.ashbyhq.com/notion", hint: "Ashby · Global & Remote" },
  { name: "MongoDB", url: "https://boards.greenhouse.io/mongodb", hint: "Greenhouse · India & Global" },
  { name: "Databricks", url: "https://boards.greenhouse.io/databricks", hint: "Greenhouse · Global & India" },
  { name: "Flipkart", url: "", hint: "India E-Commerce · Auto-Detect" },
  { name: "Cisco", url: "", hint: "Workday Enterprise ATS" },
  { name: "Zoho", url: "", hint: "India SaaS · Portal Links" },
];

function safeOpen(url) {
  const s = String(url || "").trim();
  if (/^https?:\/\//i.test(s)) {
    window.open(s, "_blank", "noopener,noreferrer");
  }
}

export default function OrgConnectAutomateHub({
  profile = {},
  applicationVault = {},
  portalSessions = {},
  connectedOrganizations = [],
  user = null,
  onConnectOrganization,
  onRemoveOrganization,
  onTogglePortalSession,
  onOpenPipeline,
  onOpenAutofillVault,
  onLaunchInterviewAndDeck,
  onOpenUrlInBrowser,
  onOpenAuthModal,
  onOpenBotDock,
}) {
  const [orgName, setOrgName] = useState("");
  const [careerUrl, setCareerUrl] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [syncingOrg, setSyncingOrg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [copiedId, setCopiedId] = useState("");

  const bookmarkletHref = useMemo(
    () => buildAutofillBookmarklet(applicationVault, profile),
    [applicationVault, profile]
  );

  const copyVal = (id, txt) => {
    navigator.clipboard?.writeText(txt || "");
    setCopiedId(id);
    setTimeout(() => setCopiedId(""), 1600);
  };

  const handleConnect = async (overrideOrg, overrideUrl = "") => {
    const cleanOrg = (overrideOrg ?? orgName).trim();
    const cleanUrl = (overrideUrl ?? careerUrl).trim();
    if (!cleanOrg && !cleanUrl) return;
    setErrorMsg("");
    setConnecting(true);
    try {
      await onConnectOrganization?.({
        organization: cleanOrg || cleanUrl,
        career_url: cleanUrl,
      });
      if (!overrideOrg) {
        setOrgName("");
        setCareerUrl("");
      }
    } catch (err) {
      setErrorMsg(err?.message || "Could not connect organization right now.");
    } finally {
      setConnecting(false);
    }
  };

  const handleResync = async (org) => {
    setSyncingOrg(org.organization);
    setErrorMsg("");
    try {
      await onConnectOrganization?.({
        organization: org.organization,
        career_url: org.career_portal_url || "",
      });
    } catch (err) {
      setErrorMsg(err?.message || "Re-sync failed.");
    } finally {
      setSyncingOrg("");
    }
  };

  return (
    <div className="space-y-6">
      {/* Top 1-Click Connect Organization & Automate Banner */}
      <div className="surface-card rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-emerald-700">
              <Building2 className="h-3.5 w-3.5" /> Single-Click Organization &amp; Portal Connector
            </div>
            <h3 className="text-xl font-extrabold tracking-tight text-[#0F172A]">
              Connect any company or career portal — automate discovery, outreach &amp; prep in 1 click.
            </h3>
            <p className="text-xs text-slate-500 max-w-3xl">
              Enter any company name or paste a Greenhouse, Lever, Ashby, Workday, or company careers URL. NeuralJobs auto-detects live roles, queues personalized Apply + Insider Referral drafts, and prepares Hopin, Workday, Naukri, and LinkedIn automation packs automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={() => copyVal("org-bookmarklet", bookmarkletHref)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs font-bold transition shrink-0"
          >
            {copiedId === "org-bookmarklet" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <BookmarkPlus className="h-3.5 w-3.5" />}
            {copiedId === "org-bookmarklet" ? "Copied Bookmarklet!" : "Copy 1-Click Autofill"}
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleConnect();
          }}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2.5"
        >
          <input
            type="text"
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
            placeholder="Organization / Company name (e.g. Stripe, Razorpay, Cisco, Flipkart)..."
            className="sm:col-span-4 px-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0F172A] focus:outline-none text-xs"
          />
          <input
            type="url"
            value={careerUrl}
            onChange={(e) => setCareerUrl(e.target.value)}
            placeholder="Optional Careers / ATS URL (greenhouse, lever, workday, etc.)..."
            className="sm:col-span-5 px-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0F172A] focus:outline-none text-xs"
          />
          <button
            type="submit"
            disabled={connecting || (!orgName.trim() && !careerUrl.trim())}
            className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#0F172A] to-[#1E1B4B] hover:opacity-95 disabled:opacity-45 text-white text-xs font-extrabold transition cursor-pointer"
          >
            {connecting ? <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-300" /> : <Rocket className="h-3.5 w-3.5 text-emerald-300" />}
            {connecting ? "Connecting..." : "1-Click Connect & Automate"}
          </button>
        </form>

        {errorMsg && (
          <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        {/* Instant Company Preset Chips */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            1-Click Instant Connect Presets:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_ORGS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                disabled={connecting}
                onClick={() => handleConnect(preset.name, preset.url)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-xs font-semibold text-[#0F172A] transition cursor-pointer"
              >
                <Zap className="h-3 w-3 text-emerald-600" />
                <span>{preset.name}</span>
                <span className="text-[10px] text-slate-400">({preset.hint})</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Connected Organizations & 1-Click Automation Cards */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-extrabold tracking-tight text-[#0F172A] flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Connected Organizations ({connectedOrganizations.length})
          </h4>
          {connectedOrganizations.length > 0 && (
            <span className="text-[11px] text-slate-500">
              Saved across sessions · click any organization action to run in 1 click
            </span>
          )}
        </div>

        {connectedOrganizations.length === 0 ? (
          <div className="surface-card rounded-3xl p-8 text-center space-y-2 text-xs text-slate-500">
            <Building2 className="h-7 w-7 mx-auto text-slate-400" />
            <p className="font-semibold text-slate-700">No organization connected yet.</p>
            <p>Click any preset chip above (like Stripe, Razorpay, Groww, or Cisco) or enter any company to connect and automate in 1 click.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {connectedOrganizations.map((org) => {
              const kits = org.portal_kits || {};
              const links = org.portal_links || {};
              const combinedPack = [
                kits.hopin?.apply_body || "",
                kits.linkedin?.connection_note ? `\n--- LinkedIn (<300c) ---\n${kits.linkedin.connection_note}` : "",
                kits.naukri?.recruiter_dm ? `\n--- Naukri Recruiter DM ---\n${kits.naukri.recruiter_dm}` : "",
              ]
                .filter(Boolean)
                .join("\n");
              return (
                <div key={org.organization} className="surface-card rounded-3xl p-5 space-y-3.5 border border-slate-200/90">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-extrabold text-[#0F172A]">{org.organization}</span>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200">
                          {org.resolved_provider || "connected"}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                          {org.live_jobs_count || 0} Live Role(s)
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">{org.summary}</p>
                    </div>
                    {onRemoveOrganization && (
                      <button
                        type="button"
                        onClick={() => onRemoveOrganization(org.organization)}
                        title="Remove organization"
                        className="p-1.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Single-Click Automation Actions */}
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={syncingOrg === org.organization}
                      onClick={() => handleResync(org)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-[11px] font-bold transition"
                    >
                      <RefreshCw className={`h-3 w-3 ${syncingOrg === org.organization ? "animate-spin" : ""}`} />
                      {syncingOrg === org.organization ? "Syncing..." : "1-Click Sync Jobs + Drafts"}
                    </button>
                    {org.live_jobs_count > 0 && onOpenPipeline && (
                      <button
                        type="button"
                        onClick={onOpenPipeline}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition"
                      >
                        <Briefcase className="h-3 w-3" /> Open Pipeline ({org.live_jobs_count})
                      </button>
                    )}
                    {onLaunchInterviewAndDeck && (
                      <button
                        type="button"
                        onClick={() => onLaunchInterviewAndDeck(org.organization)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 text-[11px] font-bold transition"
                      >
                        <Mic className="h-3 w-3" /> Interview &amp; Deck
                      </button>
                    )}
                    {combinedPack && (
                      <button
                        type="button"
                        onClick={() => copyVal(`pack-${org.organization}`, combinedPack)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-[11px] font-semibold transition"
                      >
                        {copiedId === `pack-${org.organization}` ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                        {copiedId === `pack-${org.organization}` ? "Copied Pack!" : "Copy Outreach Pack"}
                      </button>
                    )}
                  </div>

                  {/* Connected Portal Links for this Organization */}
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-1.5 text-[11px]">
                    {[
                      { label: "Official Careers", url: links.career_portal },
                      { label: "Workday", url: links.workday },
                      { label: "Naukri", url: links.naukri },
                      { label: "LinkedIn Insiders", url: links.linkedin_people },
                      { label: "Direct ATS X-Ray", url: links.ats_xray },
                    ]
                      .filter((x) => Boolean(x.url))
                      .map((lnk) => (
                        <button
                          key={lnk.label}
                          type="button"
                          onClick={() => safeOpen(lnk.url)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold transition"
                        >
                          <ExternalLink className="h-2.5 w-2.5 text-slate-400" /> {lnk.label}
                        </button>
                      ))}
                    {onOpenUrlInBrowser && links.career_portal && (
                      <button
                        type="button"
                        onClick={() => onOpenUrlInBrowser(links.career_portal)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-[#0F172A] font-semibold transition"
                      >
                        <Search className="h-2.5 w-2.5" /> Read Page
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Connected Portals & User Identity Status Strip */}
      <div className="surface-card rounded-3xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-extrabold text-[#0F172A] flex items-center gap-1.5">
              <Globe className="h-4 w-4 text-indigo-600" /> Connected Portals &amp; Sign-In Accounts
            </h4>
            <p className="text-[11px] text-slate-500">
              Active account: <strong>{user?.name || "Guest Builder"}</strong> ({user?.authProvider === "supabase" ? "Cloud Synced" : "Browser Memory"}) · Toggle portal sessions or connect cloud sign-in in 1 click.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {onOpenAutofillVault && (
              <button
                type="button"
                onClick={onOpenAutofillVault}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#0F172A]"
              >
                <KeyRound className="h-3.5 w-3.5" /> Auto-Fill Vault
              </button>
            )}
            {onOpenAuthModal && (
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold"
              >
                <Sparkles className="h-3.5 w-3.5 text-emerald-300" /> Sign In / Sync Accounts
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {DEFAULT_JOB_PORTALS.slice(0, 7).map((portal) => {
            const active = Boolean(portalSessions?.[portal.id]?.confirmed);
            return (
              <button
                key={portal.id}
                type="button"
                onClick={() => onTogglePortalSession?.(portal.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-bold transition cursor-pointer ${
                  active
                    ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                    : "bg-white border-slate-200 text-slate-600 hover:border-slate-400"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${active ? "bg-emerald-500" : "bg-slate-300"}`} />
                {portal.name}
              </button>
            );
          })}
          {onOpenBotDock && (
            <button
              type="button"
              onClick={() => onOpenBotDock("")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-900 text-[11px] font-bold transition cursor-pointer"
            >
              <Bot className="h-3.5 w-3.5" /> Ask Portal Bot
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
