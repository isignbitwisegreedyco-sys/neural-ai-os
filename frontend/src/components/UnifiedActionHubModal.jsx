import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BookmarkPlus,
  Bot,
  Briefcase,
  ClipboardPaste,
  Command,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Globe,
  KeyRound,
  Linkedin,
  Mic,
  Plug,
  Presentation,
  Radar,
  Search,
  Sparkles,
  Upload,
  UserPlus,
  X,
} from "lucide-react";

const CATEGORY_PILLS = [
  { id: "all", label: "All Actions" },
  { id: "portals", label: "Hopin · Workday · Naukri · LinkedIn" },
  { id: "bots", label: "AI Bots" },
  { id: "pipeline", label: "Jobs & Referrals" },
  { id: "prep", label: "Interview · Vault · Browser" },
];

export default function UnifiedActionHubModal({
  open = false,
  onClose,
  onSelectAction,
  profile = {},
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const roleLabel = profile?.target_role || "Software Engineer";
  const locLabel = profile?.target_location || "India / Remote";

  const allActions = useMemo(
    () => [
      {
        id: "connect-org",
        category: "portals",
        title: "1-Click Connect Organization & Automate (Razorpay / Stripe / Cisco)",
        desc: "Connect any company or ATS URL, auto-discover live roles & prepare all portal outreach packs.",
        badge: "1-Click Org",
        icon: Sparkles,
      },
      {
        id: "open-accounts",
        category: "bots",
        title: "Sign In & Connect Major Accounts (Google / LinkedIn / GitHub / Magic Link)",
        desc: "Switch or connect remembered accounts and merge your Express Pass & Memory across visits.",
        badge: "Accounts & Sync",
        icon: UserPlus,
      },
      {
        id: "open-upload",
        category: "prep",
        title: "Upload Resume & AI Build Profile + Match Available Jobs",
        desc: "Drop PDF/DOCX/TXT so AI structures ATS headings, builds Profile & matches live jobs + Live Chat.",
        badge: "Resume Builder",
        icon: Upload,
      },
      {
        id: "open-ats",
        category: "prep",
        title: "ATS Resume Scorer & Single-Column Builder (0-100 Audit)",
        desc: "Audit resume sections, metrics & JD keywords, add missing skills & export ATS PDF/TXT.",
        badge: "ATS Scorer",
        icon: FileCheck2,
      },
      {
        id: "open-plugins",
        category: "bots",
        title: "Plugins Connector Hub (AI Models · Bookmarklet · Webhooks)",
        desc: "Connect Gemini/Groq/Auto models, ATS Bookmarklet, email channel & custom webhooks.",
        badge: "Plugins",
        icon: Plug,
      },
      {
        id: "hunt-live",
        category: "pipeline",
        title: "Hopin Express: Hunt Fresh ATS Jobs + Drafts",
        desc: `Scan 24+ official boards & public feeds for ${roleLabel} and build Apply + Referral pairs.`,
        badge: "Hopin Express",
        icon: Sparkles,
      },
      {
        id: "portal-bots-hopin",
        category: "portals",
        title: "Open Hopin · Workday · Naukri · LinkedIn Hub",
        desc: "Featured 4-portal workbench with 1-click search links, outreach scripts & autofill kits.",
        badge: "All 4 Portals",
        icon: Globe,
      },
      {
        id: "bot-workday",
        category: "portals",
        title: "Workday Auto-Fill Bot & Screening Q&A",
        desc: "Generate Workday My Information / Work Auth answers & copy data-automation-id Bookmarklet.",
        badge: "Workday ATS",
        icon: Briefcase,
      },
      {
        id: "copy-bookmarklet",
        category: "prep",
        title: "Copy 1-Click Workday + ATS Auto-Fill Bookmarklet",
        desc: "Copies the updated bookmarklet supporting Workday data-automation-id, Greenhouse, Lever & Naukri.",
        badge: "1-Click Fill",
        icon: BookmarkPlus,
      },
      {
        id: "bot-naukri",
        category: "portals",
        title: "Naukri India Bot: Headline Optimizer & Recruiter DM",
        desc: `Optimize your 250-char Naukri headline, Key Skills, and India hubs (${locLabel}) outreach.`,
        badge: "Naukri.com",
        icon: Globe,
      },
      {
        id: "bot-linkedin",
        category: "portals",
        title: "LinkedIn Bot: Referral Finder & <300c Connection Note",
        desc: "Find company alumni/insiders and draft <300c connection notes & referral DMs.",
        badge: "LinkedIn",
        icon: Linkedin,
      },
      {
        id: "open-bot-dock",
        category: "bots",
        title: "Open Floating AI Chatbot Dock (Anywhere on Site)",
        desc: "Chat live with Hopin, Workday, Naukri, LinkedIn & Tailor bots right on your current screen.",
        badge: "AI Chatbot",
        icon: Bot,
      },
      {
        id: "open-ai-agents",
        category: "bots",
        title: "Open Full Career AI Agents Workspace",
        desc: "Full-screen multi-agent reasoning hub with Live URL Inspector + Free Gemini / Groq keys.",
        badge: "Full Chat",
        icon: Bot,
      },
      {
        id: "open-key-drawer",
        category: "bots",
        title: "Plug In Free Gemini or Groq AI Key (Session Only)",
        desc: "Add your own free AI Studio / Groq key for conversational synthesis alongside live tools.",
        badge: "Optional Key",
        icon: KeyRound,
      },
      {
        id: "open-radar",
        category: "pipeline",
        title: "Multi-Portal X-Ray Radar & Paste-Post Parser",
        desc: "Search LinkedIn Posts, Naukri, X, Workday, Wellfound & paste posts to extract roles.",
        badge: "Hidden Roles",
        icon: Radar,
      },
      {
        id: "open-pipeline",
        category: "pipeline",
        title: "Open Job Pipeline & Ready to Send Drafts",
        desc: "Review pre-written emails, run AI Tailor & Gaps, inspect referrers, and send safely.",
        badge: "Pipeline",
        icon: UserPlus,
      },
      {
        id: "open-autofill",
        category: "prep",
        title: "Open Portal Sign-In Tracker & Master Vault",
        desc: "Upload PDF/DOCX/TXT resume once to auto-fill 18+ ATS fields (zero passwords stored).",
        badge: "Auto-Fill Vault",
        icon: FileText,
      },
      {
        id: "open-browser",
        category: "prep",
        title: "Open Comet & Atlas AI Browser + Page Copilot",
        desc: "Load any public job posting URL, summarize requirements, or inspect page form fields.",
        badge: "AI Browser",
        icon: Search,
      },
      {
        id: "open-boards",
        category: "pipeline",
        title: "Manage 24+ Company Career Boards (Greenhouse/Lever)",
        desc: "Enable, disable, or add custom company career boards for direct early alerts.",
        badge: "Boards",
        icon: ExternalLink,
      },
      {
        id: "start-interview",
        category: "prep",
        title: "Start 4-Round AI Mock Interview Coach",
        desc: "Practice STAR, craft/system, and Hiring Manager questions tailored to your resume.",
        badge: "Interview",
        icon: Mic,
      },
      {
        id: "build-deck",
        category: "prep",
        title: "Build 5-Slide Candidate Value Pitch Deck",
        desc: "Generate & present a tailored 30/60/90-day 5-slide executive pitch deck.",
        badge: "Pitch Deck",
        icon: Presentation,
      },
      {
        id: "paste-post",
        category: "pipeline",
        title: "Paste LinkedIn / Naukri / X Hiring Post",
        desc: "Turn any copied hiring post into a scored application + referral pair.",
        badge: "Post Parser",
        icon: ClipboardPaste,
      },
      {
        id: "export-backup",
        category: "prep",
        title: "Export Full Workspace JSON Backup",
        desc: "Download all jobs, resume fields, vault, boards, and interview sessions locally.",
        badge: "Backup",
        icon: Download,
      },
    ],
    [roleLabel, locLabel]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allActions.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      return `${item.title} ${item.desc} ${item.badge}`.toLowerCase().includes(q);
    });
  }, [allActions, query, category]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-start justify-center p-3 sm:p-6 pt-8 sm:pt-14"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="All Actions Command Spot"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[82vh] fade-up"
      >
        {/* Top Search Header */}
        <div className="pass-foil px-5 py-4 text-white space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide uppercase text-emerald-300">
              <Command className="h-3.5 w-3.5" /> One-Spot Action Hub · ⌘K
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close All Actions Hub"
              className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-white text-[#0F172A]">
            <Search className="h-4 w-4 text-slate-400 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any action or portal: Hopin, Workday, Naukri, LinkedIn, Bookmarklet, Interview, Tailor..."
              className="flex-1 bg-transparent text-xs sm:text-sm focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="text-[11px] font-semibold text-slate-400 hover:text-slate-700"
              >
                Clear
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_PILLS.map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setCategory(pill.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
                  category === pill.id
                    ? "bg-emerald-500 text-[#0F172A]"
                    : "bg-white/10 hover:bg-white/20 text-slate-200"
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        {/* Actions List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-[#F8FAFC]">
          {filtered.length === 0 ? (
            <div className="sm:col-span-2 p-8 text-center text-xs text-slate-500 space-y-2">
              <p>No built-in shortcut matched &ldquo;{query}&rdquo;.</p>
              <button
                type="button"
                onClick={() => {
                  onSelectAction?.("run-custom-bot", query);
                  onClose?.();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0F172A] text-white text-xs font-bold"
              >
                <Bot className="h-3.5 w-3.5 text-emerald-400" /> Ask AI Bots to run &ldquo;{query}&rdquo;
              </button>
            </div>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectAction?.(item.id);
                    onClose?.();
                  }}
                  className="p-3.5 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 hover:border-indigo-300 text-left transition flex items-start justify-between gap-3 group cursor-pointer"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="h-8 w-8 rounded-xl bg-slate-100 group-hover:bg-[#0F172A] text-[#0F172A] group-hover:text-emerald-300 flex items-center justify-center shrink-0 transition">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-extrabold text-[#0F172A]">{item.title}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 leading-snug">{item.desc}</p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {item.badge}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-[#0F172A] transition" />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
