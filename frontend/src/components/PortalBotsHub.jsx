import React, { useMemo, useState } from "react";
import {
  BookmarkPlus,
  Bot,
  Briefcase,
  Check,
  Copy,
  ExternalLink,
  Globe,
  KeyRound,
  Linkedin,
  Play,
  Radar,
  Search,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { buildAutofillBookmarklet, buildPortalBotKit } from "../lib/portalAutofill";

const FEATURED_PORTALS = [
  {
    id: "hopin",
    name: "Hopin Express",
    tagline: "Direct ATS + Referral Pairing",
    badge: "First-5 Window",
    accent: "from-emerald-600 to-teal-700",
    pillBg: "bg-emerald-50 text-emerald-800 border-emerald-200",
    icon: Sparkles,
  },
  {
    id: "workday",
    name: "Workday ATS",
    tagline: "data-automation-id Autofill + Q&A",
    badge: "Enterprise ATS",
    accent: "from-indigo-600 to-slate-800",
    pillBg: "bg-indigo-50 text-indigo-800 border-indigo-200",
    icon: Briefcase,
  },
  {
    id: "naukri",
    name: "Naukri India",
    tagline: "Headline Optimizer + Recruiter DM",
    badge: "India #1",
    accent: "from-amber-600 to-orange-700",
    pillBg: "bg-amber-50 text-amber-800 border-amber-200",
    icon: Globe,
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    tagline: "Insider Referrals + <300c Note",
    badge: "Referrals",
    accent: "from-sky-600 to-blue-800",
    pillBg: "bg-sky-50 text-sky-800 border-sky-200",
    icon: Linkedin,
  },
];

function safeOpenUrl(url) {
  const s = String(url || "").trim();
  if (/^https?:\/\//i.test(s)) {
    window.open(s, "_blank", "noopener,noreferrer");
  }
}

export default function PortalBotsHub({
  profile = {},
  applicationVault = {},
  activePortal: controlledPortal,
  onChangePortal,
  onTriggerJobHunt,
  onOpenAutofillVault,
  onAskPortalBot,
  onOpenUrlInBrowser,
}) {
  const [localPortal, setLocalPortal] = useState("hopin");
  const activePortal = controlledPortal || localPortal;
  const setActivePortal = (p) => {
    setLocalPortal(p);
    onChangePortal?.(p);
  };
  const [targetCompany, setTargetCompany] = useState("");
  const [copiedId, setCopiedId] = useState("");
  const [hunting, setHunting] = useState(false);

  const kit = useMemo(
    () => buildPortalBotKit(activePortal, profile, applicationVault, targetCompany),
    [activePortal, profile, applicationVault, targetCompany]
  );

  const bookmarkletHref = useMemo(
    () => buildAutofillBookmarklet(applicationVault, profile),
    [applicationVault, profile]
  );

  const copyText = (id, value) => {
    navigator.clipboard?.writeText(value || "");
    setCopiedId(id);
    setTimeout(() => setCopiedId(""), 1600);
  };

  const activeMeta = FEATURED_PORTALS.find((p) => p.id === activePortal) || FEATURED_PORTALS[0];

  return (
    <div className="space-y-5">
      {/* Shared Context Bar + Portal Selector */}
      <div className="surface-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-indigo-700 flex items-center gap-1.5">
              <Bot className="h-3.5 w-3.5" /> Featured AI Portal Bots
            </div>
            <h3 className="text-lg font-extrabold tracking-tight text-[#0F172A]">
              Hopin · Workday · Naukri · LinkedIn — all in one workbench
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Tailored automatically to <strong>{profile?.target_role || "Software Engineer"}</strong> ·{" "}
              <strong>{applicationVault?.city || profile?.target_location || "India & Remote"}</strong>. Optional company filter updates every script &amp; search link live.
            </p>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <input
              type="text"
              value={targetCompany}
              onChange={(e) => setTargetCompany(e.target.value)}
              placeholder="Target company (e.g. Stripe, Razorpay, Cisco)..."
              className="flex-1 sm:w-64 px-3.5 py-2 rounded-full bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0F172A] focus:outline-none text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {FEATURED_PORTALS.map((portal) => {
            const Icon = portal.icon;
            const isSelected = activePortal === portal.id;
            return (
              <button
                key={portal.id}
                type="button"
                onClick={() => setActivePortal(portal.id)}
                className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                  isSelected
                    ? "bg-[#0F172A] text-white border-[#0F172A] shadow-md"
                    : "bg-slate-50/90 hover:bg-white border-slate-200 text-[#0F172A]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`h-7 w-7 rounded-xl inline-flex items-center justify-center ${
                      isSelected ? "bg-white/15 text-emerald-300" : `bg-gradient-to-br ${portal.accent} text-white`
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      isSelected ? "bg-emerald-400/20 text-emerald-300 border-emerald-400/30" : portal.pillBg
                    }`}
                  >
                    {portal.badge}
                  </span>
                </div>
                <div className="font-extrabold text-sm mt-2.5">{portal.name}</div>
                <div className={`text-[11px] mt-0.5 ${isSelected ? "text-slate-300" : "text-slate-500"}`}>
                  {portal.tagline}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Portal Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 surface-card rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-base font-extrabold text-[#0F172A]">{kit.title}</h4>
              <p className="text-xs text-slate-500 mt-0.5">{kit.subtitle}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(kit.badges || []).map((b) => (
                <span key={b} className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${activeMeta.pillBg}`}>
                  {b}
                </span>
              ))}
            </div>
          </div>

          {activePortal === "workday" && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-indigo-950 font-medium">
                  Use the upgraded Bookmarklet on any <code className="font-mono">myworkdayjobs.com</code> tab (matches <code className="font-mono">data-automation-id</code> inputs automatically).
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => copyText("wd-bookmarklet", bookmarkletHref)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#0F172A] text-white text-[11px] font-semibold"
                  >
                    {copiedId === "wd-bookmarklet" ? <Check className="h-3 w-3 text-emerald-400" /> : <BookmarkPlus className="h-3 w-3" />}
                    {copiedId === "wd-bookmarklet" ? "Copied Bookmarklet!" : "Copy Workday Bookmarklet"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAutofillVault?.()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-indigo-200 text-indigo-900 text-[11px] font-semibold"
                  >
                    <KeyRound className="h-3 w-3" /> Edit Vault Fields
                  </button>
                </div>
              </div>
              {(kit.screeningQa || []).map((item, idx) => (
                <div key={idx} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0F172A]">{item.q}</span>
                    <button
                      type="button"
                      onClick={() => copyText(`qa-${idx}`, item.a)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[10px] font-semibold hover:bg-slate-100"
                    >
                      {copiedId === `qa-${idx}` ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                      {copiedId === `qa-${idx}` ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <p className="text-slate-600 leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
          )}

          {activePortal === "naukri" && (
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-amber-950">Naukri ATS Headline ({kit.headline?.length || 0}/250 chars)</span>
                  <button
                    type="button"
                    onClick={() => copyText("nk-headline", kit.headline)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-amber-200 text-[10px] font-semibold"
                  >
                    {copiedId === "nk-headline" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    {copiedId === "nk-headline" ? "Copied" : "Copy Headline"}
                  </button>
                </div>
                <p className="text-amber-950 font-medium">{kit.headline}</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#0F172A]">Key Skills String (Recruiter Search Match)</span>
                  <button
                    type="button"
                    onClick={() => copyText("nk-skills", kit.keySkills)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[10px] font-semibold"
                  >
                    {copiedId === "nk-skills" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    {copiedId === "nk-skills" ? "Copied" : "Copy Skills"}
                  </button>
                </div>
                <p className="text-slate-600">{kit.keySkills}</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#0F172A]">India Recruiter Reachout DM</span>
                  <button
                    type="button"
                    onClick={() => copyText("nk-dm", kit.recruiterDm)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[10px] font-semibold"
                  >
                    {copiedId === "nk-dm" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    {copiedId === "nk-dm" ? "Copied" : "Copy DM"}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-slate-600 leading-relaxed">{kit.recruiterDm}</pre>
              </div>
            </div>
          )}

          {activePortal === "linkedin" && (
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sky-950">
                    Connection Request Note ({kit.connectionNote?.length || 0}/300 chars)
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText("li-note", kit.connectionNote)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-sky-200 text-[10px] font-semibold"
                  >
                    {copiedId === "li-note" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    {copiedId === "li-note" ? "Copied Note" : "Copy Note"}
                  </button>
                </div>
                <p className="text-sky-950 leading-relaxed">{kit.connectionNote}</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#0F172A]">Follow-Up Referral Ask DM</span>
                  <button
                    type="button"
                    onClick={() => copyText("li-ref", kit.referralDm)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[10px] font-semibold"
                  >
                    {copiedId === "li-ref" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    {copiedId === "li-ref" ? "Copied DM" : "Copy DM"}
                  </button>
                </div>
                <p className="text-slate-600 leading-relaxed">{kit.referralDm}</p>
              </div>
            </div>
          )}

          {activePortal === "hopin" && (
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
                <span className="text-emerald-950 font-medium">
                  Scan 24+ official ATS boards &amp; public feeds and queue paired Apply + Referral drafts into Ready to send.
                </span>
                <button
                  type="button"
                  disabled={hunting || !onTriggerJobHunt}
                  onClick={async () => {
                    if (!onTriggerJobHunt) return;
                    setHunting(true);
                    try {
                      await onTriggerJobHunt();
                    } finally {
                      setHunting(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-[11px] transition"
                >
                  <Play className="h-3 w-3" /> {hunting ? "Scanning Portals..." : "Hunt Live Jobs + Drafts"}
                </button>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#0F172A]">Express Application Draft ({kit.applySubject})</span>
                  <button
                    type="button"
                    onClick={() => copyText("hp-apply", `${kit.applySubject}\n\n${kit.applyBody}`)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[10px] font-semibold"
                  >
                    {copiedId === "hp-apply" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    {copiedId === "hp-apply" ? "Copied" : "Copy Draft"}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-slate-600 leading-relaxed">{kit.applyBody}</pre>
              </div>
            </div>
          )}

          <div className="pt-1 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onAskPortalBot?.(kit.botPrompt, activePortal)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold transition"
            >
              <Bot className="h-3.5 w-3.5 text-emerald-400" /> Ask Live {activeMeta.name} AI Bot
            </button>
            <button
              type="button"
              onClick={() => onOpenAutofillVault?.()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs font-semibold transition"
            >
              <UserPlus className="h-3.5 w-3.5" /> Portal Sign-In &amp; Vault
            </button>
          </div>
        </div>

        {/* Right: 1-Click Direct Portal Search & Launch Links */}
        <div className="lg:col-span-5 surface-card rounded-3xl p-6 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-extrabold flex items-center gap-1.5 text-[#0F172A]">
              <Radar className="h-4 w-4 text-emerald-600" /> 1-Click {activeMeta.name} Launch Links
            </h4>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
              Safe Browser Open
            </span>
          </div>
          <p className="text-[11px] text-slate-500">
            Opens live jobs, alumni/insider searches, and official portals in your browser with your role &amp; city pre-filled — zero passwords stored.
          </p>
          <div className="space-y-2">
            {(kit.searchLinks || []).map((item) => (
              <div
                key={item.label}
                className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#0F172A] truncate">{item.label}</div>
                  <div className="text-[10px] text-slate-400 truncate">{item.url}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => safeOpenUrl(item.url)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-[11px] font-semibold"
                  >
                    <ExternalLink className="h-3 w-3" /> Open
                  </button>
                  {onOpenUrlInBrowser && item.url.startsWith("https://") && !item.url.includes("google.com") && (
                    <button
                      type="button"
                      onClick={() => onOpenUrlInBrowser(item.url)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700"
                      title="Inspect in Comet AI Browser"
                    >
                      <Search className="h-3 w-3" /> AI Read
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
