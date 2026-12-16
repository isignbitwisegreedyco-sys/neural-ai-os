import React, { useEffect, useRef, useState } from "react";
import {
  CheckCheck,
  Cpu,
  FileText,
  Paperclip,
  Send,
  Sparkles,
  UserCheck,
  Zap,
} from "lucide-react";

const QUICK_REPLIES = [
  "Find hidden remote roles matching my profile",
  "How should I pitch myself in a 3-line referral?",
  "Check my uploaded resume and skills",
  "Review my 4-level permission guardrails",
];

export default function WhatsAppChatView({
  messages,
  input,
  setInput,
  sending,
  handleSend,
  handleFileUpload,
  chatNotice,
  documents,
  jobData,
  referrals,
  isCloudDemo,
  onJumpReels,
}) {
  const [channel, setChannel] = useState("copilot");
  const fileRef = useRef(null);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const savedJobs = (jobData.jobs || []).filter((j) => j.status === "saved" || j.status === "applied");

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[76vh] pb-16">
      {/* Left WhatsApp-Style Conversation Sidebar */}
      <aside className="lg:col-span-4 glass-panel rounded-3xl p-3 flex flex-col gap-2 overflow-y-auto">
        <div className="px-2.5 pt-1 pb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold tracking-tight">Career Chats</h2>
          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-400/15 text-emerald-400 border border-emerald-400/30">
            {isCloudDemo ? "Cloud AI" : "Local Llama 3.2"}
          </span>
        </div>

        <button
          onClick={() => setChannel("copilot")}
          className={`w-full p-3 rounded-2xl flex items-center gap-3 text-left transition ${
            channel === "copilot"
              ? "bg-gradient-to-r from-cyan-500/20 to-indigo-500/20 border border-cyan-400/40"
              : "hover:bg-slate-800/40 border border-transparent"
          }`}
        >
          <div className="relative h-11 w-11 rounded-full bg-gradient-to-br from-cyan-400 to-indigo-500 flex items-center justify-center text-slate-950 shrink-0">
            <Cpu className="h-5 w-5" />
            <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-400 ring-2 ring-slate-950" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold truncate">Neural Career Copilot</span>
              <span className="text-[10px] opacity-60">Now</span>
            </div>
            <p className="text-[11px] opacity-70 truncate mt-0.5">
              {messages[messages.length - 1]?.content || "Ready to hunt roles worldwide"}
            </p>
          </div>
        </button>

        <button
          onClick={() => setChannel("drops")}
          className={`w-full p-3 rounded-2xl flex items-center gap-3 text-left transition ${
            channel === "drops"
              ? "bg-gradient-to-r from-amber-500/20 to-pink-500/20 border border-amber-400/40"
              : "hover:bg-slate-800/40 border border-transparent"
          }`}
        >
          <div className="h-11 w-11 rounded-full bg-gradient-to-br from-amber-400 to-rose-500 flex items-center justify-center text-slate-950 shrink-0">
            <Zap className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">Saved & Applied Drops</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-cyan-400/20 text-cyan-300 font-bold">
                {savedJobs.length}
              </span>
            </div>
            <p className="text-[11px] opacity-70 truncate mt-0.5">Quick-access shortlist from Reels</p>
          </div>
        </button>

        <button
          onClick={() => setChannel("referrals")}
          className={`w-full p-3 rounded-2xl flex items-center gap-3 text-left transition ${
            channel === "referrals"
              ? "bg-gradient-to-r from-indigo-500/20 to-purple-500/20 border border-indigo-400/40"
              : "hover:bg-slate-800/40 border border-transparent"
          }`}
        >
          <div className="h-11 w-11 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-slate-950 shrink-0">
            <UserCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">Warm Referrals</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-400/20 text-indigo-300 font-bold">
                {referrals.length}
              </span>
            </div>
            <p className="text-[11px] opacity-70 truncate mt-0.5">Insider outreach threads</p>
          </div>
        </button>

        {/* Active Resume Context Pill */}
        <div className="mt-auto p-3 rounded-2xl bg-slate-950/45 border border-white/10 space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider opacity-60">Grounded Context</div>
          {documents.length === 0 ? (
            <p className="text-[11px] opacity-70">Attach your resume with the paperclip button below.</p>
          ) : (
            documents.slice(0, 3).map((d) => (
              <div key={d.id} className="flex items-center gap-2 text-[11px] truncate">
                <FileText className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                <span className="truncate">{d.filename}</span>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Right WhatsApp-Style Chat Canvas */}
      <section className="lg:col-span-8 glass-panel rounded-3xl flex flex-col overflow-hidden">
        {/* Chat Header */}
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-cyan-400 to-indigo-500 flex items-center justify-center text-slate-950">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-bold leading-tight">
                {channel === "copilot"
                  ? "Neural Career Copilot"
                  : channel === "drops"
                  ? "Saved & Applied Drops"
                  : "Warm Referrals Thread"}
              </div>
              <div className="text-[11px] text-emerald-400 flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {sending ? "typing..." : isCloudDemo ? "online · instant cloud demo" : "online · local Llama 3.2 ready"}
              </div>
            </div>
          </div>
          <button
            onClick={onJumpReels}
            className="text-xs px-3 py-1.5 rounded-xl bg-cyan-400/15 hover:bg-cyan-400/25 text-cyan-300 font-semibold transition"
          >
            Back to Reels →
          </button>
        </div>

        {/* Messages Body */}
        {channel === "copilot" ? (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {messages.map((msg) => {
                const isUser = msg.role === "user";
                return (
                  <div key={msg.id} className={`flex ${isUser ? "justify-end" : "justify-start"} animate-spring`}>
                    <div
                      className={`max-w-[82%] px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed shadow-md ${
                        isUser
                          ? "rounded-2xl rounded-tr-sm bg-gradient-to-br from-cyan-500/30 to-indigo-500/30 border border-cyan-400/35"
                          : "rounded-2xl rounded-tl-sm bg-slate-950/65 border border-white/10"
                      }`}
                    >
                      {!isUser && (
                        <div className="text-[10px] font-bold text-cyan-400 mb-1">{msg.agent_name}</div>
                      )}
                      <div>{msg.content}</div>
                      <div className="flex items-center justify-end gap-1 mt-1.5 text-[10px] opacity-55">
                        <span>{new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                        {isUser && <CheckCheck className="h-3.5 w-3.5 text-cyan-400" />}
                      </div>
                    </div>
                  </div>
                );
              })}

              {sending && (
                <div className="flex justify-start">
                  <div className="px-4 py-3 rounded-2xl rounded-tl-sm bg-slate-950/65 border border-white/10 flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-cyan-400 typing-dot" />
                    <span className="h-2 w-2 rounded-full bg-cyan-400 typing-dot" />
                    <span className="h-2 w-2 rounded-full bg-cyan-400 typing-dot" />
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>

            {chatNotice && (
              <div className="mx-5 mb-2 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs">
                {chatNotice}
              </div>
            )}

            {/* Quick Reply Pills */}
            <div className="px-5 pb-2 flex gap-2 overflow-x-auto">
              {QUICK_REPLIES.map((q) => (
                <button
                  key={q}
                  onClick={() => handleSend(q)}
                  className="shrink-0 text-[11px] px-3 py-1.5 rounded-full bg-slate-950/55 hover:bg-cyan-400/20 border border-white/10 hover:border-cyan-400/40 transition"
                >
                  {q}
                </button>
              ))}
            </div>

            {/* WhatsApp-Style Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="p-3.5 border-t border-white/10 flex items-center gap-2"
            >
              <input
                ref={fileRef}
                type="file"
                className="hidden"
                accept=".pdf,.docx,.txt,.md,.csv,.json,.py,.js,.jsx"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileUpload(f, true, "chat");
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="p-2.5 rounded-full hover:bg-slate-800/60 transition opacity-80 hover:opacity-100"
                title="Attach your Resume (PDF/DOCX/TXT)"
              >
                <Paperclip className="h-4 w-4" />
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Message Neural Copilot... (ask for roles, resume tips, or referrals)"
                className="flex-1 px-4 py-2.5 rounded-full bg-slate-950/60 border border-white/10 focus:border-cyan-400 focus:outline-none text-sm"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="p-3 rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 disabled:opacity-40 shadow-lg shadow-cyan-500/20 hover:scale-105 active:scale-95 transition"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </>
        ) : channel === "drops" ? (
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {savedJobs.length === 0 ? (
              <p className="text-xs opacity-70 text-center pt-10">
                Save or apply to any job in Job Reels and it will appear right here.
              </p>
            ) : (
              savedJobs.map((j) => (
                <div key={j.id} className="p-4 rounded-2xl bg-slate-950/55 border border-white/10 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold">{j.title} · <span className="text-cyan-400">{j.company}</span></div>
                    <div className="text-xs opacity-70 mt-0.5">{j.location} · {j.match_score}% Match</div>
                  </div>
                  <span className="text-[10px] uppercase font-bold px-2.5 py-1 rounded-full bg-emerald-400/20 text-emerald-300">
                    {j.status}
                  </span>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {referrals.length === 0 ? (
              <p className="text-xs opacity-70 text-center pt-10">
                Draft a Warm Referral from any card in Job Reels to track your outreach here.
              </p>
            ) : (
              referrals.map((r) => (
                <div key={r.id} className="p-4 rounded-2xl bg-slate-950/55 border border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold">{r.referrer_name} ({r.company})</span>
                    <span className="uppercase px-2 py-0.5 rounded-full bg-indigo-400/20 text-indigo-300 font-bold text-[10px]">
                      {r.status}
                    </span>
                  </div>
                  <p className="text-xs opacity-80 whitespace-pre-wrap">{r.body}</p>
                </div>
              ))
            )}
          </div>
        )}
      </section>
    </div>
  );
}
