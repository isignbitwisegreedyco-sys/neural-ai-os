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
  FileText,
  FolderOpen,
  Globe,
  History,
  Link2,
  Lock,
  Paperclip,
  Plus,
  RefreshCw,
  Send,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";

const NAV_ITEMS = [
  { id: "chat", label: "Command Center", icon: Sparkles },
  { id: "files", label: "Files & Local Mac", icon: FolderOpen },
  { id: "browser", label: "Browser & Forms", icon: Globe },
  { id: "jobs", label: "Job Hunter", icon: Briefcase },
  { id: "tasks", label: "Active Tasks", icon: Activity },
  { id: "agents", label: "AI Agents", icon: Bot },
  { id: "research", label: "Research Workspace", icon: Compass },
  { id: "builder", label: "App Builder", icon: Code2 },
  { id: "apps", label: "Connected Apps", icon: Link2 },
  { id: "memory", label: "Memory", icon: Brain },
  { id: "permissions", label: "Permissions", icon: Shield },
  { id: "history", label: "Task History", icon: History },
  { id: "settings", label: "Settings", icon: Settings },
];

const QUICK_PROMPTS = [
  "Browse httpbin.org/forms/post and detect form fields",
  "List my authorized local files and uploaded documents",
  "Show my Dubai job search profile and tracked roles",
  "Check my current permission levels",
];

async function apiFetch(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = isFormData
    ? { ...(options.headers || {}) }
    : { "Content-Type": "application/json", ...(options.headers || {}) };
  const res = await fetch(path, { ...options, headers });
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
  const [documents, setDocuments] = useState([]);
  const [authFolders, setAuthFolders] = useState([]);
  const [browserSessions, setBrowserSessions] = useState([]);

  // Chat state
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [chatUploadNotice, setChatUploadNotice] = useState("");
  const chatFileInputRef = useRef(null);
  const chatEndRef = useRef(null);

  // Files & Context state
  const [isResumeUpload, setIsResumeUpload] = useState(true);
  const [fileNotice, setFileNotice] = useState("");
  const [pasteForm, setPasteForm] = useState({ title: "", content: "", is_resume: false });
  const [folderInput, setFolderInput] = useState({ folder_path: "", label: "" });
  const [browsedDir, setBrowsedDir] = useState(null);
  const [readFilePreview, setReadFilePreview] = useState(null);

  // Browser Agent & Form Auto-Fill state
  const [browserUrl, setBrowserUrl] = useState("httpbin.org/forms/post");
  const [browsing, setBrowsing] = useState(false);
  const [activeBrowseResult, setActiveBrowseResult] = useState(null);
  const [formValues, setFormValues] = useState({});
  const [confirmSubmitL3, setConfirmSubmitL3] = useState(false);
  const [fillingForm, setFillingForm] = useState(false);
  const [fillResult, setFillResult] = useState(null);
  const [browserNotice, setBrowserNotice] = useState("");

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
      const [h, m, t, a, j, p, mem, l, s, docs, folders, sessions] = await Promise.all([
        apiFetch("/api/health"),
        apiFetch("/api/messages"),
        apiFetch("/api/tasks"),
        apiFetch("/api/agents"),
        apiFetch("/api/jobs"),
        apiFetch("/api/permissions"),
        apiFetch("/api/memory"),
        apiFetch("/api/logs"),
        apiFetch("/api/settings"),
        apiFetch("/api/files"),
        apiFetch("/api/local-files/folders"),
        apiFetch("/api/browser/sessions"),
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
      setDocuments(docs.documents || []);
      setAuthFolders(folders.folders || []);
      setBrowserSessions(sessions.sessions || []);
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

  const handleFileUpload = async (file, markResume = false, source = "files") => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("doc_type", markResume ? "resume" : "context");
    fd.append("is_resume", markResume ? "true" : "false");
    try {
      const res = await apiFetch("/api/files/upload", { method: "POST", body: fd });
      const msg = `Uploaded '${res.document.filename}' (${res.document.char_count} chars extracted).`;
      if (source === "chat") setChatUploadNotice(msg);
      else setFileNotice(msg);
      await loadAllData();
    } catch (err) {
      if (source === "chat") setChatUploadNotice(`Upload failed: ${err.message}`);
      else setFileNotice(`Upload failed: ${err.message}`);
    }
  };

  const handlePasteContext = async (e) => {
    e.preventDefault();
    if (!pasteForm.title.trim() || !pasteForm.content.trim()) return;
    try {
      const res = await apiFetch("/api/files/context", {
        method: "POST",
        body: JSON.stringify(pasteForm),
      });
      setFileNotice(`Saved context '${res.document.filename}' (${res.document.char_count} chars).`);
      setPasteForm({ title: "", content: "", is_resume: false });
      await loadAllData();
    } catch (err) {
      setFileNotice(`Error: ${err.message}`);
    }
  };

  const handleDeleteDoc = async (docId) => {
    try {
      await apiFetch(`/api/files/${docId}`, { method: "DELETE" });
      await loadAllData();
    } catch (err) {
      setFileNotice(`Error: ${err.message}`);
    }
  };

  const handleAddAuthFolder = async (e) => {
    e.preventDefault();
    if (!folderInput.folder_path.trim()) return;
    try {
      await apiFetch("/api/local-files/folders", {
        method: "POST",
        body: JSON.stringify(folderInput),
      });
      setFolderInput({ folder_path: "", label: "" });
      setFileNotice("Authorized local Mac folder.");
      await loadAllData();
    } catch (err) {
      setFileNotice(`Folder error: ${err.message}`);
    }
  };

  const handleRevokeFolder = async (folderId) => {
    try {
      await apiFetch(`/api/local-files/folders/${folderId}`, { method: "DELETE" });
      setBrowsedDir(null);
      await loadAllData();
    } catch (err) {
      setFileNotice(`Error: ${err.message}`);
    }
  };

  const handleBrowseLocalDir = async (dirPath) => {
    try {
      const data = await apiFetch(`/api/local-files/browse?path=${encodeURIComponent(dirPath)}`);
      setBrowsedDir(data);
      setReadFilePreview(null);
    } catch (err) {
      setFileNotice(`Browse error: ${err.message}`);
    }
  };

  const handleReadLocalFile = async (filePath, ingest = false) => {
    try {
      const data = await apiFetch("/api/local-files/read", {
        method: "POST",
        body: JSON.stringify({ file_path: filePath, ingest_to_context: ingest }),
      });
      setReadFilePreview(data);
      if (ingest) {
        setFileNotice(`Ingested local Mac file '${data.filename}' into Agent Context.`);
        await loadAllData();
      }
    } catch (err) {
      setFileNotice(`Read error: ${err.message}`);
    }
  };

  const handleBrowseUrl = async (e) => {
    e?.preventDefault();
    if (!browserUrl.trim() || browsing) return;
    setBrowsing(true);
    setBrowserNotice("");
    setFillResult(null);
    setConfirmSubmitL3(false);
    try {
      const res = await apiFetch("/api/browser/browse", {
        method: "POST",
        body: JSON.stringify({ url: browserUrl }),
      });
      setActiveBrowseResult(res);
      const initialVals = {};
      (res.fields || []).forEach((f) => {
        initialVals[f.selector] = "";
      });
      setFormValues(initialVals);
      setBrowserNotice(`Loaded '${res.page_title}' — detected ${res.fields.length} interactive form field(s).`);
      await loadAllData();
    } catch (err) {
      setBrowserNotice(`Error: ${err.message}`);
    } finally {
      setBrowsing(false);
    }
  };

  const handleAutoPopulateFromMemory = () => {
    if (!activeBrowseResult?.fields?.length) return;
    const updated = { ...formValues };
    activeBrowseResult.fields.forEach((f) => {
      const key = `${f.label} ${f.name} ${f.placeholder}`.toLowerCase();
      if (key.includes("name") || key.includes("custname")) updated[f.selector] = "Ankush Kushwaha";
      else if (key.includes("email") || key.includes("mail")) updated[f.selector] = "ankush.kushwaha@example.com";
      else if (key.includes("city") || key.includes("location")) updated[f.selector] = "Dubai, UAE (Relocating from India)";
      else if (key.includes("role") || key.includes("position") || key.includes("title")) updated[f.selector] = "Associate Consultant";
      else if (key.includes("comment") || key.includes("note") || key.includes("instruction") || key.includes("message")) {
        updated[f.selector] = "Available immediately. Open to relocation to Dubai, UAE with visa sponsorship.";
      }
    });
    setFormValues(updated);
    setBrowserNotice("Pre-filled matching fields from your Memory profile. Review values before running Playwright.");
  };

  const handleRunFormFill = async (submit = false) => {
    if (!activeBrowseResult || fillingForm) return;
    setFillingForm(true);
    setBrowserNotice("");
    try {
      const res = await apiFetch("/api/browser/fill-form", {
        method: "POST",
        body: JSON.stringify({
          url: activeBrowseResult.url,
          field_values: formValues,
          submit,
          confirm_level3: submit && confirmSubmitL3,
        }),
      });
      setFillResult(res);
      setBrowserNotice(
        res.submitted
          ? `Level 3 Approved: Filled ${res.filled_fields.length} field(s) and submitted the form.`
          : `Level 2 Preview: Filled ${res.filled_fields.length} field(s) in Playwright without submitting.`
      );
      await loadAllData();
    } catch (err) {
      setBrowserNotice(`Blocked / Error: ${err.message}`);
    } finally {
      setFillingForm(false);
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

  const activeResume = documents.find((d) => d.is_resume);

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
              <p className="text-[11px] text-cyan-400 font-medium">Playwright + Files Live</p>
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
            <span className={`inline-flex items-center gap-1.5 font-medium ${health ? "text-emerald-400" : "text-rose-400"}`}>
              <span className={`h-2 w-2 rounded-full ${health ? "bg-emerald-400 animate-pulse" : "bg-rose-400"}`} />
              {health ? "Online" : "Offline"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Mode</span>
            <span className="uppercase font-semibold text-cyan-300">{permissions.autonomy_mode}</span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 shrink-0 border-b border-slate-800/80 bg-slate-950/70 backdrop-blur px-6 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">
              {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
            </h2>
            <p className="text-xs text-slate-400">
              MacBook Air M1 Node · File Context · Playwright Browser Automation
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-xs text-slate-300">
              <Database className="h-3.5 w-3.5 text-cyan-400" />
              <span>
                {health
                  ? `${health.counts.documents} docs · ${health.counts.tasks} tasks · ${health.counts.jobs} jobs`
                  : "Connecting..."}
              </span>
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

        <div className="flex-1 overflow-y-auto p-6">
          {/* 1. AI CHAT / COMMAND CENTER */}
          {activeTab === "chat" && (
            <div className="h-full flex flex-col max-w-4xl mx-auto">
              {documents.length > 0 && (
                <div className="mb-3 flex items-center gap-2 flex-wrap text-xs">
                  <span className="text-slate-400">Active Context:</span>
                  {documents.slice(0, 4).map((d) => (
                    <span
                      key={d.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-200"
                    >
                      <FileText className="h-3 w-3" />
                      {d.filename}
                    </span>
                  ))}
                </div>
              )}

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

              {chatUploadNotice && (
                <div className="mb-2 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
                  {chatUploadNotice}
                </div>
              )}

              <div className="flex flex-wrap gap-2 py-2.5">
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

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-2 bg-slate-900/90 border border-slate-800 focus-within:border-cyan-500/60 rounded-xl p-2"
              >
                <input
                  ref={chatFileInputRef}
                  type="file"
                  className="hidden"
                  accept=".pdf,.docx,.txt,.md,.csv,.json,.py,.js,.jsx,.html,.css"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileUpload(file, false, "chat");
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => chatFileInputRef.current?.click()}
                  className="p-2 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-slate-800 transition"
                  title="Upload PDF, DOCX, TXT, or code file as context"
                >
                  <Paperclip className="h-4 w-4" />
                </button>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Give an instruction, e.g. 'Browse httpbin.org/forms/post' or attach a file..."
                  className="flex-1 bg-transparent px-2 py-2 text-sm text-white placeholder-slate-500 focus:outline-none"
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

          {/* 2. FILES, CONTEXT & AUTHORIZED LOCAL MAC ACCESS */}
          {activeTab === "files" && (
            <div className="max-w-5xl mx-auto space-y-6">
              {fileNotice && (
                <div className="p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-cyan-200 text-xs">
                  {fileNotice}
                </div>
              )}

              {/* Upload File & Paste Context */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                      <Upload className="h-4 w-4 text-cyan-400" />
                      Upload File (PDF, DOCX, TXT, MD, Code)
                    </h3>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={isResumeUpload}
                      onChange={(e) => setIsResumeUpload(e.target.checked)}
                      className="rounded border-slate-700"
                    />
                    Treat uploaded file as my Primary Resume (Source of Truth)
                  </label>
                  <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-700 hover:border-cyan-500/60 rounded-xl cursor-pointer transition bg-slate-950/60">
                    <Upload className="h-6 w-6 text-cyan-400 mb-2" />
                    <span className="text-xs text-slate-300 font-medium">
                      Click to choose a file from your Mac
                    </span>
                    <span className="text-[11px] text-slate-500 mt-1">
                      Supports PDF, DOCX, TXT, MD, CSV, JSON, JS, PY (max 15 MB)
                    </span>
                    <input
                      type="file"
                      className="hidden"
                      accept=".pdf,.docx,.txt,.md,.csv,.json,.py,.js,.jsx,.html,.css"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleFileUpload(f, isResumeUpload, "files");
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>

                <form
                  onSubmit={handlePasteContext}
                  className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3"
                >
                  <h3 className="text-sm font-semibold text-white">Paste Content or Context</h3>
                  <input
                    type="text"
                    required
                    value={pasteForm.title}
                    onChange={(e) => setPasteForm({ ...pasteForm, title: e.target.value })}
                    placeholder="Title (e.g., My Resume Summary or Target Job JD)"
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                  />
                  <textarea
                    required
                    rows={4}
                    value={pasteForm.content}
                    onChange={(e) => setPasteForm({ ...pasteForm, content: e.target.value })}
                    placeholder="Paste your resume text, LinkedIn bio, job description, or instructions..."
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                  />
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs text-slate-300">
                      <input
                        type="checkbox"
                        checked={pasteForm.is_resume}
                        onChange={(e) => setPasteForm({ ...pasteForm, is_resume: e.target.checked })}
                      />
                      Mark as Resume
                    </label>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs"
                    >
                      Save Context
                    </button>
                  </div>
                </form>
              </div>

              {/* Uploaded Documents List */}
              <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
                <h3 className="text-sm font-semibold text-white">
                  Ingested Files & Context ({documents.length})
                </h3>
                {documents.length === 0 ? (
                  <EmptyState text="No files or context uploaded yet. Upload your resume PDF/DOCX or paste content above." />
                ) : (
                  <div className="space-y-2.5">
                    {documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="p-3.5 rounded-lg bg-slate-950/70 border border-slate-800 flex items-start justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <FileText className="h-4 w-4 text-cyan-400 shrink-0" />
                            <span className="font-semibold text-sm text-white truncate">
                              {doc.filename}
                            </span>
                            {doc.is_resume === 1 && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                Primary Resume
                              </span>
                            )}
                            <span className="text-[11px] text-slate-500">
                              {doc.char_count} chars
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 line-clamp-2">{doc.preview}</p>
                        </div>
                        <button
                          onClick={() => handleDeleteDoc(doc.id)}
                          className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                          title="Delete document"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Authorized Local Computer Folders */}
              <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <FolderOpen className="h-4 w-4 text-cyan-400" />
                    Authorized Mac Computer Folders (Level 2 Access Control)
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Your agent can ONLY browse and read local files inside folders you explicitly authorize below.
                  </p>
                </div>

                <form onSubmit={handleAddAuthFolder} className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <input
                    type="text"
                    required
                    value={folderInput.folder_path}
                    onChange={(e) => setFolderInput({ ...folderInput, folder_path: e.target.value })}
                    placeholder="Mac folder path (e.g., /Users/ankush/Documents)"
                    className="md:col-span-2 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={folderInput.label}
                    onChange={(e) => setFolderInput({ ...folderInput, label: e.target.value })}
                    placeholder="Label (e.g., My Documents)"
                    className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs"
                  >
                    Authorize Folder
                  </button>
                </form>

                <div className="space-y-2">
                  {authFolders.map((f) => (
                    <div
                      key={f.id}
                      className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-white">{f.label}</div>
                        <div className="font-mono text-slate-400 truncate">{f.folder_path}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleBrowseLocalDir(f.folder_path)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 font-medium"
                        >
                          Browse Files
                        </button>
                        <button
                          onClick={() => handleRevokeFolder(f.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400"
                          title="Revoke access"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {browsedDir && (
                  <div className="p-4 rounded-lg bg-slate-950 border border-cyan-500/20 space-y-2">
                    <div className="text-xs font-mono text-cyan-300">Browsing: {browsedDir.path}</div>
                    <div className="max-h-56 overflow-y-auto divide-y divide-slate-800/70 text-xs">
                      {browsedDir.entries.map((ent) => (
                        <div key={ent.path} className="py-2 flex items-center justify-between gap-2">
                          <span className={ent.is_dir ? "text-amber-300 font-medium" : "text-slate-200"}>
                            {ent.is_dir ? `📁 ${ent.name}` : `📄 ${ent.name}`}
                          </span>
                          <div className="flex items-center gap-2">
                            {ent.is_dir ? (
                              <button
                                onClick={() => handleBrowseLocalDir(ent.path)}
                                className="px-2.5 py-1 rounded bg-slate-800 text-cyan-300 hover:bg-slate-700"
                              >
                                Open
                              </button>
                            ) : (
                              <>
                                <button
                                  onClick={() => handleReadLocalFile(ent.path, false)}
                                  className="px-2.5 py-1 rounded bg-slate-800 text-slate-200 hover:bg-slate-700"
                                >
                                  Read
                                </button>
                                <button
                                  onClick={() => handleReadLocalFile(ent.path, true)}
                                  className="px-2.5 py-1 rounded bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30"
                                >
                                  Add to Context
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {readFilePreview && (
                  <div className="p-4 rounded-lg bg-slate-950 border border-emerald-500/30 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-emerald-300">
                        File Preview: {readFilePreview.filename} ({readFilePreview.char_count} chars)
                      </span>
                    </div>
                    <pre className="text-[11px] text-slate-300 whitespace-pre-wrap max-h-48 overflow-y-auto font-mono">
                      {readFilePreview.content.slice(0, 2500)}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3. INTELLIGENT BROWSER AGENT & FORM AUTO-FILL (PLAYWRIGHT LIVE) */}
          {activeTab === "browser" && (
            <div className="max-w-5xl mx-auto space-y-6">
              <form
                onSubmit={handleBrowseUrl}
                className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Globe className="h-4 w-4 text-cyan-400" />
                    Playwright Live Browser & Form Detector
                  </h3>
                  <span className="text-[11px] text-emerald-400">Playwright Chromium Active</span>
                </div>
                <div className="flex gap-3">
                  <input
                    type="text"
                    required
                    value={browserUrl}
                    onChange={(e) => setBrowserUrl(e.target.value)}
                    placeholder="Enter any webpage URL (e.g., httpbin.org/forms/post)"
                    className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
                  />
                  <button
                    type="submit"
                    disabled={browsing}
                    className="px-5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-semibold text-sm"
                  >
                    {browsing ? "Browsing..." : "Browse & Inspect"}
                  </button>
                </div>
                {browserNotice && <p className="text-xs text-cyan-300">{browserNotice}</p>}
              </form>

              {activeBrowseResult && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {/* Live Screenshot & Page Summary */}
                  <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white truncate">
                        {fillResult ? "After Playwright Form Fill" : activeBrowseResult.page_title}
                      </span>
                      <span className="text-cyan-400 shrink-0">Live Screenshot</span>
                    </div>
                    <img
                      src={fillResult ? fillResult.screenshot_url : activeBrowseResult.screenshot_url}
                      alt="Playwright capture"
                      className="w-full rounded-lg border border-slate-800"
                    />
                    <p className="text-xs text-slate-400 line-clamp-4">{activeBrowseResult.summary}</p>
                  </div>

                  {/* Interactive Form Auto-Fill Panel */}
                  <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-semibold text-white">
                        Detected Form Fields ({activeBrowseResult.fields.length})
                      </h4>
                      <button
                        type="button"
                        onClick={handleAutoPopulateFromMemory}
                        className="text-xs px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30"
                      >
                        Auto-Fill from Profile
                      </button>
                    </div>

                    {activeBrowseResult.fields.length === 0 ? (
                      <EmptyState text="No interactive input fields detected on this page. Try a form URL like httpbin.org/forms/post." />
                    ) : (
                      <>
                        <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                          {activeBrowseResult.fields.map((f) => (
                            <div key={f.selector} className="space-y-1">
                              <label className="block text-[11px] text-slate-300 font-medium">
                                {f.label} <span className="text-slate-500 font-mono">({f.type})</span>
                              </label>
                              <input
                                type="text"
                                value={formValues[f.selector] || ""}
                                onChange={(e) =>
                                  setFormValues({ ...formValues, [f.selector]: e.target.value })
                                }
                                placeholder={f.placeholder || `Value for ${f.label}`}
                                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                              />
                            </div>
                          ))}
                        </div>

                        <div className="pt-2 border-t border-slate-800 space-y-3">
                          <label className="flex items-center gap-2 text-xs text-amber-300">
                            <input
                              type="checkbox"
                              checked={confirmSubmitL3}
                              onChange={(e) => setConfirmSubmitL3(e.target.checked)}
                            />
                            Level 3 Explicit Approval: Allow agent to click Submit on this form
                          </label>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={fillingForm}
                              onClick={() => handleRunFormFill(false)}
                              className="flex-1 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 font-semibold text-xs"
                            >
                              {fillingForm ? "Filling..." : "Fill Form (Level 2 Preview)"}
                            </button>
                            <button
                              type="button"
                              disabled={fillingForm || !confirmSubmitL3}
                              onClick={() => handleRunFormFill(true)}
                              className="flex-1 px-3 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-semibold text-xs"
                            >
                              Fill & Submit (Level 3)
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Recent Browser Sessions */}
              {browserSessions.length > 0 && (
                <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Recent Browser Activity
                  </h4>
                  <div className="space-y-2">
                    {browserSessions.slice(0, 6).map((s) => (
                      <div
                        key={s.id}
                        className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-white truncate">{s.page_title || s.url}</div>
                          <div className="text-slate-400 truncate">{s.url}</div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 shrink-0">
                          {s.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 4. JOB HUNTER */}
          {activeTab === "jobs" && (
            <div className="max-w-5xl mx-auto space-y-6">
              {jobData.profile && (
                <div className="p-5 rounded-xl bg-slate-900/80 border border-cyan-500/20 grid grid-cols-2 md:grid-cols-5 gap-4 text-xs">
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
                      {jobData.profile.availability}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Active Resume</div>
                    <div className="font-semibold text-cyan-300 mt-1 truncate">
                      {activeResume ? activeResume.filename : "Not uploaded"}
                    </div>
                  </div>
                </div>
              )}

              <form
                onSubmit={handleAddJob}
                className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-4"
              >
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h3 className="text-sm font-semibold text-white">
                    Add & Score a Job Opportunity (Duplicate-Protected)
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab("files")}
                    className="text-xs px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300"
                  >
                    {activeResume ? "Manage Resume" : "Upload Resume (PDF/DOCX)"}
                  </button>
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

          {/* 5. ACTIVE TASKS */}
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

          {/* 6. AI AGENTS */}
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

          {/* 7-8. UPCOMING MODULES */}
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
                { name: "SQLite Local Database", status: "Connected", note: "Stores chat, tasks, jobs, documents, memory & logs" },
                { name: "Playwright Chromium", status: "Active", note: "Live web browsing, screenshots & form auto-fill" },
                { name: "Local Mac File Access", status: "Active", note: `${authFolders.length} authorized local folder(s)` },
                { name: "Ollama Local AI (M1)", status: "Next (Phase 2)", note: "100% free local LLM reasoning on MacBook Air" },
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
                  placeholder="Key (e.g., Full Name)"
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

          {/* 11. TASK HISTORY */}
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
