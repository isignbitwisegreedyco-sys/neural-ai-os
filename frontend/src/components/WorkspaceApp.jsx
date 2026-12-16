import React, { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  BookOpen,
  Bot,
  Brain,
  Briefcase,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Cpu,
  ExternalLink,
  FileCode,
  FileText,
  Globe,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  MessageSquare,
  Paperclip,
  Play,
  Plus,
  Radar,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Wrench,
  X,
  Zap,
} from "lucide-react";

const NAV_ITEMS = [
  { id: "chat", label: "AI Chat", icon: MessageSquare },
  { id: "browser", label: "AI Browser", icon: Globe },
  { id: "skills", label: "Skills & Learn", icon: Brain },
  { id: "code", label: "Code & Evolve", icon: Code2 },
  { id: "jobs", label: "Job Hunter", icon: Briefcase },
];

const LLM_MODES = [
  { id: "auto", label: "Auto" },
  { id: "ollama", label: "Llama" },
  { id: "gemini", label: "Gemini" },
];

const STARTER_PROMPTS = [
  "Search the web for top AI agent frameworks in 2026",
  "Write a clean Python script to parse JSON and compute summary stats",
  "Create skill for Commercial SaaS Pricing & GTM Strategy",
  "Browse httpbin.org/forms/post and learn its form structure",
];

export default function WorkspaceApp({
  user,
  onLogout,
  isCloudDemo,
  onRefresh,
  messages,
  skills = [],
  knowledge = [],
  codeFiles = [],
  evolutions = [],
  thinkingMode = "deep",
  setThinkingMode,
  selectedSkill = "",
  setSelectedSkill,
  handleCreateSkill,
  handleToggleSkill,
  handleDeleteSkill,
  handleLearnKnowledge,
  handleDeleteKnowledge,
  handleRunCode,
  codeOutput,
  runningCode,
  handleAutoHeal,
  handleProposeEvolution,
  handleApplyEvolution,
  jobData,
  hiddenRadar,
  referrals,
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
  searchResults,
  handleWebSearch,
  handleBrowseWeb,
  handleAskPage,
  pageAnswer,
  askingPage,
  formValues,
  setFormValues,
  handleAutoFillProfile,
  confirmL3,
  setConfirmL3,
  filling,
  handleFillForm,
  browserNotice,
}) {
  const [tab, setTab] = useState("chat");
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const [expandedThoughts, setExpandedThoughts] = useState({});
  const chatFileRef = useRef(null);
  const chatScrollRef = useRef(null);

  // Browser Copilot local state
  const [pageQuestion, setPageQuestion] = useState("");
  const [showFormInspector, setShowFormInspector] = useState(false);

  // Skills & Learn local state
  const [skillForm, setSkillForm] = useState({ name: "", category: "Custom", description: "", system_prompt: "" });
  const [learnForm, setLearnForm] = useState({ title: "", content: "", source_type: "note", auto_build_skill: true });

  // Code & Evolve local state
  const [codeEditor, setCodeEditor] = useState(
    `# Neural AI OS — Workspace Python Sandbox\nimport platform, datetime\n\nprint("Python:", platform.python_version())\nprint("Timestamp:", datetime.datetime.now().isoformat())\n`
  );
  const [codeFilename, setCodeFilename] = useState("sandbox_test.py");
  const [evolvePrompt, setEvolvePrompt] = useState("");
  const [evolving, setEvolving] = useState(false);

  // Job Hunter sub-tab
  const [jobSubTab, setJobSubTab] = useState("drop");
  const [showAddJob, setShowAddJob] = useState(false);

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

  const handleOmnibox = (e) => {
    e.preventDefault();
    const q = browserUrl.trim();
    if (!q) return;
    if ((q.includes(".") && !q.includes(" ")) || q.startsWith("http://") || q.startsWith("https://")) {
      handleBrowseWeb(e, q);
    } else {
      handleWebSearch(q);
    }
  };

  const toggleThought = (id) => {
    setExpandedThoughts((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="min-h-screen bg-[#fafaf9] text-[#111111] flex flex-col">
      {/* Commercial Top App Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-xl bg-[#111111] text-white flex items-center justify-center font-bold text-sm">
              N
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm tracking-tight">Neural AI OS</span>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {isCloudDemo ? "Cloud Demo" : llmMode === "gemini" ? "Gemini API" : llmMode === "ollama" ? "Llama 3.2" : "Llama · Gemini"}
                </span>
              </div>
              <div className="text-[11px] text-stone-500 hidden sm:block">
                Browse · Learn · Skills · Think · Code
              </div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-1 bg-stone-100 p-1 rounded-full">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                    active ? "bg-white text-[#111111] shadow-xs" : "text-stone-600 hover:text-[#111111]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={onRefresh}
              title="Refresh"
              className="p-2 rounded-full text-stone-500 hover:text-[#111111] hover:bg-stone-100 transition"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              onClick={() => setTab("skills")}
              className="hidden sm:inline-flex items-center gap-2 pl-2 pr-3 py-1 rounded-full bg-stone-100 hover:bg-stone-200/80 text-xs font-semibold transition"
            >
              <span className="h-6 w-6 rounded-full bg-[#111111] text-white flex items-center justify-center text-[11px]">
                {(user?.name || "U").slice(0, 1).toUpperCase()}
              </span>
              <span className="max-w-[90px] truncate">{user?.name || "Account"}</span>
            </button>
            <button
              onClick={onLogout}
              title="Log out"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-stone-200 hover:bg-stone-100 text-xs font-semibold text-stone-600 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        <div className="md:hidden border-t border-stone-100 px-2 py-2 flex items-center justify-around">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold ${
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

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {jobNotice && (
          <div className="mb-4 px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center justify-between fade-up">
            <span>{jobNotice}</span>
            <button onClick={() => setJobNotice("")} className="text-emerald-700 hover:text-emerald-950">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* TAB 1: AI CHAT (GEMINI / CHATGPT / CLAUDE OPUS COMMAND CENTER) */}
        {tab === "chat" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-8 surface-card rounded-3xl overflow-hidden flex flex-col h-[78vh]">
              {/* Chat Controls Bar */}
              <div className="px-4 py-3 border-b border-stone-100 bg-white flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bot className="h-4 w-4 text-[#111111]" />
                  <span className="text-xs font-bold">Neural Command Chat</span>
                  <button
                    type="button"
                    onClick={() => setThinkingMode(thinkingMode === "deep" ? "fast" : "deep")}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                      thinkingMode === "deep"
                        ? "bg-stone-900 text-white border-stone-900"
                        : "bg-stone-50 text-stone-600 border-stone-200"
                    }`}
                    title="Toggle Opus-style step-by-step reasoning"
                  >
                    <Brain className="h-3 w-3" />
                    {thinkingMode === "deep" ? "Deep Think" : "Fast"}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="flex items-center p-0.5 rounded-full bg-stone-100 border border-stone-200">
                    {LLM_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onChangeLlmMode?.(m.id)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-semibold transition ${
                          llmMode === m.id ? "bg-[#111111] text-white" : "text-stone-600 hover:text-[#111111]"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowKeyBox((v) => !v)}
                    title={hasGeminiKey ? "Gemini API key saved" : "Add Gemini API key"}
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

              {/* Active Skill Selector Strip */}
              <div className="px-4 py-2 border-b border-stone-100 bg-stone-50/70 flex items-center gap-1.5 overflow-x-auto">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 shrink-0 mr-1">
                  Skill:
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedSkill("")}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 transition ${
                    selectedSkill === "" ? "bg-[#111111] text-white" : "bg-white border border-stone-200 text-stone-600"
                  }`}
                >
                  All Active ({skills.filter((s) => s.is_active).length})
                </button>
                {skills.map((s) => (
                  <button
                    key={s.slug}
                    type="button"
                    onClick={() => setSelectedSkill(s.slug)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 transition ${
                      selectedSkill === s.slug
                        ? "bg-[#111111] text-white"
                        : "bg-white border border-stone-200 text-stone-600 hover:border-stone-400"
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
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
                  <button type="submit" className="px-3 py-1.5 rounded-xl bg-[#111111] text-white text-xs font-semibold">
                    Save
                  </button>
                </form>
              )}

              {/* Messages Stream */}
              <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#f7f7f5]">
                {messages.map((msg) => {
                  const isUser = msg.role === "user";
                  const hasThought = !isUser && msg.thinking_trace;
                  const isExpanded = !!expandedThoughts[msg.id];
                  return (
                    <div key={msg.id} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[88%] px-4 py-3 text-xs whitespace-pre-wrap leading-relaxed shadow-2xs ${
                          isUser
                            ? "rounded-2xl rounded-tr-sm bg-[#111111] text-white"
                            : "rounded-2xl rounded-tl-sm bg-white border border-stone-200 text-stone-800"
                        }`}
                      >
                        {!isUser && (
                          <div className="flex items-center justify-between gap-2 mb-1.5 text-[10px] text-stone-400 font-semibold">
                            <span>{msg.agent_name}</span>
                            {msg.skill_used && (
                              <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                                {msg.skill_used}
                              </span>
                            )}
                          </div>
                        )}

                        {hasThought && (
                          <div className="mb-2 rounded-xl bg-stone-50 border border-stone-200/80 overflow-hidden">
                            <button
                              type="button"
                              onClick={() => toggleThought(msg.id)}
                              className="w-full px-2.5 py-1.5 flex items-center justify-between text-[11px] font-semibold text-stone-600 hover:bg-stone-100"
                            >
                              <span className="inline-flex items-center gap-1">
                                <Brain className="h-3 w-3" /> Thought Process
                              </span>
                              {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                            </button>
                            {isExpanded && (
                              <div className="px-2.5 pb-2 pt-1 text-[11px] text-stone-600 border-t border-stone-200/70">
                                {msg.thinking_trace}
                              </div>
                            )}
                          </div>
                        )}

                        <div>{msg.content}</div>

                        <div className="flex items-center justify-between gap-3 mt-2 pt-1 text-[10px] text-stone-400">
                          {!isUser ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleLearnKnowledge({
                                    title: msg.content.slice(0, 60),
                                    content: msg.content,
                                    source_type: "chat",
                                    source_ref: msg.agent_name || "chat",
                                    auto_build_skill: false,
                                  })
                                }
                                className="hover:text-[#111111] font-semibold"
                              >
                                + Learn
                              </button>
                              <button
                                type="button"
                                onClick={() => navigator.clipboard?.writeText(msg.content)}
                                className="hover:text-[#111111] font-semibold"
                              >
                                Copy
                              </button>
                            </div>
                          ) : (
                            <span />
                          )}
                          <span className="inline-flex items-center gap-1">
                            {new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            {isUser && <CheckCheck className="h-3 w-3 text-emerald-400" />}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {sending && (
                  <div className="flex justify-start">
                    <div className="px-4 py-3 rounded-2xl bg-white border border-stone-200 flex items-center gap-2 text-xs text-stone-500">
                      <Brain className="h-3.5 w-3.5 animate-pulse" />
                      {thinkingMode === "deep" ? "Thinking deeply..." : "Generating..."}
                    </div>
                  </div>
                )}
              </div>

              {chatNotice && (
                <div className="px-4 py-2 bg-emerald-50 border-t border-emerald-100 text-[11px] text-emerald-800">
                  {chatNotice}
                </div>
              )}

              {/* Input Bar */}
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
                  accept=".pdf,.docx,.txt,.md,.py,.js,.json,.csv"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileUpload(f, f.name.toLowerCase().includes("resume"), "chat");
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => chatFileRef.current?.click()}
                  title="Upload file or resume"
                  className="p-2 rounded-full text-stone-500 hover:bg-stone-100 hover:text-[#111111]"
                >
                  <Paperclip className="h-4 w-4" />
                </button>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask anything, search the web, develop a skill, or write code..."
                  className="flex-1 px-4 py-2.5 rounded-full bg-stone-100 focus:bg-white border border-transparent focus:border-stone-300 text-xs focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="p-2.5 rounded-full bg-[#111111] hover:bg-stone-800 disabled:opacity-40 text-white transition"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </section>

            {/* Right Sidebar: Quick Commercial Prompts & Live OS Pulse */}
            <aside className="lg:col-span-4 space-y-4">
              <div className="surface-card rounded-3xl p-5 space-y-3">
                <h2 className="text-sm font-extrabold flex items-center gap-1.5">
                  <Zap className="h-4 w-4 text-amber-500" /> Quick Actions
                </h2>
                <div className="space-y-2">
                  {STARTER_PROMPTS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handleSend(p)}
                      className="w-full text-left px-3 py-2.5 rounded-xl bg-stone-50 hover:bg-stone-100 border border-stone-200/70 text-xs text-stone-700 transition"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="surface-card rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold">OS Capabilities</h3>
                  <span className="text-[11px] font-bold text-emerald-700">
                    {diagnostics ? `${diagnostics.health_score}% healthy` : "Online"}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200/70">
                    <div className="text-stone-400 text-[10px] font-bold uppercase">Skills</div>
                    <div className="text-base font-extrabold mt-0.5">{skills.length}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200/70">
                    <div className="text-stone-400 text-[10px] font-bold uppercase">Learned</div>
                    <div className="text-base font-extrabold mt-0.5">{knowledge.length}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200/70">
                    <div className="text-stone-400 text-[10px] font-bold uppercase">Files</div>
                    <div className="text-base font-extrabold mt-0.5">{documents.length}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200/70">
                    <div className="text-stone-400 text-[10px] font-bold uppercase">Guardrail</div>
                    <div className="text-xs font-extrabold mt-1 uppercase">{permissions.autonomy_mode}</div>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* TAB 2: AI BROWSER (EDGE / CHROME / COMET / ATLAS STYLE) */}
        {tab === "browser" && (
          <div className="space-y-5 fade-up">
            <div className="surface-card rounded-3xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-extrabold tracking-tight">Comet &amp; Atlas AI Browser</h1>
                  <p className="text-xs text-stone-500">
                    Search the live web, read any webpage, chat with Page Copilot, learn into Skills, or auto-fill forms safely.
                  </p>
                </div>
                {browseResult && (
                  <button
                    type="button"
                    onClick={() => setShowFormInspector((v) => !v)}
                    className="px-3.5 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-xs font-semibold"
                  >
                    {showFormInspector ? "Show Page Reader" : `Form Auto-Fill (${browseResult.fields?.length || 0})`}
                  </button>
                )}
              </div>

              <form onSubmit={handleOmnibox} className="flex gap-2">
                <div className="flex-1 flex items-center gap-2 px-4 py-2.5 rounded-full bg-stone-50 border border-stone-200 focus-within:bg-white focus-within:border-[#111111]">
                  <Search className="h-4 w-4 text-stone-400 shrink-0" />
                  <input
                    type="text"
                    value={browserUrl}
                    onChange={(e) => setBrowserUrl(e.target.value)}
                    placeholder="Enter any URL (docs.python.org) or search the web (best AI frameworks 2026)..."
                    className="flex-1 bg-transparent text-xs focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={browsing}
                  className="px-5 py-2.5 rounded-full bg-[#111111] hover:bg-stone-800 text-white text-xs font-semibold"
                >
                  {browsing ? "Loading..." : "Go"}
                </button>
              </form>

              {browserNotice && (
                <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                  {browserNotice}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Search Results OR Live Page Reader / Form Inspector (7 cols) */}
              <div className="lg:col-span-7 space-y-4">
                {searchResults?.results?.length > 0 && (
                  <div className="surface-card rounded-3xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-extrabold">Web Search: &ldquo;{searchResults.query}&rdquo;</h2>
                      <span className="text-[11px] text-stone-400">{searchResults.engine}</span>
                    </div>
                    <div className="space-y-2.5">
                      {searchResults.results.map((r, idx) => (
                        <div key={idx} className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-xs font-bold text-[#111111]">{r.title}</div>
                            <button
                              type="button"
                              onClick={() => handleBrowseWeb(null, r.url)}
                              className="shrink-0 px-2.5 py-1 rounded-full bg-[#111111] text-white text-[10px] font-semibold"
                            >
                              Open in AI Browser
                            </button>
                          </div>
                          <div className="text-[11px] text-emerald-700 truncate">{r.url}</div>
                          <p className="text-xs text-stone-600">{r.snippet}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="surface-card rounded-3xl p-6 space-y-4">
                  {!browseResult ? (
                    <div className="text-center py-10 space-y-3">
                      <Globe className="h-9 w-9 mx-auto text-stone-400" />
                      <p className="text-xs text-stone-500">
                        Enter a URL or search query above to browse like Edge, Chrome, Comet, and Atlas.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleBrowseWeb(null, "httpbin.org/forms/post")}
                        className="px-4 py-2 rounded-full bg-[#111111] text-white text-xs font-semibold"
                      >
                        Try live form demo
                      </button>
                    </div>
                  ) : showFormInspector ? (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold">Form Auto-Fill · {browseResult.page_title}</h3>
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
                  ) : (
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                            {browseResult.engine}
                          </span>
                          <h2 className="text-base font-extrabold mt-1">{browseResult.page_title}</h2>
                          <div className="text-[11px] text-emerald-700 break-all">{browseResult.url}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleLearnKnowledge({
                              title: browseResult.page_title || browseResult.url,
                              content: browseResult.summary || "",
                              source_type: "web",
                              source_ref: browseResult.url,
                              auto_build_skill: true,
                            })
                          }
                          className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#111111] text-white text-xs font-semibold"
                        >
                          <Sparkles className="h-3.5 w-3.5" /> Learn &amp; Forge Skill
                        </button>
                      </div>

                      {browseResult.screenshot_url && (
                        <img
                          src={browseResult.screenshot_url}
                          alt={browseResult.page_title}
                          className="w-full rounded-2xl border border-stone-200 object-cover max-h-64"
                        />
                      )}

                      <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200/80 text-xs text-stone-700 leading-relaxed max-h-64 overflow-y-auto">
                        {browseResult.summary}
                      </div>

                      {browseResult.links?.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-bold text-stone-500">Extracted Links</div>
                          <div className="flex flex-wrap gap-1.5">
                            {browseResult.links.slice(0, 8).map((lnk, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => handleBrowseWeb(null, lnk.href)}
                                className="px-2.5 py-1 rounded-full bg-stone-100 hover:bg-stone-200 text-[11px] text-stone-700 truncate max-w-[200px]"
                              >
                                {lnk.text}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Comet Page Copilot Sidebar (5 cols) */}
              <aside className="lg:col-span-5 surface-card rounded-3xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                    <Bot className="h-4 w-4" /> Comet Page Copilot
                  </h3>
                  <span className="text-[10px] font-semibold text-stone-400">
                    {browseResult ? "Page loaded" : "Waiting for page"}
                  </span>
                </div>

                {browseResult && (
                  <div className="flex flex-wrap gap-1.5">
                    {["Summarize key takeaways", "Extract action items & links", "What skills can we learn here?"].map(
                      (q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => handleAskPage(q)}
                          className="px-2.5 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-[11px] font-semibold text-stone-700"
                        >
                          {q}
                        </button>
                      )
                    )}
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAskPage(pageQuestion);
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={pageQuestion}
                    onChange={(e) => setPageQuestion(e.target.value)}
                    disabled={!browseResult}
                    placeholder={browseResult ? "Ask anything about this webpage..." : "Browse a page first..."}
                    className="flex-1 px-3.5 py-2 rounded-full bg-stone-50 border border-stone-200 text-xs focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={!browseResult || askingPage || !pageQuestion.trim()}
                    className="px-4 py-2 rounded-full bg-[#111111] disabled:opacity-40 text-white text-xs font-semibold"
                  >
                    {askingPage ? "..." : "Ask"}
                  </button>
                </form>

                {pageAnswer && (
                  <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 text-xs text-stone-800 whitespace-pre-wrap leading-relaxed space-y-2">
                    <div className="text-[10px] font-bold text-stone-400 uppercase">{pageAnswer.provider}</div>
                    <div>{pageAnswer.answer}</div>
                  </div>
                )}
              </aside>
            </div>
          </div>
        )}

        {/* TAB 3: SKILLS & LEARN (OPUS / CLAUDE SKILLS + KNOWLEDGE BASE) */}
        {tab === "skills" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 fade-up">
            {/* Left: Opus Skills Library (7 cols) */}
            <div className="lg:col-span-7 space-y-4">
              <div className="surface-card rounded-3xl p-6 space-y-4">
                <div>
                  <h2 className="text-lg font-extrabold tracking-tight">Opus &amp; Claude Skills ({skills.length})</h2>
                  <p className="text-xs text-stone-500">
                    Modular specialist skills injected into your AI&apos;s reasoning loop. Toggle active skills or develop new ones.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {skills.map((s) => (
                    <div
                      key={s.id}
                      className="p-4 rounded-2xl bg-stone-50 border border-stone-200 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold">{s.name}</span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-stone-200 text-stone-600">
                            {s.category}
                          </span>
                          <span className="text-[10px] text-stone-400">{s.source}</span>
                        </div>
                        <p className="text-xs text-stone-600">{s.description}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleSkill(s.id)}
                          className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition ${
                            s.is_active
                              ? "bg-[#111111] text-white"
                              : "bg-white border border-stone-200 text-stone-500"
                          }`}
                        >
                          {s.is_active ? "Active" : "Off"}
                        </button>
                        {s.source !== "builtin" && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSkill(s.id)}
                            className="p-1.5 rounded-full text-stone-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Create Custom Skill */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!skillForm.name.trim() || !skillForm.system_prompt.trim()) return;
                  handleCreateSkill(skillForm);
                  setSkillForm({ name: "", category: "Custom", description: "", system_prompt: "" });
                }}
                className="surface-card rounded-3xl p-6 space-y-3"
              >
                <h3 className="text-sm font-extrabold">Develop a New Skill</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <input
                    type="text"
                    required
                    value={skillForm.name}
                    onChange={(e) => setSkillForm({ ...skillForm, name: e.target.value })}
                    placeholder="Skill name (e.g. FastAPI Architect)"
                    className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                  />
                  <input
                    type="text"
                    value={skillForm.category}
                    onChange={(e) => setSkillForm({ ...skillForm, category: e.target.value })}
                    placeholder="Category (Coding, Business, Research)"
                    className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={skillForm.description}
                  onChange={(e) => setSkillForm({ ...skillForm, description: e.target.value })}
                  placeholder="Short description of when to use this skill"
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                />
                <textarea
                  rows={3}
                  required
                  value={skillForm.system_prompt}
                  onChange={(e) => setSkillForm({ ...skillForm, system_prompt: e.target.value })}
                  placeholder="Instructions & standards for this skill..."
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                />
                <button type="submit" className="px-4 py-2 rounded-full bg-[#111111] text-white text-xs font-semibold">
                  Create &amp; Activate Skill
                </button>
              </form>
            </div>

            {/* Right: Autonomous Knowledge Base (5 cols) */}
            <div className="lg:col-span-5 space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!learnForm.title.trim() || !learnForm.content.trim()) return;
                  handleLearnKnowledge(learnForm);
                  setLearnForm({ title: "", content: "", source_type: "note", auto_build_skill: true });
                }}
                className="surface-card rounded-3xl p-6 space-y-3"
              >
                <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                  <BookOpen className="h-4 w-4" /> Teach &amp; Learn
                </h3>
                <input
                  type="text"
                  required
                  value={learnForm.title}
                  onChange={(e) => setLearnForm({ ...learnForm, title: e.target.value })}
                  placeholder="Topic or document title"
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                />
                <textarea
                  rows={4}
                  required
                  value={learnForm.content}
                  onChange={(e) => setLearnForm({ ...learnForm, content: e.target.value })}
                  placeholder="Paste documentation, notes, or domain rules for your AI to learn..."
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                />
                <label className="flex items-center gap-2 text-xs text-stone-700">
                  <input
                    type="checkbox"
                    checked={learnForm.auto_build_skill}
                    onChange={(e) => setLearnForm({ ...learnForm, auto_build_skill: e.target.checked })}
                  />
                  Also forge a reusable Skill from this knowledge
                </label>
                <button type="submit" className="px-4 py-2 rounded-full bg-[#111111] text-white text-xs font-semibold">
                  Save to Knowledge Base
                </button>
              </form>

              <div className="surface-card rounded-3xl p-6 space-y-3">
                <h3 className="text-sm font-extrabold">Learned Knowledge ({knowledge.length})</h3>
                {knowledge.length === 0 ? (
                  <p className="text-xs text-stone-400">
                    Nothing learned yet. Click &ldquo;+ Learn&rdquo; on any AI chat reply or webpage!
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-80 overflow-y-auto">
                    {knowledge.map((k) => (
                      <div key={k.id} className="p-3 rounded-2xl bg-stone-50 border border-stone-200 space-y-1 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold">{k.title}</span>
                          <button onClick={() => handleDeleteKnowledge(k.id)} className="text-stone-400 hover:text-rose-600">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="text-stone-600 line-clamp-3">{k.summary}</p>
                        {k.tags && <div className="text-[10px] text-stone-400">Tags: {k.tags}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: CODE & SELF-EVOLVE STUDIO */}
        {tab === "code" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 fade-up">
            {/* Left: Python Workspace Runner (7 cols) */}
            <div className="lg:col-span-7 surface-card rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold tracking-tight">Code &amp; Build Studio</h2>
                  <p className="text-xs text-stone-500">Write, test, and save Python scripts directly in your workspace.</p>
                </div>
                <button
                  type="button"
                  disabled={runningCode}
                  onClick={() => handleRunCode(codeEditor, codeFilename)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111111] hover:bg-stone-800 text-white text-xs font-semibold"
                >
                  <Play className="h-3.5 w-3.5" /> {runningCode ? "Running..." : "Run & Save"}
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <FileCode className="h-4 w-4 text-stone-400" />
                <input
                  type="text"
                  value={codeFilename}
                  onChange={(e) => setCodeFilename(e.target.value)}
                  placeholder="script.py"
                  className="px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200 font-mono text-xs"
                />
              </div>

              <textarea
                rows={11}
                value={codeEditor}
                onChange={(e) => setCodeEditor(e.target.value)}
                className="w-full p-4 rounded-2xl bg-[#111111] text-emerald-300 font-mono text-xs focus:outline-none"
              />

              {codeOutput && (
                <div className="p-4 rounded-2xl bg-stone-900 text-stone-100 font-mono text-xs space-y-1.5">
                  <div className="text-[10px] text-stone-400">
                    Exit Code: {codeOutput.exit_code}{codeOutput.saved_filename ? ` · Saved: ${codeOutput.saved_filename}` : ""}
                  </div>
                  {codeOutput.stdout && <pre className="whitespace-pre-wrap text-emerald-300">{codeOutput.stdout}</pre>}
                  {codeOutput.stderr && <pre className="whitespace-pre-wrap text-rose-400">{codeOutput.stderr}</pre>}
                </div>
              )}

              {codeFiles.length > 0 && (
                <div className="pt-2 border-t border-stone-100">
                  <div className="text-[11px] font-bold text-stone-500 mb-2">Workspace Scripts ({codeFiles.length})</div>
                  <div className="flex flex-wrap gap-1.5">
                    {codeFiles.map((f) => (
                      <span key={f.filename} className="px-2.5 py-1 rounded-full bg-stone-100 text-[11px] font-mono">
                        {f.filename}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right: Self-Evolve & Auto-Heal Diagnostics (5 cols) */}
            <div className="lg:col-span-5 space-y-4">
              <div className="surface-card rounded-3xl p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                    <Cpu className="h-4 w-4 text-emerald-600" /> System Diagnostics
                  </h3>
                  <button
                    type="button"
                    onClick={handleAutoHeal}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-xs font-semibold"
                  >
                    <Wrench className="h-3.5 w-3.5" /> Auto-Heal
                  </button>
                </div>
                <div className="space-y-2">
                  {(diagnostics?.checks || []).map((c, i) => (
                    <div key={i} className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold">{c.name}</div>
                        <div className="text-[11px] text-stone-500">{c.detail}</div>
                      </div>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          c.status === "pass" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!evolvePrompt.trim() || evolving) return;
                  setEvolving(true);
                  try {
                    await handleProposeEvolution(evolvePrompt);
                    setEvolvePrompt("");
                  } finally {
                    setEvolving(false);
                  }
                }}
                className="surface-card rounded-3xl p-6 space-y-3"
              >
                <h3 className="text-sm font-extrabold">Self-Evolve Feature Builder</h3>
                <p className="text-xs text-stone-500">
                  Describe a new backend API capability; the engine verifies AST syntax &amp; creates a Git rollback snapshot.
                </p>
                <textarea
                  rows={3}
                  value={evolvePrompt}
                  onChange={(e) => setEvolvePrompt(evolvePrompt)}
                  placeholder="e.g. Add an endpoint to summarize daily tasks..."
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                />
                <button
                  type="submit"
                  disabled={evolving || !evolvePrompt.trim()}
                  className="px-4 py-2 rounded-full bg-[#111111] disabled:opacity-40 text-white text-xs font-semibold"
                >
                  {evolving ? "Generating..." : "Propose Evolution"}
                </button>

                {evolutions.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-stone-100 max-h-48 overflow-y-auto">
                    {evolutions.slice(0, 4).map((ev) => (
                      <div key={ev.id} className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs flex items-center justify-between gap-2">
                        <span className="truncate font-medium">{ev.summary || ev.prompt}</span>
                        {ev.status === "proposed" ? (
                          <button
                            type="button"
                            onClick={() => handleApplyEvolution(ev.id)}
                            className="shrink-0 px-2.5 py-1 rounded-full bg-[#111111] text-white text-[10px] font-semibold"
                          >
                            Apply
                          </button>
                        ) : (
                          <span className="text-[10px] font-bold text-emerald-700 uppercase">{ev.status}</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </form>
            </div>
          </div>
        )}

        {/* TAB 5: JOB HUNTER (PRESERVED GLOBAL CAREER WORKSPACE) */}
        {tab === "jobs" && (
          <div className="space-y-5 fade-up">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-1 bg-stone-100 p-1 rounded-full text-xs font-semibold">
                {[
                  { id: "drop", label: `Today's Drop (${activeJobs.length})` },
                  { id: "radar", label: "Hidden Radar" },
                  { id: "tracker", label: `Applications (${trackedJobs.length})` },
                  { id: "profile", label: "Profile & CV" },
                ].map((st) => (
                  <button
                    key={st.id}
                    onClick={() => setJobSubTab(st.id)}
                    className={`px-3.5 py-1.5 rounded-full transition ${
                      jobSubTab === st.id ? "bg-white text-[#111111] shadow-xs" : "text-stone-500"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
              {jobSubTab === "drop" && (
                <button
                  onClick={() => setShowAddJob(!showAddJob)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111111] text-white text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" /> Add role
                </button>
              )}
            </div>

            {jobSubTab === "drop" && (
              <div className="space-y-4">
                {showAddJob && (
                  <form
                    onSubmit={(e) => {
                      handleAddJob(e);
                      setShowAddJob(false);
                    }}
                    className="surface-card rounded-2xl p-4 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      <input
                        type="text"
                        required
                        value={jobForm.title}
                        onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                        placeholder="Role title"
                        className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                      />
                      <input
                        type="text"
                        required
                        value={jobForm.company}
                        onChange={(e) => setJobForm({ ...jobForm, company: e.target.value })}
                        placeholder="Company name"
                        className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                      />
                      <input
                        type="text"
                        value={jobForm.location}
                        onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })}
                        placeholder="Location"
                        className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                      />
                      <select
                        value={jobForm.source}
                        onChange={(e) => setJobForm({ ...jobForm, source: e.target.value })}
                        className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                      >
                        <option>LinkedIn Post (Hidden)</option>
                        <option>X / Twitter Post (Hidden)</option>
                        <option>Direct Company Careers</option>
                      </select>
                    </div>
                    <button type="submit" className="px-4 py-2 rounded-xl bg-[#111111] text-white text-xs font-semibold">
                      Score &amp; add
                    </button>
                  </form>
                )}

                {applyDraft && (
                  <div className="surface-card rounded-2xl p-5 space-y-3">
                    <div className="flex items-start justify-between">
                      <h3 className="text-sm font-bold">
                        {applyDraft.role_title} at {applyDraft.company}
                      </h3>
                      <button onClick={() => setApplyDraft(null)}>
                        <X className="h-4 w-4 text-stone-400" />
                      </button>
                    </div>
                    <textarea
                      rows={5}
                      value={applyDraft.body}
                      onChange={(e) => setApplyDraft({ ...applyDraft, body: e.target.value })}
                      className="w-full p-3 rounded-xl bg-stone-50 border border-stone-200 text-xs font-mono"
                    />
                    <div className="flex flex-wrap gap-2 text-xs">
                      <button
                        onClick={() => openMailtoDraft(applyDraft.recipient_email, applyDraft.subject, applyDraft.body)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-stone-100 font-semibold"
                      >
                        <Mail className="h-3.5 w-3.5" /> Open Gmail
                      </button>
                      <button
                        onClick={() => handleApplyWithMe(applyDraft.job_id, true)}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#111111] text-white font-semibold"
                      >
                        <Check className="h-3.5 w-3.5" /> Mark applied
                      </button>
                    </div>
                  </div>
                )}

                {refTargetJob && (
                  <form onSubmit={handleCreateReferralDraft} className="surface-card rounded-2xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold">Warm referral · {refTargetJob.company}</h3>
                      <button type="button" onClick={() => setRefTargetJob(null)}>
                        <X className="h-4 w-4 text-stone-400" />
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
                        placeholder="Post context"
                        className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                      />
                    </div>
                    <button type="submit" className="px-4 py-2 rounded-xl bg-[#111111] text-white text-xs font-semibold">
                      Write referral note
                    </button>
                  </form>
                )}

                {activeReferralDraft && (
                  <div className="surface-card rounded-2xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold">Referral → {activeReferralDraft.referrer_name}</h3>
                      <button onClick={() => setActiveReferralDraft(null)}>
                        <X className="h-4 w-4 text-stone-400" />
                      </button>
                    </div>
                    <pre className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-xs whitespace-pre-wrap font-mono">
                      {activeReferralDraft.body}
                    </pre>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeJobs.map((job) => (
                    <article key={job.id} className="surface-card rounded-2xl p-5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-stone-500">{job.company}</div>
                          <h3 className="text-sm font-bold">{job.title}</h3>
                          <div className="text-xs text-stone-500 flex items-center gap-1 mt-0.5">
                            <MapPin className="h-3.5 w-3.5" /> {job.location}
                          </div>
                        </div>
                        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {job.match_score || 90}%
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleApplyWithMe(job.id, false)}
                            className="px-3.5 py-1.5 rounded-xl bg-[#111111] text-white text-xs font-semibold"
                          >
                            Auto apply
                          </button>
                          <button
                            onClick={() => setRefTargetJob(job)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-stone-100 text-xs font-semibold"
                          >
                            <UserPlus className="h-3.5 w-3.5" /> Referral
                          </button>
                        </div>
                        <button
                          onClick={() => handleJobStatus(job.id, job.status === "saved" ? "discovered" : "saved")}
                          className={`p-2 rounded-xl border text-xs ${
                            job.status === "saved" ? "bg-stone-900 text-white" : "border-stone-200 text-stone-500"
                          }`}
                        >
                          <Bookmark className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {jobSubTab === "radar" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(hiddenRadar.presets || []).map((p) => (
                  <div key={p.id} className="surface-card rounded-2xl p-5 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {p.badge}
                      </span>
                      <h3 className="text-sm font-bold">{p.label}</h3>
                      <p className="text-xs text-stone-600">{p.why}</p>
                    </div>
                    <button
                      onClick={() => openRadarQuery(p.query)}
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#111111] text-white text-xs font-semibold"
                    >
                      Search past 7 days <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {jobSubTab === "tracker" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="surface-card rounded-3xl p-5 space-y-3">
                  <h2 className="text-base font-extrabold">Applications ({trackedJobs.length})</h2>
                  {trackedJobs.map((j) => (
                    <div key={j.id} className="p-3 rounded-2xl bg-stone-50 border border-stone-200 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-bold">{j.title}</div>
                        <div className="text-stone-500">{j.company}</div>
                      </div>
                      <select
                        value={j.status}
                        onChange={(e) => handleJobStatus(j.id, e.target.value)}
                        className="px-2.5 py-1 rounded-xl bg-white border border-stone-200 font-semibold"
                      >
                        <option value="saved">Saved</option>
                        <option value="applied">Applied</option>
                        <option value="interview">Interview</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    </div>
                  ))}
                </div>
                <div className="surface-card rounded-3xl p-5 space-y-3">
                  <h2 className="text-base font-extrabold">Warm Referrals ({referrals.length})</h2>
                  {referrals.map((r) => (
                    <div key={r.id} className="p-3 rounded-2xl bg-stone-50 border border-stone-200 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-bold">{r.referrer_name} · {r.company}</div>
                        <div className="text-stone-500">{r.role_title}</div>
                      </div>
                      <select
                        value={r.status}
                        onChange={(e) => handleReferralStatus(r.id, e.target.value)}
                        className="px-2.5 py-1 rounded-xl bg-white border border-stone-200 font-semibold"
                      >
                        <option value="drafted">Drafted</option>
                        <option value="sent">Sent</option>
                        <option value="replied">Replied</option>
                        <option value="referred">Referred</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {jobSubTab === "profile" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form onSubmit={handleSaveProfile} className="lg:col-span-7 surface-card rounded-3xl p-6 space-y-4">
                  <h2 className="text-base font-extrabold">Global Candidate Profile</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <input
                      type="text"
                      value={profileForm.candidate_name}
                      onChange={(e) => setProfileForm({ ...profileForm, candidate_name: e.target.value })}
                      placeholder="Full name"
                      className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                    />
                    <input
                      type="email"
                      value={profileForm.candidate_email}
                      onChange={(e) => setProfileForm({ ...profileForm, candidate_email: e.target.value })}
                      placeholder="Email"
                      className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                    />
                    <input
                      type="text"
                      value={profileForm.target_role}
                      onChange={(e) => setProfileForm({ ...profileForm, target_role: e.target.value })}
                      placeholder="Target role"
                      className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                    />
                    <input
                      type="text"
                      value={profileForm.target_location}
                      onChange={(e) => setProfileForm({ ...profileForm, target_location: e.target.value })}
                      placeholder="Target location"
                      className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                    />
                  </div>
                  <button type="submit" className="px-5 py-2 rounded-full bg-[#111111] text-white text-xs font-semibold">
                    Save profile
                  </button>
                </form>

                <div className="lg:col-span-5 surface-card rounded-3xl p-6 space-y-3">
                  <h3 className="text-sm font-extrabold">Resume &amp; Files ({documents.length})</h3>
                  {fileNotice && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                      {fileNotice}
                    </div>
                  )}
                  <label className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-stone-200 rounded-2xl cursor-pointer bg-stone-50">
                    <Upload className="h-5 w-5 text-stone-600 mb-1" />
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
                        <FileText className="h-3.5 w-3.5 text-stone-500" />
                        <span className="truncate font-medium">{d.filename}</span>
                      </span>
                      <button onClick={() => handleDeleteDoc(d.id)} className="text-stone-400 hover:text-rose-600">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
