import React, { useEffect, useRef, useState } from "react";
import {
  Activity,
  Bot,
  Briefcase,
  Brain,
  CheckCircle2,
  Code2,
  Compass,
  Cpu,
  Database,
  Globe,
  History,
  Link2,
  Lock,
  Plus,
  RefreshCw,
  Send,
  Settings,
  Shield,
  Sparkles,
  Trash2,
} from "lucide-react";

const NAV_ITEMS = [
  { id: "chat", label: "Command Center", icon: Sparkles },
  { id: "tasks", label: "Active Tasks", icon: Activity },
  { id: "agents", label: "AI Agents", icon: Bot },
  { id: "jobs", label: "Job Hunter", icon: Briefcase },
  { id: "browser", label: "Browser Activity", icon: Globe },
  { id: "research", label: "Research Workspace", icon: Compass },
  { id: "builder", label: "App Builder", icon: Code2 },
  { id: "apps", label: "Connected Apps", icon: Link2 },
  { id: "memory", label: "Memory", icon: Brain },
  { id: "permissions", label: "Permissions", icon: Shield },
  { id: "history", label: "Task History", icon: History },
  { id: "settings", label: "Settings", icon: Settings },
];

const QUICK_PROMPTS = [
  "Show my Dubai job search profile and tracked roles",
  "Check my current permission levels",
  "What is stored in my memory right now?",
  "What agents are ready in Phase 1?",
];

async function apiFetch(path, options = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "API request failed");
  }
  return res.json();
}

export default function App() {
  const [activeTab, setActiveTab] = useState("chat");
  const [health, setHealth] = useState(null);
  const [backendError, setBackendError] = useState("");
  const [messages, setMessages] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [agents, setAgents] = useState([]);
  const [jobData, setJobData] = useState({ profile: null, jobs: [] });
  const [permissions, setPermissions] = useState({ autonomy_mode: "assistant", levels: [] });
  const [memory, setMemory] = useState([]);
  const [logs, setLogs] = useState([]);
  const [settingsList, setSettingsList] = useState([]);

  // Chat state
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const chatEndRef = useRef(null);

  // Job Hunter form state
  const [jobForm, setJobForm] = useState({
    title: "Associate Consultant",
    company: "",
    location: "Dubai, UAE",
    source: "LinkedIn",
    sponsorship_note: "Visa sponsorship offered",
    notes: "",
  });
  const [jobNotice, setJobNotice] = useState("");

  // Memory form state
  const [memForm, setMemForm] = useState({
    category: "preferences",
    key_name: "",
    value: "",
  });

  const loadAllData = async () => {
    try {
      setBackendError("");
      const [h, m, t, a, j, p, mem, l, s] = await Promise.all([
        apiFetch("/api/health"),
        apiFetch("/api/messages"),
        apiFetch("/api/tasks"),
        apiFetch("/api/agents"),
        apiFetch("/api/jobs"),
        apiFetch("/api/permissions"),
        apiFetch("/api/memory"),
        apiFetch("/api/logs"),
        apiFetch("/api/settings"),
      ]);
      setHealth(h);
      setMessages(m.messages || []);
      setTasks(t.tasks || []);
      setAgents(a.agents || []);
      setJobData(j);
      setPermissions(p);
      setMemory(mem.memory || []);
      setLogs(l.logs || []);
      setSettingsList(s.settings || []);
    } catch (err) {
      setBackendError(
        `Backend unreachable (${err.message}). Make sure FastAPI is running on port 8000.`
      );
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, activeTab]);

  const handleSend = async (textOverride) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;
    setSending(true);
    setInput("");
    try {
      await apiFetch("/api/chat", {
        method: "POST",
        body: JSON.stringify({ message: content }),
      });
      await loadAllData();
    } catch (err) {
      setBackendError(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleAddJob = async (e) => {
    e.preventDefault();
    if (!jobForm.company.trim() || !jobForm.title.trim()) return;
    setJobNotice("");
    try {
      const res = await apiFetch("/api/jobs", {
        method: "POST",
        body: JSON.stringify(jobForm),
      });
      if (res.duplicate) {
        setJobNotice("Duplicate detected: this exact role at this company and location is already tracked.");
      } else {
        setJobNotice(`Saved & scored (${res.job.match_score}% match): ${res.job.title} at ${res.job.company}`);
        setJobForm((prev) => ({ ...prev, company: "", notes: "" }));
      }
      await loadAllData();
    } catch (err) {
      setJobNotice(`Error: ${err.message}`);
    }
  };

  const handleJobStatusChange = async (jobId, status) => {
    try {
      await apiFetch(`/api/jobs/${jobId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await loadAllData();
    } catch (err) {
      setJobNotice(`Error updating status: ${err.message}`);
    }
  };

  const handleModeSwitch = async (mode) => {
    try {
      await apiFetch("/api/permissions/mode", {
        method: "PATCH",
        body: JSON.stringify({ mode }),
      });
      await loadAllData();
    } catch (err) {
      setBackendError(err.message);
    }
  };

  const handleAddMemory = async (e) => {
    e.preventDefault();
    if (!memForm.key_name.trim() || !memForm.value.trim()) return;
    try {
      await apiFetch("/api/memory", {
        method: "POST",
        body: JSON.stringify(memForm),
      });
      setMemForm({ category: "preferences", key_name: "", value: "" });
      await loadAllData();
    } catch (err) {
      setBackendError(err.message);
    }
  };

  const handleDeleteMemory = async (id) => {
    try {
      await apiFetch(`/api/memory/${id}`, { method: "DELETE" });
      await loadAllData();
    } catch (err) {
      setBackendError(err.message);
    }
  };

  return (
    <div className="flex h-screen overflow-hidden text-slate-100">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 border-r border-slate-800/80 bg-slate-950/90 flex flex-col">
        <div className="p-5 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-400 to-indigo-500 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <Cpu className="h-5 w-5 text-slate-950" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-wide text-white">AUTONOMOUS AI</h1>
              <p className="text-[11px] text-cyan-400 font-medium">Command Center · Phase 1</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
                  active
                    ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 shadow-sm"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-900/70 border border-transparent"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Backend</span>
            <span
              className={`inline-flex items-center gap-1.5 font-medium ${
                health ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  health ? "bg-emerald-400 animate-pulse" : "bg-rose-400"
                }`}
              />
              {health ? "Online" : "Offline"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Mode</span>
            <span className="uppercase font-semibold text-cyan-300">
              {permissions.autonomy_mode}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Bar */}
        <header className="h-16 shrink-0 border-b border-slate-800/80 bg-slate-950/70 backdrop-blur px-6 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">
              {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
            </h2>
            <p className="text-xs text-slate-400">
              Local MacBook Air M1 Node · SQLite Persistence · Free-First Stack
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-xs text-slate-300">
              <Database className="h-3.5 w-3.5 text-cyan-400" />
              <span>{health ? `${health.counts.tasks} tasks · ${health.counts.jobs} jobs` : "Connecting..."}</span>
            </div>
            <button
              onClick={loadAllData}
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 transition"
              title="Refresh state"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </header>

        {backendError && (
          <div className="mx-6 mt-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
            {backendError}
          </div>
        )}

        {/* Workspace Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* 1. AI CHAT / COMMAND CENTER */}
          {activeTab === "chat" && (
            <div className="h-full flex flex-col max-w-4xl mx-auto">
              <div className="flex-1 space-y-4 overflow-y-auto pr-2 pb-4">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                        msg.role === "user"
                          ? "bg-cyan-500/20 border border-cyan-500/30 text-cyan-50"
                          : "bg-slate-900/90 border border-slate-800 text-slate-200"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 mb-1.5 text-[11px] text-slate-400">
                        <span className="font-semibold text-cyan-400">{msg.agent_name}</span>
                        <span>{new Date(msg.created_at).toLocaleTimeString()}</span>
                      </div>
                      {msg.content}
                    </div>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>

              {/* Quick Prompts */}
              <div className="flex flex-wrap gap-2 py-3">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    onClick={() => handleSend(q)}
                    className="text-xs px-3 py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-cyan-300 transition"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {/* Input Box */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-3 bg-slate-900/90 border border-slate-800 focus-within:border-cyan-500/60 rounded-xl p-2"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Give your agent an instruction (e.g., 'Show my Dubai job profile')..."
                  className="flex-1 bg-transparent px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-semibold text-sm transition"
                >
                  <Send className="h-4 w-4" />
                  {sending ? "Running..." : "Send"}
                </button>
              </form>
            </div>
          )}

          {/* 2. ACTIVE TASKS */}
          {activeTab === "tasks" && (
            <div className="max-w-5xl mx-auto space-y-4">
              {tasks.length === 0 ? (
                <EmptyState text="No tasks executed yet. Send an instruction in the Command Center to create your first task." />
              ) : (
                tasks.map((t) => {
                  let steps = [];
                  try {
                    steps = JSON.parse(t.steps_json || "[]");
                  } catch {
                    steps = [];
                  }
                  return (
                    <div
                      key={t.id}
                      className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                          <span className="font-semibold text-white">Task #{t.id}: {t.title}</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs">
                          <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                            {t.agent_name}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300">
                            Level {t.permission_level}
                          </span>
                        </div>
                      </div>
                      {steps.length > 0 && (
                        <ol className="list-decimal list-inside text-xs text-slate-400 space-y-1">
                          {steps.map((s, idx) => (
                            <li key={idx}>{s}</li>
                          ))}
                        </ol>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* 3. AI AGENTS */}
          {activeTab === "agents" && (
            <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4">
              {agents.map((a) => (
                <div
                  key={a.id}
                  className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h3 className="font-semibold text-white">
                        {a.priority}. {a.name}
                      </h3>
                      <span
                        className={`text-[11px] px-2.5 py-0.5 rounded-full font-medium ${
                          a.status === "active"
                            ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {a.status === "active" ? "Active" : "Planned"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">{a.description}</p>
                  </div>
                  <div className="text-[11px] text-cyan-400 font-medium">{a.phase}</div>
                </div>
              ))}
            </div>
          )}

          {/* 4. JOB HUNTER */}
          {activeTab === "jobs" && (
            <div className="max-w-5xl mx-auto space-y-6">
              {jobData.profile && (
                <div className="p-5 rounded-xl bg-slate-900/80 border border-cyan-500/20 grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                  <div>
                    <div className="text-slate-400">Target Role</div>
                    <div className="font-semibold text-white mt-1">{jobData.profile.target_role}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">Target Location</div>
                    <div className="font-semibold text-white mt-1">{jobData.profile.target_location}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">UAE Authorization</div>
                    <div className="font-semibold text-amber-300 mt-1">
                      {jobData.profile.uae_work_authorization}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Availability</div>
                    <div className="font-semibold text-emerald-300 mt-1">
                      {jobData.profile.availability} (Relocating from India)
                    </div>
                  </div>
                </div>
              )}

              {/* Add & Score Job Form */}
              <form
                onSubmit={handleAddJob}
                className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white">
                    Add & Score a Job Opportunity (Duplicate-Protected)
                  </h3>
                  <span className="text-[11px] text-slate-400">Level 1 Automatic Scoring</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    value={jobForm.title}
                    onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                    placeholder="Job Title (e.g., Associate Consultant)"
                    className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
                  />
                  <input
                    type="text"
                    required
                    value={jobForm.company}
                    onChange={(e) => setJobForm({ ...jobForm, company: e.target.value })}
                    placeholder="Company Name (e.g., Deloitte Middle East)"
                    className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
                  />
                  <input
                    type="text"
                    value={jobForm.location}
                    onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })}
                    placeholder="Location (e.g., Dubai, UAE)"
                    className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
                  />
                  <select
                    value={jobForm.source}
                    onChange={(e) => setJobForm({ ...jobForm, source: e.target.value })}
                    className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
                  >
                    <option>LinkedIn</option>
                    <option>Indeed</option>
                    <option>Glassdoor</option>
                    <option>GulfTalent</option>
                    <option>Bayt</option>
                    <option>Naukrigulf</option>
                    <option>Company Portal</option>
                  </select>
                  <input
                    type="text"
                    value={jobForm.sponsorship_note}
                    onChange={(e) => setJobForm({ ...jobForm, sponsorship_note: e.target.value })}
                    placeholder="Visa sponsorship note"
                    className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm transition"
                  >
                    <Plus className="h-4 w-4" />
                    Score & Track Job
                  </button>
                </div>
                {jobNotice && <p className="text-xs text-cyan-300">{jobNotice}</p>}
              </form>

              {/* Tracked Jobs List */}
              <div className="space-y-3">
                {jobData.jobs.length === 0 ? (
                  <EmptyState text="No jobs tracked yet. Add a Dubai Associate Consultant role above to test relevance scoring and duplicate detection." />
                ) : (
                  jobData.jobs.map((job) => (
                    <div
                      key={job.id}
                      className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-white">{job.title}</span>
                          <span className="text-slate-400">at</span>
                          <span className="font-medium text-cyan-300">{job.company}</span>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            {job.match_score}% Match
                          </span>
                        </div>
                        <div className="text-xs text-slate-400">
                          {job.location} · {job.source} · {job.sponsorship_note}
                        </div>
                        <div className="text-[11px] text-slate-500">{job.match_reasons}</div>
                      </div>
                      <select
                        value={job.status}
                        onChange={(e) => handleJobStatusChange(job.id, e.target.value)}
                        className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200"
                      >
                        <option value="saved">Saved</option>
                        <option value="tailored">CV Tailored</option>
                        <option value="ready_for_approval">Ready for Approval (L3)</option>
                        <option value="applied">Applied</option>
                        <option value="interview">Interview</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 5-8. UPCOMING PHASE MODULES */}
          {activeTab === "browser" && (
            <PhaseModuleCard
              phase="Phase 3 — Intelligent Browser Agent"
              title="Playwright Semantic Browser Automation"
              items={[
                "Semantic DOM reading and multi-tab navigation",
                "Authorized session persistence (no CAPTCHA or MFA bypassing)",
                "Live screenshot & action feed inside this workspace",
              ]}
            />
          )}
          {activeTab === "research" && (
            <PhaseModuleCard
              phase="Phase 6 — Deep Research Agent"
              title="Multi-Source Investigation & Cited Reports"
              items={[
                "Cross-checks claims across multiple articles and documentation",
                "Identifies knowledge gaps and recommends concrete next actions",
                "Saves structured reports with source links to local memory",
              ]}
            />
          )}
          {activeTab === "builder" && (
            <PhaseModuleCard
              phase="Phase 7 — AI Application Builder"
              title="Full-Stack Project Generator & GitHub Workflow"
              items={[
                "Turns product ideas into requirements, UI/UX, React + FastAPI code",
                "Runs automated tests and helps debug errors step by step",
                "Commits and pushes milestones directly to your GitHub repositories",
              ]}
            />
          )}
          {activeTab === "apps" && (
            <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { name: "SQLite Local Database", status: "Connected", note: "Stores chat, tasks, jobs, memory & logs" },
                { name: "Ollama Local AI (M1)", status: "Next (Phase 2)", note: "100% free local LLM inference on MacBook Air" },
                { name: "Playwright Browser", status: "Planned (Phase 3)", note: "Local browser automation engine" },
                { name: "GitHub Integration", status: "Git Ready", note: "Local repository initialized for GitHub push" },
              ].map((appItem) => (
                <div
                  key={appItem.name}
                  className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-white">{appItem.name}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300">
                      {appItem.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{appItem.note}</p>
                </div>
              ))}
            </div>
          )}

          {/* 9. MEMORY MANAGEMENT */}
          {activeTab === "memory" && (
            <div className="max-w-4xl mx-auto space-y-6">
              <form
                onSubmit={handleAddMemory}
                className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 grid grid-cols-1 md:grid-cols-4 gap-3"
              >
                <input
                  type="text"
                  value={memForm.category}
                  onChange={(e) => setMemForm({ ...memForm, category: e.target.value })}
                  placeholder="Category"
                  className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
                />
                <input
                  type="text"
                  required
                  value={memForm.key_name}
                  onChange={(e) => setMemForm({ ...memForm, key_name: e.target.value })}
                  placeholder="Key (e.g., Core Skills)"
                  className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
                />
                <input
                  type="text"
                  required
                  value={memForm.value}
                  onChange={(e) => setMemForm({ ...memForm, value: e.target.value })}
                  placeholder="Value"
                  className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm"
                >
                  Save Memory
                </button>
              </form>

              <div className="space-y-2.5">
                {memory.map((m) => (
                  <div
                    key={m.id}
                    className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] uppercase px-2 py-0.5 rounded bg-slate-800 text-cyan-300">
                          {m.category}
                        </span>
                        <span className="font-semibold text-sm text-white">{m.key_name}</span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1">{m.value}</p>
                    </div>
                    <button
                      onClick={() => handleDeleteMemory(m.id)}
                      className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                      title="Delete memory record"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 10. PERMISSIONS & SECURITY */}
          {activeTab === "permissions" && (
            <div className="max-w-5xl mx-auto space-y-6">
              <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-semibold text-white flex items-center gap-2">
                    <Lock className="h-4 w-4 text-cyan-400" />
                    Operating Mode
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Assistant Mode asks before Level 2-4 actions. Autonomous Mode runs pre-authorized Level 2 workflows automatically.
                  </p>
                </div>
                <div className="flex gap-2">
                  {["assistant", "autonomous"].map((mode) => (
                    <button
                      key={mode}
                      onClick={() => handleModeSwitch(mode)}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold uppercase transition ${
                        permissions.autonomy_mode === mode
                          ? "bg-cyan-500 text-slate-950"
                          : "bg-slate-950 border border-slate-700 text-slate-300 hover:border-cyan-500/40"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {permissions.levels.map((lvl) => (
                  <div
                    key={lvl.level}
                    className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">
                        Level {lvl.level} — {lvl.name}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-cyan-300">
                        L{lvl.level}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">{lvl.policy}</p>
                    <ul className="list-disc list-inside text-xs text-slate-300 space-y-1">
                      {lvl.actions.map((act) => (
                        <li key={act}>{act}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 11. TASK HISTORY / AUDIT LOG */}
          {activeTab === "history" && (
            <div className="max-w-5xl mx-auto space-y-2.5">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-cyan-300">{log.agent_name}</span>
                      <span className="text-white font-medium">{log.action}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                        L{log.permission_level}
                      </span>
                    </div>
                    <p className="text-slate-400">{log.details}</p>
                  </div>
                  <span className="text-slate-500 shrink-0">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* 12. SETTINGS */}
          {activeTab === "settings" && (
            <div className="max-w-4xl mx-auto space-y-4">
              <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
                <h3 className="font-semibold text-white">Runtime Configuration</h3>
                <div className="divide-y divide-slate-800 text-xs">
                  {settingsList.map((s) => (
                    <div key={s.key} className="py-2.5 flex items-center justify-between gap-4">
                      <span className="font-mono text-slate-400">{s.key}</span>
                      <span className="text-slate-200 font-medium">{s.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function EmptyState({ text }) {
  return (
    <div className="p-8 rounded-xl border border-dashed border-slate-800 text-center text-sm text-slate-400">
      {text}
    </div>
  );
}

function PhaseModuleCard({ phase, title, items }) {
  return (
    <div className="max-w-3xl mx-auto p-6 rounded-xl bg-slate-900/80 border border-slate-800 space-y-4">
      <div className="text-xs font-semibold uppercase tracking-wider text-cyan-400">{phase}</div>
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      <ul className="list-disc list-inside text-sm text-slate-300 space-y-2">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
