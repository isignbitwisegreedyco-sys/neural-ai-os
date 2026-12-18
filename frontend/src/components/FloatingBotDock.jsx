import React, { useEffect, useRef, useState } from "react";
import {
  Bot,
  Briefcase,
  Check,
  Command,
  Copy,
  ExternalLink,
  Globe,
  Linkedin,
  Maximize2,
  MessageSquare,
  Mic,
  Paperclip,
  Send,
  Sparkles,
  X,
} from "lucide-react";

const BOT_MODES = [
  {
    id: "",
    label: "All-In-One",
    badge: "Master AI",
    icon: Sparkles,
    placeholder: "Ask any career, referral, Workday, Naukri, LinkedIn, or interview wish...",
    starters: [
      "Build my profile from my uploaded resume, structure under ATS headings, and match available jobs",
      "Find Python & React roles at Razorpay or Stripe and queue drafts",
      "Check my ATS score and audit my resume",
      "Find warm referrers at Figma for Software Engineer",
    ],
  },
  {
    id: "hopin",
    label: "Hopin Express",
    badge: "ATS + Referral",
    icon: ZapIconPlaceholder,
    placeholder: "Ask Hopin Express Bot (e.g. 'Find fresh backend roles at Razorpay')...",
    starters: [
      "Find fresh Backend Engineer roles at Razorpay & queue Apply + Referral",
      "Draft an instant Hopin-style cold application + referral pair for Stripe",
    ],
  },
  {
    id: "workday",
    label: "Workday",
    badge: "ATS Form Bot",
    icon: Briefcase,
    placeholder: "Ask Workday Bot (e.g. 'Draft Workday screening answers for Cisco')...",
    starters: [
      "Generate Workday screening & work-authorization answers for Cisco",
      "Find official Workday portals hiring Software Engineers in India",
    ],
  },
  {
    id: "naukri",
    label: "Naukri",
    badge: "India Bot",
    icon: Globe,
    placeholder: "Ask Naukri Bot (e.g. 'Optimize Naukri headline & recruiter DM')...",
    starters: [
      "Optimize my Naukri headline, key skills & recruiter outreach message",
      "Build Naukri India recruiter DM for Bengaluru Backend role",
    ],
  },
  {
    id: "linkedin",
    label: "LinkedIn",
    badge: "Referrals",
    icon: Linkedin,
    placeholder: "Ask LinkedIn Bot (e.g. 'Write <300c connection note for Stripe')...",
    starters: [
      "Find referrals at Stripe & write a <300-char LinkedIn connection note",
      "Generate LinkedIn Easy Apply summary & hiring manager message",
    ],
  },
  {
    id: "tailor",
    label: "Interview & Tailor",
    badge: "Prep Bot",
    icon: Mic,
    placeholder: "Ask Tailor / Interview Bot (e.g. 'Rewrite resume bullets for Swiggy')...",
    starters: [
      "Tailor my resume bullets and cover letter to my shortlisted role",
      "Start 4-round mock interview prep for Stripe",
    ],
  },
];

function ZapIconPlaceholder({ className }) {
  return <Sparkles className={className} />;
}

export default function FloatingBotDock({
  open = false,
  onToggleOpen,
  botMode = "",
  onChangeBotMode,
  messages = [],
  sending = false,
  onSendMessage,
  onUploadResumeInChat,
  onOpenAllActions,
  onOpenFullChat,
  providerLabel = "Live Tool-Use Career Agents",
}) {
  const [draft, setDraft] = useState("");
  const [copiedKey, setCopiedKey] = useState("");
  const [uploadingInChat, setUploadingInChat] = useState(false);
  const scrollRef = useRef(null);
  const fileRef = useRef(null);

  const currentBot = BOT_MODES.find((b) => b.id === botMode) || BOT_MODES[0];

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [open, messages, sending]);

  const handleSubmit = async (override) => {
    const text = (override ?? draft).trim();
    if (!text || sending) return;
    if (!override) setDraft("");
    await onSendMessage?.(text, botMode === "tailor" ? "" : botMode);
  };

  const copySnippet = (key, text) => {
    navigator.clipboard?.writeText(text || "");
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 1500);
  };

  return (
    <div className="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-40 flex flex-col items-end gap-2.5 max-w-[calc(100vw-1.5rem)]">
      {open && (
        <div
          role="dialog"
          aria-label="Floating AI Bots Dock"
          className="w-[calc(100vw-1.5rem)] sm:w-[420px] max-h-[78vh] rounded-3xl bg-white border border-slate-200/90 shadow-2xl shadow-slate-900/20 overflow-hidden flex flex-col fade-up"
        >
          {/* Dock Header */}
          <div className="pass-foil px-4 py-3 text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="h-8 w-8 rounded-xl bg-emerald-400/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
                <Bot className="h-4 w-4 text-emerald-300" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-extrabold tracking-tight flex items-center gap-1.5">
                  NeuralJobs AI Bots
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                </div>
                <div className="text-[10px] text-slate-300 truncate">{providerLabel}</div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {onOpenAllActions && (
                <button
                  type="button"
                  onClick={onOpenAllActions}
                  title="All Actions Command Spot (⌘K)"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/12 hover:bg-white/22 text-[10px] font-bold text-white transition"
                >
                  <Command className="h-3 w-3" /> Actions
                </button>
              )}
              {onOpenFullChat && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleOpen(false);
                    onOpenFullChat();
                  }}
                  title="Expand to full AI Agents tab"
                  className="p-1.5 rounded-full hover:bg-white/15 text-slate-200 hover:text-white transition"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onToggleOpen(false)}
                aria-label="Close AI Bots dock"
                className="p-1.5 rounded-full hover:bg-white/15 text-slate-200 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* 6-Bot Switcher Pills */}
          <div className="px-3 py-2 bg-slate-50 border-b border-slate-200/80 flex flex-wrap items-center gap-1">
            {BOT_MODES.map((mode) => {
              const active = botMode === mode.id;
              return (
                <button
                  key={mode.id || "all"}
                  type="button"
                  onClick={() => onChangeBotMode?.(mode.id)}
                  className={`px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-bold shrink-0 transition cursor-pointer ${
                    active
                      ? "bg-[#0F172A] text-white shadow-2xs"
                      : "bg-white border border-slate-200 text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>

          {/* Quick Starter Chips for Selected Bot */}
          <div className="px-3 py-2 bg-white border-b border-slate-100 flex flex-wrap gap-1.5">
            {currentBot.starters.map((s) => (
              <button
                key={s}
                type="button"
                disabled={sending}
                onClick={() => handleSubmit(s)}
                className="text-left px-2.5 py-1 rounded-full bg-emerald-50/70 hover:bg-emerald-100 border border-emerald-200/80 text-[10px] font-semibold text-emerald-950 transition"
              >
                {s}
              </button>
            ))}
          </div>

          {/* Chat Feed */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-[#F8FAFC] min-h-[210px] max-h-[340px]">
            {messages.length === 0 && (
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 text-xs text-slate-600 leading-relaxed">
                Pick a bot pill above (<strong>Hopin</strong>, <strong>Workday</strong>, <strong>Naukri</strong>, or{" "}
                <strong>LinkedIn</strong>) or ask any career question right from here without switching tabs.
              </div>
            )}
            {messages.slice(-10).map((msg) => {
              const isUser = msg.role === "user";
              const kit = msg.portal_kit || msg.metadata?.portal_kit;
              const copyTarget =
                kit?.connection_note || kit?.recruiter_dm || kit?.headline || kit?.referral_dm || kit?.apply_body || "";
              return (
                <div key={msg.id} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[90%] px-3.5 py-2.5 text-xs whitespace-pre-wrap leading-relaxed shadow-2xs ${
                      isUser
                        ? "rounded-2xl rounded-tr-sm bg-[#0F172A] text-white"
                        : "rounded-2xl rounded-tl-sm bg-white border border-slate-200 text-slate-800"
                    }`}
                  >
                    {!isUser && (
                      <div className="text-[10px] font-bold text-indigo-700 mb-1">
                        {msg.agent_name || msg.metadata?.provider || "NeuralJobs Bot"}
                      </div>
                    )}
                    <div>{msg.content}</div>
                    {!isUser && kit && (
                      <div className="mt-2 pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
                        {copyTarget && (
                          <button
                            type="button"
                            onClick={() => copySnippet(`bot-copy-${msg.id}`, copyTarget)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-[#0F172A]"
                          >
                            {copiedKey === `bot-copy-${msg.id}` ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                            {copiedKey === `bot-copy-${msg.id}` ? "Copied!" : "Copy Key Output"}
                          </button>
                        )}
                        {(kit.search_links || []).slice(0, 2).map((lnk) => (
                          <a
                            key={lnk.label}
                            href={lnk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[10px] font-bold text-emerald-900"
                          >
                            <ExternalLink className="h-2.5 w-2.5" /> {lnk.label}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {sending && (
              <div className="flex justify-start">
                <div className="px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs text-slate-500 flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-600 animate-spin" /> Running {currentBot.label} Bot...
                </div>
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmit();
            }}
            className="p-2.5 bg-white border-t border-slate-200 flex items-center gap-1.5"
          >
            {onUploadResumeInChat && (
              <>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.docx,.txt,.md"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    setUploadingInChat(true);
                    try {
                      await onUploadResumeInChat(f);
                    } finally {
                      setUploadingInChat(false);
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={uploadingInChat || sending}
                  onClick={() => fileRef.current?.click()}
                  title="Upload Resume (PDF/DOCX/TXT) to build Profile & Match Jobs"
                  aria-label="Upload resume into Live Chat"
                  className="p-2 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 transition shrink-0"
                >
                  <Paperclip className={`h-3.5 w-3.5 ${uploadingInChat ? "animate-spin" : ""}`} />
                </button>
              </>
            )}
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={uploadingInChat ? "Building profile & matching jobs..." : currentBot.placeholder}
              className="flex-1 min-w-0 px-3.5 py-2 rounded-full bg-slate-100 focus:bg-white border border-transparent focus:border-[#0F172A] text-xs focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || uploadingInChat || !draft.trim()}
              aria-label="Send message to AI Bot"
              className="p-2.5 rounded-full bg-[#0F172A] hover:bg-slate-800 disabled:opacity-40 text-white transition shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Persistent Bottom-Right Orb Toggle */}
      <button
        type="button"
        onClick={() => onToggleOpen(!open)}
        className="cta-shimmer inline-flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-[#0F172A] via-[#1E1B4B] to-[#0F172A] text-white text-xs font-extrabold shadow-xl shadow-slate-900/25 border border-emerald-400/35 hover:scale-[1.02] transition cursor-pointer"
      >
        <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
        <MessageSquare className="h-4 w-4 text-emerald-300" />
        <span>{open ? "Hide AI Bots" : "AI Bots · Workday / Naukri / LinkedIn"}</span>
      </button>
    </div>
  );
}
