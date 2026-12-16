import React, { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Briefcase,
  Check,
  CheckCheck,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Home,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  Paperclip,
  Plus,
  Radar,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  User,
  UserPlus,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { id: "home", label: "Home", icon: Home },
  { id: "radar", label: "Hidden Radar", icon: Radar },
  { id: "tracker", label: "Applications", icon: Briefcase },
  { id: "profile", label: "Profile & CV", icon: User },
];

const LLM_MODES = [
  { id: "auto", label: "Auto" },
  { id: "ollama", label: "Llama" },
  { id: "gemini", label: "Gemini" },
];

export default function WorkspaceApp({
  user,
  onLogout,
  isCloudDemo,
  onRefresh,
  jobData,
  hiddenRadar,
  referrals,
  messages,
  documents,
  permissions,
  diagnostics,
  profileForm,
  setProfileForm,
  handleSaveProfile,
  jobForm,
  setJobForm,
  handleAddJob,
  handleJobStatus,
  handleApplyWithMe,
  applyDraft,
  setApplyDraft,
  refTargetJob,
  setRefTargetJob,
  refForm,
  setRefForm,
  handleCreateReferralDraft,
  activeReferralDraft,
  setActiveReferralDraft,
  handleReferralStatus,
  openMailtoDraft,
  openRadarQuery,
  jobNotice,
  setJobNotice,
  input,
  setInput,
  sending,
  handleSend,
  chatNotice,
  llmMode = "auto",
  hasGeminiKey = false,
  onChangeLlmMode,
  onSaveGeminiKey,
  handleFileUpload,
  handleDeleteDoc,
  fileNotice,
  browserUrl,
  setBrowserUrl,
  browsing,
  browseResult,
  handleBrowseWeb,
  formValues,
  setFormValues,
  handleAutoFillProfile,
  confirmL3,
  setConfirmL3,
  filling,
  handleFillForm,
  browserNotice,
}) {
  const [tab, setTab] = useState("home");
  const [showAddJob, setShowAddJob] = useState(false);
  const [radarMode, setRadarMode] = useState("xray");
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const chatFileRef = useRef(null);
  const chatScrollRef = useRef(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const activeJobs = (jobData.jobs || []).filter((j) => j.status !== "skipped");
  const trackedJobs = activeJobs.filter((j) => j.status !== "discovered");
  const activeResume = documents.find((d) => d.is_resume);

  const handleOmnibox = (e) => {
    e.preventDefault();
    const q = browserUrl.trim();
    if (!q) return;
    if (q.includes(".") && !q.includes(" ")) {
      setRadarMode("form");
      handleBrowseWeb(e);
    } else {
      openRadarQuery(q);
    }
  };

  return (
    <div className="min-h-screen bg-[#fafaf9] text-[#111111] flex flex-col">
      {/* Crisp White Top App Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-stone-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-xl bg-[#111111] text-white flex items-center justify-center font-bold text-sm">
              N
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm tracking-tight">NeuralJobs</span>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {isCloudDemo ? "Live Web" : llmMode === "gemini" ? "Gemini API" : llmMode === "ollama" ? "Llama 3.2" : "Llama · Gemini"}
                </span>
              </div>
              <div className="text-[11px] text-stone-500 hidden sm:block">
                {jobData.profile?.target_role || "Any Role"} · {jobData.profile?.target_location || "Worldwide / Remote"}
              </div>
            </div>
          </div>

          {/* Clean Center Navigation */}
          <nav className="hidden md:flex items-center gap-1 bg-stone-100 p-1 rounded-full">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                    active ? "bg-white text-[#111111] shadow-xs" : "text-stone-600 hover:text-[#111111]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right User Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={onRefresh}
              title="Refresh"
              className="p-2 rounded-full text-stone-500 hover:text-[#111111] hover:bg-stone-100 transition"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              onClick={() => setTab("profile")}
              className="hidden sm:inline-flex items-center gap-2 pl-2 pr-3 py-1 rounded-full bg-stone-100 hover:bg-stone-200/80 text-xs font-semibold transition"
            >
              <span className="h-6 w-6 rounded-full bg-[#111111] text-white flex items-center justify-center text-[11px]">
                {(user?.name || "U").slice(0, 1).toUpperCase()}
              </span>
              <span className="max-w-[90px] truncate">{user?.name || "Account"}</span>
            </button>
            <button
              onClick={onLogout}
              title="Back to Welcome / Log out"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-stone-200 hover:bg-stone-100 text-xs font-semibold text-stone-600 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>

        {/* Mobile Bottom-Friendly Tab Strip */}
        <div className="md:hidden border-t border-stone-100 px-3 py-2 flex items-center justify-around">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex flex-col items-center gap-0.5 text-[11px] font-semibold ${
                  active ? "text-[#111111]" : "text-stone-400"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">
        {jobNotice && (
          <div className="mb-4 px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center justify-between fade-up">
            <span>{jobNotice}</span>
            <button onClick={() => setJobNotice("")} className="text-emerald-700 hover:text-emerald-950">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* TAB 1: HOME — HOPIN-STYLE TODAY'S DROP + LIVE CHAT */}
        {tab === "home" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Today's Drop Feed (7 cols) */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight">Today&apos;s drop</h1>
                  <p className="text-xs text-stone-500 mt-0.5">
                    {activeJobs.length} global roles matched to your profile · Zero blind sends
                  </p>
                </div>
                <button
                  onClick={() => setShowAddJob(!showAddJob)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111111] hover:bg-stone-800 text-white text-xs font-semibold transition"
                >
                  <Plus className="h-3.5 w-3.5" /> Add role
                </button>
              </div>

              {showAddJob && (
                <form
                  onSubmit={(e) => {
                    handleAddJob(e);
                    setShowAddJob(false);
                  }}
                  className="surface-card rounded-2xl p-4 space-y-3 fade-up"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">Add a role from LinkedIn, X, or any portal</span>
                    <button type="button" onClick={() => setShowAddJob(false)}>
                      <X className="h-4 w-4 text-stone-400" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <input
                      type="text"
                      required
                      value={jobForm.title}
                      onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                      placeholder="Role title"
                      className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
                    />
                    <input
                      type="text"
                      required
                      value={jobForm.company}
                      onChange={(e) => setJobForm({ ...jobForm, company: e.target.value })}
                      placeholder="Company name"
                      className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={jobForm.location}
                      onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })}
                      placeholder="Location (Worldwide / Remote)"
                      className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
                    />
                    <select
                      value={jobForm.source}
                      onChange={(e) => setJobForm({ ...jobForm, source: e.target.value })}
                      className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
                    >
                      <option>LinkedIn Post (Hidden)</option>
                      <option>X / Twitter Post (Hidden)</option>
                      <option>Direct Company Careers</option>
                      <option>Wellfound</option>
                    </select>
                  </div>
                  <button type="submit" className="px-4 py-2 rounded-xl bg-[#111111] text-white text-xs font-semibold">
                    Score &amp; add to drop
                  </button>
                </form>
              )}

              {/* Apply-with-Me Review Drawer */}
              {applyDraft && (
                <div className="surface-card rounded-2xl p-5 border-stone-300 space-y-3 fade-up">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Apply with me · Review before sending
                      </span>
                      <h3 className="text-sm font-bold mt-1.5">
                        {applyDraft.role_title} at {applyDraft.company}
                      </h3>
                    </div>
                    <button onClick={() => setApplyDraft(null)} className="text-stone-400 hover:text-stone-700">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="text-xs text-stone-600">
                    <strong>Subject:</strong> {applyDraft.subject}
                  </div>
                  <textarea
                    rows={6}
                    value={applyDraft.body}
                    onChange={(e) => setApplyDraft({ ...applyDraft, body: e.target.value })}
                    className="w-full p-3 rounded-xl bg-stone-50 border border-stone-200 text-xs font-mono text-stone-800 focus:bg-white focus:border-[#111111] focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-stone-500">Attach: <strong>{applyDraft.resume_filename}</strong></span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => {
                          navigator.clipboard?.writeText(`Subject: ${applyDraft.subject}\n\n${applyDraft.body}`);
                          setJobNotice("Copied tailored application email.");
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 font-semibold"
                      >
                        <Copy className="h-3.5 w-3.5" /> Copy
                      </button>
                      <button
                        onClick={() => openMailtoDraft(applyDraft.recipient_email, applyDraft.subject, applyDraft.body)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 font-semibold"
                      >
                        <Mail className="h-3.5 w-3.5" /> Open Gmail
                      </button>
                      <button
                        onClick={() => handleApplyWithMe(applyDraft.job_id, true)}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#111111] hover:bg-stone-800 text-white font-semibold"
                      >
                        <Check className="h-3.5 w-3.5" /> Mark applied
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Warm Referral Composer */}
              {refTargetJob && (
                <form onSubmit={handleCreateReferralDraft} className="surface-card rounded-2xl p-5 space-y-3 fade-up">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold">
                      Warm referral · {refTargetJob.title} at {refTargetJob.company}
                    </h3>
                    <button type="button" onClick={() => setRefTargetJob(null)} className="text-stone-400">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <input
                      type="text"
                      required
                      value={refForm.referrer_name}
                      onChange={(e) => setRefForm({ ...refForm, referrer_name: e.target.value })}
                      placeholder="Referrer name"
                      className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                    />
                    <input
                      type="email"
                      value={refForm.referrer_email}
                      onChange={(e) => setRefForm({ ...refForm, referrer_email: e.target.value })}
                      placeholder="Email (optional)"
                      className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                    />
                    <input
                      type="text"
                      value={refForm.post_context}
                      onChange={(e) => setRefForm({ ...refForm, post_context: e.target.value })}
                      placeholder="What they posted"
                      className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                    />
                  </div>
                  <button type="submit" className="px-4 py-2 rounded-xl bg-[#111111] text-white text-xs font-semibold">
                    Write 3-line referral note
                  </button>
                </form>
              )}

              {activeReferralDraft && (
                <div className="surface-card rounded-2xl p-5 space-y-3 fade-up">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold">
                      Referral note → {activeReferralDraft.referrer_name} ({activeReferralDraft.company})
                    </h3>
                    <button onClick={() => setActiveReferralDraft(null)} className="text-stone-400">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <pre className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-xs whitespace-pre-wrap font-mono text-stone-800">
                    {activeReferralDraft.body}
                  </pre>
                  <div className="flex justify-end gap-2 text-xs">
                    <button
                      onClick={() => openMailtoDraft(activeReferralDraft.referrer_email, activeReferralDraft.subject, activeReferralDraft.body)}
                      className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 font-semibold"
                    >
                      Open Gmail
                    </button>
                    <button
                      onClick={() => {
                        handleReferralStatus(activeReferralDraft.id, "sent");
                        setActiveReferralDraft(null);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-[#111111] text-white font-semibold"
                    >
                      Mark referral sent
                    </button>
                  </div>
                </div>
              )}

              {/* Clean Job Cards List */}
              <div className="space-y-3">
                {activeJobs.map((job) => {
                  const isHidden = String(job.source || "").toLowerCase().includes("hidden");
                  const isSaved = job.status === "saved";
                  const isApplied = job.status === "applied" || job.status === "interview";

                  return (
                    <article key={job.id} className="surface-card surface-card-hover rounded-2xl p-5 space-y-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-stone-500">{job.company}</span>
                            {isHidden && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                                Hidden · Early bird
                              </span>
                            )}
                            {isApplied && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Applied ✓
                              </span>
                            )}
                          </div>
                          <h2 className="text-base font-bold text-[#111111]">{job.title}</h2>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" /> {job.location}
                            </span>
                            <span>· {job.sponsorship_note || "Open globally"}</span>
                          </div>
                        </div>
                        <span className="shrink-0 text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {job.match_score || 90}% match
                        </span>
                      </div>

                      {job.match_reasons && (
                        <p className="text-xs text-stone-600 bg-stone-50 border border-stone-100 rounded-xl px-3 py-2 leading-relaxed">
                          {job.match_reasons}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleApplyWithMe(job.id, false)}
                            className="px-4 py-2 rounded-xl bg-[#111111] hover:bg-stone-800 text-white text-xs font-semibold transition"
                          >
                            Auto apply
                          </button>
                          <button
                            onClick={() => {
                              setRefTargetJob(job);
                              setApplyDraft(null);
                            }}
                            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold transition"
                          >
                            <UserPlus className="h-3.5 w-3.5" /> Referral
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleJobStatus(job.id, isSaved ? "discovered" : "saved")}
                            className={`p-2 rounded-xl border text-xs transition ${
                              isSaved
                                ? "bg-stone-900 border-stone-900 text-white"
                                : "border-stone-200 text-stone-500 hover:text-[#111111]"
                            }`}
                            title={isSaved ? "Saved" : "Save"}
                          >
                            <Bookmark className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleJobStatus(job.id, "skipped")}
                            className="p-2 rounded-xl border border-stone-200 text-stone-400 hover:text-rose-600 hover:border-rose-200 transition"
                            title="Skip"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>

            {/* Right: Clean WhatsApp-Style Live Chat Panel (5 cols) */}
            <aside className="lg:col-span-5 lg:sticky lg:top-22 surface-card rounded-3xl overflow-hidden flex flex-col h-[74vh]">
              <div className="px-4 py-3 border-b border-stone-100 flex items-center justify-between gap-2 bg-white">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-8 w-8 rounded-full bg-[#111111] text-white flex items-center justify-center font-bold text-xs shrink-0">
                    N
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">NeuralJobs Copilot</div>
                    <div className="text-[11px] text-emerald-600 font-medium truncate">
                      {sending
                        ? "typing..."
                        : isCloudDemo
                        ? "online"
                        : llmMode === "gemini"
                        ? "online · Gemini API"
                        : llmMode === "ollama"
                        ? "online · Llama 3.2"
                        : "online · Auto (Llama → Gemini)"}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="flex items-center p-0.5 rounded-full bg-stone-100 border border-stone-200">
                    {LLM_MODES.map((m) => {
                      const active = llmMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onChangeLlmMode?.(m.id)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-semibold transition ${
                            active ? "bg-[#111111] text-white shadow-2xs" : "text-stone-600 hover:text-[#111111]"
                          }`}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowKeyBox((v) => !v)}
                    title={hasGeminiKey ? "Gemini API key saved (click to update)" : "Add Gemini API key"}
                    className={`p-1.5 rounded-full border transition ${
                      hasGeminiKey
                        ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                        : "bg-stone-50 border-stone-200 text-stone-500 hover:text-[#111111]"
                    }`}
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {showKeyBox && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!geminiKeyInput.trim()) return;
                    onSaveGeminiKey?.(geminiKeyInput);
                    setGeminiKeyInput("");
                    setShowKeyBox(false);
                  }}
                  className="px-4 py-2.5 border-b border-stone-100 bg-stone-50 flex items-center gap-2"
                >
                  <input
                    type="password"
                    value={geminiKeyInput}
                    onChange={(e) => setGeminiKeyInput(e.target.value)}
                    placeholder="Paste GEMINI_API_KEY..."
                    className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-stone-200 focus:border-[#111111] focus:outline-none text-xs"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-xl bg-[#111111] text-white text-xs font-semibold hover:bg-stone-800 transition"
                  >
                    Save
                  </button>
                </form>
              )}

              <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#f7f7f5]">
                {messages.map((msg) => {
                  const isUser = msg.role === "user";
                  return (
                    <div key={msg.id} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[85%] px-3.5 py-2.5 text-xs whitespace-pre-wrap leading-relaxed shadow-2xs ${
                          isUser
                            ? "rounded-2xl rounded-tr-sm bg-[#111111] text-white"
                            : "rounded-2xl rounded-tl-sm bg-white border border-stone-200 text-stone-800"
                        }`}
                      >
                        <div>{msg.content}</div>
                        <div className={`flex items-center justify-end gap-1 mt-1 text-[10px] ${isUser ? "text-stone-400" : "text-stone-400"}`}>
                          <span>{new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                          {isUser && <CheckCheck className="h-3 w-3 text-emerald-400" />}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {sending && (
                  <div className="flex justify-start">
                    <div className="px-3.5 py-2.5 rounded-2xl bg-white border border-stone-200 flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-stone-400 typing-dot" />
                      <span className="h-1.5 w-1.5 rounded-full bg-stone-400 typing-dot" />
                      <span className="h-1.5 w-1.5 rounded-full bg-stone-400 typing-dot" />
                    </div>
                  </div>
                )}

              </div>

              {chatNotice && (
                <div className="px-4 py-2 bg-emerald-50 border-t border-emerald-100 text-[11px] text-emerald-800">
                  {chatNotice}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="p-3 bg-white border-t border-stone-100 flex items-center gap-2"
              >
                <input
                  ref={chatFileRef}
                  type="file"
                  className="hidden"
                  accept=".pdf,.docx,.txt,.md"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileUpload(f, true, "chat");
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => chatFileRef.current?.click()}
                  title="Upload resume"
                  className="p-2 rounded-full text-stone-500 hover:bg-stone-100 hover:text-[#111111]"
                >
                  <Paperclip className="h-4 w-4" />
                </button>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask for hidden jobs, resume tips, referrals..."
                  className="flex-1 px-3.5 py-2 rounded-full bg-stone-100 focus:bg-white border border-transparent focus:border-stone-300 text-xs focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="p-2.5 rounded-full bg-[#111111] hover:bg-stone-800 disabled:opacity-40 text-white transition"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </aside>
          </div>
        )}

        {/* TAB 2: HIDDEN RADAR & SMART BROWSER */}
        {tab === "radar" && (
          <div className="space-y-5 fade-up">
            <div className="surface-card rounded-3xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-extrabold tracking-tight">Hidden jobs radar &amp; form auto-fill</h1>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Search fresh hiring-manager posts on LinkedIn &amp; X or paste any career portal URL to auto-fill safely.
                  </p>
                </div>
                <div className="flex gap-1 bg-stone-100 p-1 rounded-full text-xs font-semibold">
                  <button
                    onClick={() => setRadarMode("xray")}
                    className={`px-3.5 py-1.5 rounded-full ${radarMode === "xray" ? "bg-white shadow-xs" : "text-stone-500"}`}
                  >
                    Hidden X-Ray
                  </button>
                  <button
                    onClick={() => setRadarMode("form")}
                    className={`px-3.5 py-1.5 rounded-full ${radarMode === "form" ? "bg-white shadow-xs" : "text-stone-500"}`}
                  >
                    Form Auto-Fill
                  </button>
                </div>
              </div>

              <form onSubmit={handleOmnibox} className="flex gap-2">
                <div className="flex-1 flex items-center gap-2 px-4 py-2.5 rounded-full bg-stone-50 border border-stone-200 focus-within:bg-white focus-within:border-[#111111]">
                  <Search className="h-4 w-4 text-stone-400 shrink-0" />
                  <input
                    type="text"
                    value={browserUrl}
                    onChange={(e) => setBrowserUrl(e.target.value)}
                    placeholder="Paste a job application URL (e.g., httpbin.org/forms/post) or search hidden roles..."
                    className="flex-1 bg-transparent text-xs focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={browsing}
                  className="px-5 py-2.5 rounded-full bg-[#111111] hover:bg-stone-800 text-white text-xs font-semibold"
                >
                  {browsing ? "Scanning..." : "Go"}
                </button>
              </form>
            </div>

            {radarMode === "xray" ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(hiddenRadar.presets || []).map((p) => (
                  <div key={p.id} className="surface-card surface-card-hover rounded-2xl p-5 flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {p.badge}
                        </span>
                        <span className="text-stone-400 font-medium">{p.platform}</span>
                      </div>
                      <h3 className="text-sm font-bold">{p.label}</h3>
                      <p className="text-xs text-stone-600">{p.why}</p>
                      <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 font-mono text-[11px] text-stone-600 break-all">
                        {p.query}
                      </div>
                    </div>
                    <button
                      onClick={() => openRadarQuery(p.query)}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#111111] hover:bg-stone-800 text-white text-xs font-semibold transition"
                    >
                      Search past 7 days <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="surface-card rounded-3xl p-6 space-y-4">
                {browserNotice && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                    {browserNotice}
                  </div>
                )}
                {!browseResult ? (
                  <div className="text-center py-8 space-y-3">
                    <Globe className="h-8 w-8 mx-auto text-stone-400" />
                    <p className="text-xs text-stone-500">Enter any URL above and click Go to detect fields.</p>
                    <button
                      onClick={handleBrowseWeb}
                      className="px-4 py-2 rounded-full bg-[#111111] text-white text-xs font-semibold"
                    >
                      Test demo application form
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold">{browseResult.page_title}</h3>
                      <button
                        type="button"
                        onClick={handleAutoFillProfile}
                        className="px-3.5 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-xs font-semibold"
                      >
                        Auto-fill from profile
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {(browseResult.fields || []).map((f) => (
                        <div key={f.selector} className="space-y-1">
                          <label className="text-[11px] font-semibold text-stone-600">{f.label}</label>
                          <input
                            type="text"
                            value={formValues[f.selector] || ""}
                            onChange={(e) => setFormValues({ ...formValues, [f.selector]: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                          />
                        </div>
                      ))}
                    </div>
                    <label className="flex items-center gap-2 text-xs text-stone-700 pt-2 border-t border-stone-100">
                      <input type="checkbox" checked={confirmL3} onChange={(e) => setConfirmL3(e.target.checked)} />
                      <ShieldCheck className="h-4 w-4 text-emerald-600" />
                      Level 3 confirmation: allow submitting this form
                    </label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={filling}
                        onClick={() => handleFillForm(false)}
                        className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-semibold"
                      >
                        Safe preview (L2)
                      </button>
                      <button
                        type="button"
                        disabled={filling || !confirmL3}
                        onClick={() => handleFillForm(true)}
                        className="px-4 py-2 rounded-xl bg-[#111111] disabled:opacity-40 text-white text-xs font-semibold"
                      >
                        Fill &amp; submit (L3)
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: APPLICATIONS & REFERRALS TRACKER */}
        {tab === "tracker" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 fade-up">
            <div className="surface-card rounded-3xl p-5 space-y-4">
              <h2 className="text-lg font-extrabold tracking-tight">Applications ({trackedJobs.length})</h2>
              {trackedJobs.length === 0 ? (
                <p className="text-xs text-stone-500 py-6 text-center">
                  Save or apply to roles from Home to track them here.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {trackedJobs.map((j) => (
                    <div key={j.id} className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold truncate">{j.title}</div>
                        <div className="text-stone-500 truncate">{j.company} · {j.location}</div>
                      </div>
                      <select
                        value={j.status}
                        onChange={(e) => handleJobStatus(j.id, e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-semibold"
                      >
                        <option value="saved">Saved</option>
                        <option value="applied">Applied</option>
                        <option value="interview">Interview</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="surface-card rounded-3xl p-5 space-y-4">
              <h2 className="text-lg font-extrabold tracking-tight">Warm referrals ({referrals.length})</h2>
              {referrals.length === 0 ? (
                <p className="text-xs text-stone-500 py-6 text-center">
                  Click Referral on any job card to draft and track warm referral requests.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {referrals.map((r) => (
                    <div key={r.id} className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold truncate">{r.referrer_name} · {r.company}</div>
                        <div className="text-stone-500 truncate">{r.role_title}</div>
                      </div>
                      <select
                        value={r.status}
                        onChange={(e) => handleReferralStatus(r.id, e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-semibold"
                      >
                        <option value="drafted">Drafted</option>
                        <option value="sent">Sent</option>
                        <option value="replied">Replied</option>
                        <option value="referred">Referred</option>
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: PROFILE, RESUME & SAFETY */}
        {tab === "profile" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 fade-up">
            <form onSubmit={handleSaveProfile} className="lg:col-span-7 surface-card rounded-3xl p-6 space-y-4">
              <div>
                <h2 className="text-lg font-extrabold tracking-tight">Global candidate profile</h2>
                <p className="text-xs text-stone-500">Drives job matching, Hidden Radar queries, and tailored Gmail drafts.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="font-semibold text-stone-600">Full name</label>
                  <input
                    type="text"
                    value={profileForm.candidate_name}
                    onChange={(e) => setProfileForm({ ...profileForm, candidate_name: e.target.value })}
                    placeholder="Your name"
                    className="w-full px-3 py-2.5 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-stone-600">Email</label>
                  <input
                    type="email"
                    value={profileForm.candidate_email}
                    onChange={(e) => setProfileForm({ ...profileForm, candidate_email: e.target.value })}
                    placeholder="you@example.com"
                    className="w-full px-3 py-2.5 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-stone-600">Target role</label>
                  <input
                    type="text"
                    value={profileForm.target_role}
                    onChange={(e) => setProfileForm({ ...profileForm, target_role: e.target.value })}
                    placeholder="Any Role"
                    className="w-full px-3 py-2.5 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-stone-600">Target location</label>
                  <input
                    type="text"
                    value={profileForm.target_location}
                    onChange={(e) => setProfileForm({ ...profileForm, target_location: e.target.value })}
                    placeholder="Worldwide / Remote"
                    className="w-full px-3 py-2.5 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="font-semibold text-stone-600">Skills &amp; highlights</label>
                  <input
                    type="text"
                    value={profileForm.skills_summary}
                    onChange={(e) => setProfileForm({ ...profileForm, skills_summary: e.target.value })}
                    placeholder="React, Python, Product Strategy, Analytics..."
                    className="w-full px-3 py-2.5 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none"
                  />
                </div>
              </div>
              <button type="submit" className="px-5 py-2.5 rounded-full bg-[#111111] hover:bg-stone-800 text-white text-xs font-semibold">
                Save profile
              </button>
            </form>

            <div className="lg:col-span-5 space-y-5">
              <div className="surface-card rounded-3xl p-6 space-y-4">
                <h3 className="text-sm font-extrabold">Resume &amp; files ({documents.length})</h3>
                {fileNotice && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                    {fileNotice}
                  </div>
                )}
                <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-stone-200 hover:border-[#111111] rounded-2xl cursor-pointer transition bg-stone-50">
                  <Upload className="h-5 w-5 text-stone-600 mb-1.5" />
                  <span className="text-xs font-semibold">Upload resume (PDF or DOCX)</span>
                  <input
                    type="file"
                    className="hidden"
                    accept=".pdf,.docx,.txt,.md"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFileUpload(f, true, "files");
                      e.target.value = "";
                    }}
                  />
                </label>
                {documents.map((d) => (
                  <div key={d.id} className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 truncate">
                      <FileText className="h-3.5 w-3.5 text-stone-500 shrink-0" />
                      <span className="truncate font-medium">{d.filename}</span>
                    </span>
                    <button onClick={() => handleDeleteDoc(d.id)} className="text-stone-400 hover:text-rose-600">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="surface-card rounded-3xl p-6 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-emerald-600" /> System status
                  </h3>
                  <span className="text-xs font-bold text-emerald-700">
                    {diagnostics ? `${diagnostics.health_score}% healthy` : "Online"}
                  </span>
                </div>
                <p className="text-xs text-stone-500">
                  Safety mode: <strong className="uppercase text-stone-800">{permissions.autonomy_mode}</strong> · Zero emails or forms sent without your explicit approval.
                </p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
