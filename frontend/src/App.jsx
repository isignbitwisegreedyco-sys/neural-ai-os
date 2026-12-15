import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Brain,
  Briefcase,
  CheckCircle2,
  Code2,
  Cpu,
  FileText,
  FolderOpen,
  GitCommit,
  Globe,
  Lock,
  Paperclip,
  Play,
  Plus,
  RefreshCw,
  Send,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  Wrench,
} from "lucide-react";

const TABS = [
  { id: "chat", label: "Neural Chat", desc: "Talk & command", icon: Sparkles },
  { id: "evolve", label: "Self-Evolve", desc: "Auto-heal & build", icon: Wand2 },
  { id: "jobs", label: "Job Hunter", desc: "Global roles & CV", icon: Briefcase },
  { id: "browser", label: "Browser & Forms", desc: "Browse & auto-fill", icon: Globe },
  { id: "files", label: "Files & Mac", desc: "Uploads & folders", icon: FolderOpen },
  { id: "safety", label: "Memory & Safety", desc: "Guardrails & logs", icon: Shield },
];

const STARTER_PROMPTS = [
  { label: "Browse & Detect Form", prompt: "Browse httpbin.org/forms/post and detect form fields" },
  { label: "My Local Files", prompt: "List my authorized local files and uploaded documents" },
  { label: "Job Search Profile", prompt: "Show my global job search profile and tracked roles" },
  { label: "Security Rules", prompt: "Check my current permission levels" },
];

import { handleDemoApi } from "./demoFallback";

async function apiFetch(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = isFormData
    ? { ...(options.headers || {}) }
    : { "Content-Type": "application/json", ...(options.headers || {}) };
  try {
    const res = await fetch(path, { ...options, headers });
    const contentType = res.headers.get("content-type") || "";
    if (!res.ok || !contentType.includes("application/json")) {
      return handleDemoApi(path, options);
    }
    return res.json();
  } catch {
    return handleDemoApi(path, options);
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState("chat");
  const [health, setHealth] = useState(null);
  const [errorBanner, setErrorBanner] = useState("");

  // Shared state
  const [messages, setMessages] = useState([]);
  const [jobData, setJobData] = useState({ profile: null, jobs: [] });
  const [permissions, setPermissions] = useState({ autonomy_mode: "assistant", levels: [] });
  const [memory, setMemory] = useState([]);
  const [logs, setLogs] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [authFolders, setAuthFolders] = useState([]);
  const [browserSessions, setBrowserSessions] = useState([]);

  // Self-Evolve Studio state
  const [diagnostics, setDiagnostics] = useState(null);
  const [evolutions, setEvolutions] = useState([]);
  const [evolvePrompt, setEvolvePrompt] = useState("");
  const [evolveNotice, setEvolveNotice] = useState("");
  const [healing, setHealing] = useState(false);
  const [proposing, setProposing] = useState(false);
  const [applyingId, setApplyingId] = useState(null);

  // Chat state
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [chatNotice, setChatNotice] = useState("");
  const chatFileRef = useRef(null);
  const chatEndRef = useRef(null);

  // Files & Mac state
  const [isResumeUpload, setIsResumeUpload] = useState(true);
  const [fileNotice, setFileNotice] = useState("");
  const [pasteForm, setPasteForm] = useState({ title: "", content: "", is_resume: false });
  const [folderInput, setFolderInput] = useState({ folder_path: "", label: "" });
  const [browsedDir, setBrowsedDir] = useState(null);
  const [readPreview, setReadPreview] = useState(null);

  // Browser & Forms state
  const [browserUrl, setBrowserUrl] = useState("httpbin.org/forms/post");
  const [browsing, setBrowsing] = useState(false);
  const [browseResult, setBrowseResult] = useState(null);
  const [formValues, setFormValues] = useState({});
  const [confirmL3, setConfirmL3] = useState(false);
  const [filling, setFilling] = useState(false);
  const [fillResult, setFillResult] = useState(null);
  const [browserNotice, setBrowserNotice] = useState("");

  // Job Hunter (Hopin-Inspired) state
  const [jobSubTab, setJobSubTab] = useState("drop");
  const [hiddenRadar, setHiddenRadar] = useState({ active_resume: "", presets: [] });
  const [referrals, setReferrals] = useState([]);
  const [applyDraft, setApplyDraft] = useState(null);
  const [refTargetJob, setRefTargetJob] = useState(null);
  const [refForm, setRefForm] = useState({ referrer_name: "", referrer_email: "", post_context: "" });
  const [activeReferralDraft, setActiveReferralDraft] = useState(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    candidate_name: "",
    candidate_email: "",
    target_role: "Any Role",
    target_location: "Worldwide / Remote",
    skills_summary: "",
    work_authorization: "Open to local, remote, or visa-sponsored roles",
    availability: "Immediate",
  });
  const [jobForm, setJobForm] = useState({
    title: "",
    company: "",
    location: "Worldwide / Remote",
    source: "LinkedIn Post (Hidden)",
    sponsorship_note: "Remote / Open to relocation",
    notes: "",
  });
  const [jobNotice, setJobNotice] = useState("");

  // Memory form state
  const [memForm, setMemForm] = useState({ category: "preferences", key_name: "", value: "" });

  const loadAll = async () => {
    try {
      setErrorBanner("");
      const [h, m, j, p, mem, l, docs, folders, sessions, diag, evos, radar, refs] = await Promise.all([
        apiFetch("/api/health"),
        apiFetch("/api/messages"),
        apiFetch("/api/jobs"),
        apiFetch("/api/permissions"),
        apiFetch("/api/memory"),
        apiFetch("/api/logs"),
        apiFetch("/api/files"),
        apiFetch("/api/local-files/folders"),
        apiFetch("/api/browser/sessions"),
        apiFetch("/api/evolve/diagnostics"),
        apiFetch("/api/evolve/list"),
        apiFetch("/api/jobs/hidden-radar"),
        apiFetch("/api/jobs/referrals"),
      ]);
      setHealth(h);
      setMessages(m.messages || []);
      setJobData(j);
      if (j?.profile) {
        setProfileForm({
          candidate_name: j.profile.candidate_name || "",
          candidate_email: j.profile.candidate_email || "",
          target_role: j.profile.target_role || "Any Role",
          target_location: j.profile.target_location || "Worldwide / Remote",
          skills_summary: j.profile.skills_summary || "",
          work_authorization: j.profile.work_authorization || "Open to local, remote, or visa-sponsored roles",
          availability: j.profile.availability || "Immediate",
        });
      }
      setPermissions(p);
      setMemory(mem.memory || []);
      setLogs(l.logs || []);
      setDocuments(docs.documents || []);
      setAuthFolders(folders.folders || []);
      setBrowserSessions(sessions.sessions || []);
      setDiagnostics(diag);
      setEvolutions(evos.evolutions || []);
      setHiddenRadar(radar || { active_resume: "", presets: [] });
      setReferrals(refs.referrals || []);
    } catch (err) {
      setErrorBanner(`Backend offline (${err.message}). Run FastAPI on port 8000.`);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, activeTab]);

  // ---------- Handlers ----------

  const handleSend = async (override) => {
    const text = (override ?? input).trim();
    if (!text || sending) return;
    setSending(true);
    setInput("");
    try {
      await apiFetch("/api/chat", { method: "POST", body: JSON.stringify({ message: text }) });
      await loadAll();
    } catch (err) {
      setErrorBanner(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleAutoHeal = async () => {
    setHealing(true);
    setEvolveNotice("");
    try {
      const res = await apiFetch("/api/evolve/heal", { method: "POST" });
      setDiagnostics(res.diagnostics);
      setEvolveNotice(`Auto-Heal complete: ${res.actions_taken.join(" · ")}`);
      await loadAll();
    } catch (err) {
      setEvolveNotice(`Auto-Heal error: ${err.message}`);
    } finally {
      setHealing(false);
    }
  };

  const handleProposeEvolution = async (e) => {
    e.preventDefault();
    if (!evolvePrompt.trim() || proposing) return;
    setProposing(true);
    setEvolveNotice("");
    try {
      const res = await apiFetch("/api/evolve/propose", {
        method: "POST",
        body: JSON.stringify({ prompt: evolvePrompt }),
      });
      setEvolvePrompt("");
      setEvolveNotice(
        `Generated Evolution #${res.evolution.id} for ${res.evolution.target_file}. Review the code below and click Apply & Hot-Reload.`
      );
      await loadAll();
    } catch (err) {
      setEvolveNotice(`Error: ${err.message}`);
    } finally {
      setProposing(false);
    }
  };

  const handleApplyEvolution = async (evoId) => {
    setApplyingId(evoId);
    setEvolveNotice("");
    try {
      const res = await apiFetch(`/api/evolve/apply/${evoId}`, { method: "POST" });
      setEvolveNotice(
        `Applied Evolution #${evoId} cleanly (Git commit ${res.evolution.git_commit}). AST verified & hot-reloaded.`
      );
      await loadAll();
    } catch (err) {
      setEvolveNotice(`Apply failed (auto-rolled back safely): ${err.message}`);
    } finally {
      setApplyingId(null);
    }
  };

  const handleFileUpload = async (file, markResume, target = "files") => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("doc_type", markResume ? "resume" : "context");
    fd.append("is_resume", markResume ? "true" : "false");
    try {
      const res = await apiFetch("/api/files/upload", { method: "POST", body: fd });
      const msg = `Uploaded '${res.document.filename}' (${res.document.char_count} chars extracted).`;
      if (target === "chat") setChatNotice(msg);
      else setFileNotice(msg);
      await loadAll();
    } catch (err) {
      if (target === "chat") setChatNotice(`Upload failed: ${err.message}`);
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
      await loadAll();
    } catch (err) {
      setFileNotice(`Error: ${err.message}`);
    }
  };

  const handleDeleteDoc = async (id) => {
    await apiFetch(`/api/files/${id}`, { method: "DELETE" });
    await loadAll();
  };

  const handleAuthorizeFolder = async (e) => {
    e.preventDefault();
    if (!folderInput.folder_path.trim()) return;
    try {
      await apiFetch("/api/local-files/folders", {
        method: "POST",
        body: JSON.stringify(folderInput),
      });
      setFolderInput({ folder_path: "", label: "" });
      setFileNotice("Authorized local Mac folder.");
      await loadAll();
    } catch (err) {
      setFileNotice(`Folder error: ${err.message}`);
    }
  };

  const handleRevokeFolder = async (id) => {
    await apiFetch(`/api/local-files/folders/${id}`, { method: "DELETE" });
    setBrowsedDir(null);
    await loadAll();
  };

  const handleBrowseDir = async (dirPath) => {
    try {
      const data = await apiFetch(`/api/local-files/browse?path=${encodeURIComponent(dirPath)}`);
      setBrowsedDir(data);
      setReadPreview(null);
    } catch (err) {
      setFileNotice(`Browse error: ${err.message}`);
    }
  };

  const handleReadFile = async (filePath, ingest) => {
    try {
      const data = await apiFetch("/api/local-files/read", {
        method: "POST",
        body: JSON.stringify({ file_path: filePath, ingest_to_context: ingest }),
      });
      setReadPreview(data);
      if (ingest) {
        setFileNotice(`Ingested '${data.filename}' into Agent Context.`);
        await loadAll();
      }
    } catch (err) {
      setFileNotice(`Read error: ${err.message}`);
    }
  };

  const handleBrowseWeb = async (e) => {
    e?.preventDefault();
    if (!browserUrl.trim() || browsing) return;
    setBrowsing(true);
    setBrowserNotice("");
    setFillResult(null);
    setConfirmL3(false);
    try {
      const res = await apiFetch("/api/browser/browse", {
        method: "POST",
        body: JSON.stringify({ url: browserUrl }),
      });
      setBrowseResult(res);
      const init = {};
      (res.fields || []).forEach((f) => {
        init[f.selector] = "";
      });
      setFormValues(init);
      setBrowserNotice(`Loaded '${res.page_title}' via ${res.engine} — ${res.fields.length} field(s) found.`);
      await loadAll();
    } catch (err) {
      setBrowserNotice(`Error: ${err.message}`);
    } finally {
      setBrowsing(false);
    }
  };

  const handleAutoFillProfile = () => {
    if (!browseResult?.fields?.length) return;
    const prof = jobData.profile || {};
    const next = { ...formValues };
    browseResult.fields.forEach((f) => {
      const k = `${f.label} ${f.name} ${f.placeholder}`.toLowerCase();
      if (k.includes("name") || k.includes("custname")) next[f.selector] = prof.candidate_name || "Your Name";
      else if (k.includes("email") || k.includes("mail")) next[f.selector] = prof.candidate_email || "you@example.com";
      else if (k.includes("city") || k.includes("location")) next[f.selector] = prof.target_location || "Worldwide / Remote";
      else if (k.includes("comment") || k.includes("note") || k.includes("instruction")) {
        next[f.selector] = `Availability: ${prof.availability || "Immediate"}. ${prof.work_authorization || "Open to local or remote roles."}`;
      }
    });
    setFormValues(next);
    setBrowserNotice("Active profile details matched into form fields. Click Level 2 Preview to test.");
  };

  const handleFillForm = async (submit) => {
    if (!browseResult || filling) return;
    setFilling(true);
    setBrowserNotice("");
    try {
      const res = await apiFetch("/api/browser/fill-form", {
        method: "POST",
        body: JSON.stringify({
          url: browseResult.url,
          field_values: formValues,
          submit,
          confirm_level3: submit && confirmL3,
        }),
      });
      setFillResult(res);
      setBrowserNotice(
        res.submitted
          ? `Level 3 Approved: Filled ${res.filled_fields.length} field(s) and submitted.`
          : `Level 2 Preview: Filled ${res.filled_fields.length} field(s) safely without submitting.`
      );
      await loadAll();
    } catch (err) {
      setBrowserNotice(`Blocked / Error: ${err.message}`);
    } finally {
      setFilling(false);
    }
  };

  const handleAddJob = async (e) => {
    e.preventDefault();
    if (!jobForm.company.trim() || !jobForm.title.trim()) return;
    const res = await apiFetch("/api/jobs", { method: "POST", body: JSON.stringify(jobForm) });
    if (res.duplicate) setJobNotice("Duplicate blocked: this exact role is already tracked.");
    else {
      setJobNotice(`Scored ${res.job.match_score}% Match: ${res.job.title} at ${res.job.company}`);
      setJobForm((p) => ({ ...p, company: "", notes: "" }));
    }
    await loadAll();
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/api/jobs/profile", { method: "PUT", body: JSON.stringify(profileForm) });
      setEditingProfile(false);
      setJobNotice("Saved global job profile. Hidden Jobs Radar, scoring, and drafts are now updated.");
      await loadAll();
    } catch (err) {
      setJobNotice(`Profile save error: ${err.message}`);
    }
  };

  const handleJobStatus = async (jobId, status) => {
    await apiFetch(`/api/jobs/${jobId}`, { method: "PATCH", body: JSON.stringify({ status }) });
    await loadAll();
  };

  const handleApplyWithMe = async (jobId, markApplied = false) => {
    try {
      const res = await apiFetch(`/api/jobs/${jobId}/apply-draft`, {
        method: "POST",
        body: JSON.stringify({ recipient_email: "", mark_applied: markApplied }),
      });
      setApplyDraft(res.draft);
      setActiveReferralDraft(null);
      setRefTargetJob(null);
      setJobNotice(
        markApplied
          ? `Marked Applied (L3) for ${res.draft.role_title} at ${res.draft.company}.`
          : `Tailored 'Apply with Me' email drafted using ${res.draft.resume_filename}. Review below before sending.`
      );
      await loadAll();
    } catch (err) {
      setJobNotice(`Draft error: ${err.message}`);
    }
  };

  const handleCreateReferralDraft = async (e) => {
    e.preventDefault();
    if (!refTargetJob) return;
    try {
      const res = await apiFetch(`/api/jobs/${refTargetJob.id}/referral-draft`, {
        method: "POST",
        body: JSON.stringify(refForm),
      });
      setActiveReferralDraft(res.referral);
      setRefTargetJob(null);
      setRefForm({ referrer_name: "", referrer_email: "", post_context: "" });
      setJobNotice(`Warm referral ask drafted for ${res.referral.company}. Review & send from your Gmail.`);
      await loadAll();
    } catch (err) {
      setJobNotice(`Referral error: ${err.message}`);
    }
  };

  const handleReferralStatus = async (refId, status) => {
    await apiFetch(`/api/jobs/referrals/${refId}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    await loadAll();
  };

  const openMailtoDraft = (to, subject, body) => {
    const href = `mailto:${encodeURIComponent(to || "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.open(href, "_blank");
  };

  const openRadarQuery = (q) => {
    const base = ["https", "://", "www.google.com/search?tbs=qdr:w&q="].join("");
    window.open(base + encodeURIComponent(q), "_blank", "noopener,noreferrer");
  };

  const handleModeToggle = async (mode) => {
    await apiFetch("/api/permissions/mode", { method: "PATCH", body: JSON.stringify({ mode }) });
    await loadAll();
  };

  const handleAddMemory = async (e) => {
    e.preventDefault();
    if (!memForm.key_name.trim() || !memForm.value.trim()) return;
    await apiFetch("/api/memory", { method: "POST", body: JSON.stringify(memForm) });
    setMemForm({ category: "preferences", key_name: "", value: "" });
    await loadAll();
  };

  const handleDeleteMemory = async (id) => {
    await apiFetch(`/api/memory/${id}`, { method: "DELETE" });
    await loadAll();
  };

  const activeResume = documents.find((d) => d.is_resume);
  const activeScreenshot = fillResult?.screenshot_url || browseResult?.screenshot_url || "";

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-cyan-400 via-sky-500 to-indigo-500 flex items-center justify-center shadow-lg shadow-cyan-500/25">
              <Cpu className="h-5 w-5 text-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-tight text-white text-base">Neural AI OS</span>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  Self-Evolving
                </span>
              </div>
              <p className="text-[11px] text-slate-400">Commercial Autonomous AI OS · Any Person · Any Role · Worldwide</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {diagnostics && (
              <button
                onClick={() => setActiveTab("evolve")}
                className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium hover:bg-emerald-500/20 transition"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                Health {diagnostics.health_score}%
              </button>
            )}
            <button
              onClick={() => handleModeToggle(permissions.autonomy_mode === "assistant" ? "autonomous" : "assistant")}
              className="px-3 py-1.5 rounded-full bg-slate-900 border border-slate-700 hover:border-cyan-500/50 text-xs font-semibold text-cyan-300 uppercase transition"
              title="Click to switch between Assistant and Autonomous Mode"
            >
              {permissions.autonomy_mode} Mode
            </button>
            <button
              onClick={loadAll}
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 transition"
              title="Refresh live data"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Clean 6-Tab Navigation Pill Bar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-3 flex items-center gap-2 overflow-x-auto">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`shrink-0 flex items-center gap-2.5 px-4 py-2 rounded-xl text-left transition-all ${
                  active
                    ? "bg-gradient-to-r from-cyan-500/20 to-indigo-500/20 border border-cyan-400/40 text-white shadow-sm"
                    : "bg-slate-900/50 border border-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-900"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-cyan-300" : "text-slate-400"}`} />
                <div>
                  <div className="text-xs font-semibold leading-none">{t.label}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{t.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </header>

      {errorBanner && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4">
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
            {errorBanner}
          </div>
        </div>
      )}

      {/* Workspace Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {/* 1. NEURAL CHAT */}
        {activeTab === "chat" && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            <div className="lg:col-span-3 glass-card rounded-2xl p-5 flex flex-col h-[72vh]">
              <div className="flex-1 overflow-y-auto space-y-4 pr-1 pb-4">
                {messages.map((msg) => (
                  <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                        msg.role === "user"
                          ? "bg-gradient-to-r from-cyan-500/25 to-sky-500/20 border border-cyan-400/30 text-white"
                          : "bg-slate-900/90 border border-slate-800 text-slate-200"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 mb-1 text-[11px] text-slate-400">
                        <span className="font-semibold text-cyan-300">{msg.agent_name}</span>
                        <span>{new Date(msg.created_at).toLocaleTimeString()}</span>
                      </div>
                      {msg.content}
                    </div>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>

              {chatNotice && (
                <div className="mb-2 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
                  {chatNotice}
                </div>
              )}

              <div className="flex flex-wrap gap-2 pb-3">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.label}
                    onClick={() => handleSend(item.prompt)}
                    className="text-xs px-3 py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-cyan-300 transition"
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-2 bg-slate-950/90 border border-slate-800 focus-within:border-cyan-400/60 rounded-xl p-2"
              >
                <input
                  ref={chatFileRef}
                  type="file"
                  className="hidden"
                  accept=".pdf,.docx,.txt,.md,.csv,.json,.py,.js,.jsx,.html,.css"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileUpload(f, false, "chat");
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => chatFileRef.current?.click()}
                  className="p-2.5 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-slate-900 transition"
                  title="Attach PDF, DOCX, TXT, or code file"
                >
                  <Paperclip className="h-4 w-4" />
                </button>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask anything, browse a URL, or attach your resume..."
                  className="flex-1 bg-transparent px-2 py-2 text-sm text-white placeholder-slate-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-400 to-sky-500 hover:opacity-90 disabled:opacity-40 text-slate-950 font-semibold text-sm transition"
                >
                  <Send className="h-4 w-4" />
                  {sending ? "Thinking..." : "Send"}
                </button>
              </form>
            </div>

            {/* Right Quick-Status Sidebar */}
            <div className="space-y-4">
              <div className="glass-card rounded-2xl p-4 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">Live System Pulse</h3>
                <div className="grid grid-cols-2 gap-2.5 text-center">
                  <StatBox label="Health" value={diagnostics ? `${diagnostics.health_score}%` : "..."} color="text-emerald-400" />
                  <StatBox label="Evolutions" value={health ? health.counts.evolutions : 0} color="text-indigo-300" />
                  <StatBox label="Jobs" value={health ? health.counts.jobs : 0} color="text-cyan-300" />
                  <StatBox label="Docs" value={health ? health.counts.documents : 0} color="text-amber-300" />
                </div>
                <button
                  onClick={() => setActiveTab("evolve")}
                  className="w-full py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/30 text-indigo-200 text-xs font-semibold transition"
                >
                  Open Self-Evolve Studio →
                </button>
              </div>

              <div className="glass-card rounded-2xl p-4 space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Active Context</h3>
                {documents.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No files uploaded yet. Click the paperclip icon to add your resume or notes.
                  </p>
                ) : (
                  documents.slice(0, 4).map((d) => (
                    <div key={d.id} className="flex items-center gap-2 text-xs text-slate-200 truncate">
                      <FileText className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                      <span className="truncate">{d.filename}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* 2. SELF-EVOLVE STUDIO (NEURAL AUTO-HEAL & PROMPT-TO-CODE) */}
        {activeTab === "evolve" && (
          <div className="space-y-6">
            {/* Hero Action Bar */}
            <div className="glass-card rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-300">
                  <Wand2 className="h-4 w-4" />
                  Neural Self-Evolution & Auto-Heal Engine
                </div>
                <h2 className="text-xl font-bold text-white">
                  Develop New Features & Auto-Fix Bugs While Running
                </h2>
                <p className="text-xs text-slate-400 max-w-2xl">
                  Describe any new capability in plain English. The engine drafts verified Python code, checks syntax with AST + <code className="text-cyan-300">py_compile</code>, saves a Git rollback snapshot, and hot-reloads live.
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="text-center px-4 py-2 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-2xl font-bold text-emerald-400">
                    {diagnostics ? `${diagnostics.health_score}%` : "..."}
                  </div>
                  <div className="text-[10px] text-slate-400 uppercase">System Health</div>
                </div>
                <button
                  onClick={handleAutoHeal}
                  disabled={healing}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition"
                >
                  <Wrench className="h-4 w-4" />
                  {healing ? "Healing..." : "Scan & Auto-Heal"}
                </button>
              </div>
            </div>

            {evolveNotice && (
              <div className="p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-200 text-xs">
                {evolveNotice}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Prompt-to-Feature Builder */}
              <div className="glass-card rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Code2 className="h-4 w-4 text-cyan-400" />
                  Evolve a New Feature with a Prompt
                </h3>
                <form onSubmit={handleProposeEvolution} className="space-y-3">
                  <textarea
                    rows={3}
                    required
                    value={evolvePrompt}
                    onChange={(e) => setEvolvePrompt(e.target.value)}
                    placeholder="Example: Add a daily interview prep checklist endpoint"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-cyan-400/60 text-sm text-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={proposing || !evolvePrompt.trim()}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 hover:opacity-90 disabled:opacity-40 text-slate-950 font-semibold text-sm transition"
                  >
                    <Sparkles className="h-4 w-4" />
                    {proposing ? "Generating Code Patch..." : "Generate Live Code Evolution"}
                  </button>
                </form>

                {/* Evolution History & Apply Queue */}
                <div className="space-y-3 pt-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Evolution Queue & History ({evolutions.length})
                  </h4>
                  {evolutions.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Type a prompt above to generate your first live self-evolved feature.
                    </p>
                  ) : (
                    evolutions.map((ev) => (
                      <div key={ev.id} className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-semibold text-white">
                              #{ev.id}: {ev.prompt}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">{ev.summary}</div>
                          </div>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-semibold uppercase shrink-0 ${
                              ev.status === "applied"
                                ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                            }`}
                          >
                            {ev.status}
                          </span>
                        </div>
                        <pre className="text-[11px] bg-slate-900/90 border border-slate-800 rounded-lg p-2.5 text-cyan-200 overflow-x-auto font-mono">
                          {ev.code_patch.trim()}
                        </pre>
                        {ev.status === "proposed" ? (
                          <button
                            onClick={() => handleApplyEvolution(ev.id)}
                            disabled={applyingId === ev.id}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs"
                          >
                            <Play className="h-3.5 w-3.5" />
                            {applyingId === ev.id ? "Applying..." : "Apply, Verify AST & Hot-Reload"}
                          </button>
                        ) : (
                          <div className="flex items-center gap-1.5 text-[11px] text-emerald-400">
                            <GitCommit className="h-3.5 w-3.5" />
                            Committed to Git ({ev.git_commit}) & verified live
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Live Diagnostics & Rollback Protection */}
              <div className="space-y-4">
                <div className="glass-card rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-white">Live Runtime Diagnostics</h3>
                  <div className="space-y-2.5">
                    {(diagnostics?.checks || []).map((c) => (
                      <div key={c.name} className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-start gap-3">
                        {c.status === "pass" ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                        )}
                        <div className="text-xs">
                          <div className="font-semibold text-white">{c.name}</div>
                          <div className="text-slate-400 mt-0.5">{c.detail}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="glass-card rounded-2xl p-5 space-y-2.5">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <GitCommit className="h-4 w-4 text-cyan-400" />
                    Git Auto-Rollback Snapshots
                  </h3>
                  <div className="space-y-1.5 font-mono text-[11px] text-slate-300">
                    {(diagnostics?.recent_commits || []).map((line) => (
                      <div key={line} className="px-2.5 py-1.5 rounded-lg bg-slate-950/70 border border-slate-800/80 truncate">
                        {line}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3. JOB HUNTER (HOPIN-INSPIRED HIDDEN JOBS, APPLY-WITH-ME & WARM REFERRALS) */}
        {activeTab === "jobs" && (
          <div className="space-y-6">
            {jobData.profile && (
              <div className="glass-card rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                    Global Candidate Profile · Open to Any Role & Any Location
                  </div>
                  <button
                    onClick={() => setEditingProfile(!editingProfile)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-semibold"
                  >
                    {editingProfile ? "Close Editor" : "Edit Profile"}
                  </button>
                </div>
                {!editingProfile ? (
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-xs">
                    <div>
                      <div className="text-slate-400">Target Role</div>
                      <div className="font-semibold text-white mt-1">{jobData.profile.target_role || "Any Role"}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Target Location</div>
                      <div className="font-semibold text-white mt-1">{jobData.profile.target_location || "Worldwide / Remote"}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Work Authorization</div>
                      <div className="font-semibold text-amber-300 mt-1">{jobData.profile.work_authorization}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Availability</div>
                      <div className="font-semibold text-emerald-300 mt-1">{jobData.profile.availability}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Active Resume</div>
                      <button
                        onClick={() => setActiveTab("files")}
                        className="font-semibold text-cyan-300 hover:underline mt-1 truncate block"
                      >
                        {activeResume ? activeResume.filename : "Upload Resume →"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSaveProfile} className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <input
                      type="text"
                      value={profileForm.candidate_name}
                      onChange={(e) => setProfileForm({ ...profileForm, candidate_name: e.target.value })}
                      placeholder="Your Full Name"
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                    />
                    <input
                      type="email"
                      value={profileForm.candidate_email}
                      onChange={(e) => setProfileForm({ ...profileForm, candidate_email: e.target.value })}
                      placeholder="Your Email (for Gmail drafts)"
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                    />
                    <input
                      type="text"
                      value={profileForm.target_role}
                      onChange={(e) => setProfileForm({ ...profileForm, target_role: e.target.value })}
                      placeholder="Target Role (e.g., Any Role, Software Engineer, Analyst)"
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                    />
                    <input
                      type="text"
                      value={profileForm.target_location}
                      onChange={(e) => setProfileForm({ ...profileForm, target_location: e.target.value })}
                      placeholder="Target Location (e.g., Worldwide / Remote, London, Bengaluru, NYC)"
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                    />
                    <input
                      type="text"
                      value={profileForm.work_authorization}
                      onChange={(e) => setProfileForm({ ...profileForm, work_authorization: e.target.value })}
                      placeholder="Work authorization / visa preference"
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                    />
                    <input
                      type="text"
                      value={profileForm.availability}
                      onChange={(e) => setProfileForm({ ...profileForm, availability: e.target.value })}
                      placeholder="Availability (e.g., Immediate, 2 weeks)"
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                    />
                    <input
                      type="text"
                      value={profileForm.skills_summary}
                      onChange={(e) => setProfileForm({ ...profileForm, skills_summary: e.target.value })}
                      placeholder="Key skills / achievements (optional — auto-reads uploaded resume)"
                      className="md:col-span-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                    />
                    <button type="submit" className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold">
                      Save Global Profile
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Hopin-Style Sub-Navigation */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {[
                  { id: "drop", label: `Today's Drop (${jobData.jobs.filter((j) => j.status !== "skipped").length})` },
                  { id: "radar", label: `Hidden Jobs Radar (${hiddenRadar.presets?.length || 0})` },
                  { id: "referrals", label: `Warm Referrals (${referrals.length})` },
                ].map((sub) => (
                  <button
                    key={sub.id}
                    onClick={() => setJobSubTab(sub.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                      jobSubTab === sub.id
                        ? "bg-cyan-400 text-slate-950"
                        : "bg-slate-900 border border-slate-800 text-slate-300 hover:text-white"
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-slate-400">
                Zero blind sends — every email & referral requires your Level 3 approval.
              </span>
            </div>

            {jobNotice && (
              <div className="p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-200 text-xs">
                {jobNotice}
              </div>
            )}

            {/* Inline Apply-with-Me Review Drawer */}
            {applyDraft && (
              <div className="glass-card rounded-2xl p-5 border border-cyan-400/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300">
                      Apply with Me · Level 3 Review
                    </span>
                    <h4 className="text-sm font-bold text-white mt-1">
                      {applyDraft.role_title} at {applyDraft.company}
                    </h4>
                  </div>
                  <button onClick={() => setApplyDraft(null)} className="text-xs text-slate-400 hover:text-white">
                    Close
                  </button>
                </div>
                <div className="text-xs text-slate-300">
                  <span className="text-slate-400">Subject: </span>
                  <span className="font-medium text-white">{applyDraft.subject}</span>
                </div>
                <textarea
                  rows={7}
                  value={applyDraft.body}
                  onChange={(e) => setApplyDraft({ ...applyDraft, body: e.target.value })}
                  className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 font-mono"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-emerald-300">Attach: {applyDraft.resume_filename}</span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(`Subject: ${applyDraft.subject}\n\n${applyDraft.body}`);
                        setJobNotice("Copied tailored application email to clipboard.");
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                    >
                      Copy Draft
                    </button>
                    <button
                      onClick={() => openMailtoDraft(applyDraft.recipient_email, applyDraft.subject, applyDraft.body)}
                      className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 font-semibold"
                    >
                      Open in Gmail / Mail
                    </button>
                    <button
                      onClick={() => handleApplyWithMe(applyDraft.job_id, true)}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold"
                    >
                      Approve & Mark Applied
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Inline Warm Referral Composer */}
            {refTargetJob && (
              <form onSubmit={handleCreateReferralDraft} className="glass-card rounded-2xl p-5 border border-indigo-400/40 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white">
                    Get Warm Referral · {refTargetJob.title} at {refTargetJob.company}
                  </h4>
                  <button type="button" onClick={() => setRefTargetJob(null)} className="text-xs text-slate-400 hover:text-white">
                    Cancel
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    value={refForm.referrer_name}
                    onChange={(e) => setRefForm({ ...refForm, referrer_name: e.target.value })}
                    placeholder="Referrer name (from LinkedIn/X post)"
                    className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                  />
                  <input
                    type="email"
                    value={refForm.referrer_email}
                    onChange={(e) => setRefForm({ ...refForm, referrer_email: e.target.value })}
                    placeholder="Referrer email (optional)"
                    className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={refForm.post_context}
                    onChange={(e) => setRefForm({ ...refForm, post_context: e.target.value })}
                    placeholder="What they posted (e.g., referring for engineering or operations team)"
                    className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                  />
                </div>
                <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-400 hover:bg-indigo-300 text-slate-950 font-semibold text-xs">
                  Draft 3-Line Warm Referral Ask
                </button>
              </form>
            )}

            {activeReferralDraft && (
              <div className="glass-card rounded-2xl p-5 border border-indigo-400/40 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white">
                    Warm Referral Draft → {activeReferralDraft.referrer_name} ({activeReferralDraft.company})
                  </h4>
                  <button onClick={() => setActiveReferralDraft(null)} className="text-xs text-slate-400 hover:text-white">
                    Close
                  </button>
                </div>
                <div className="text-xs text-slate-300">
                  <span className="text-slate-400">Subject: </span>
                  <span className="font-medium text-white">{activeReferralDraft.subject}</span>
                </div>
                <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 whitespace-pre-wrap font-mono">
                  {activeReferralDraft.body}
                </pre>
                <div className="flex gap-2 justify-end text-xs">
                  <button
                    onClick={() => openMailtoDraft(activeReferralDraft.referrer_email, activeReferralDraft.subject, activeReferralDraft.body)}
                    className="px-3 py-1.5 rounded-lg bg-indigo-500/20 border border-indigo-400/40 text-indigo-200 font-semibold"
                  >
                    Open in Gmail / Mail
                  </button>
                  <button
                    onClick={() => {
                      handleReferralStatus(activeReferralDraft.id, "sent");
                      setActiveReferralDraft(null);
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold"
                  >
                    Mark Referral Sent
                  </button>
                </div>
              </div>
            )}

            {/* SUB-TAB 1: TODAY'S DROP */}
            {jobSubTab === "drop" && (
              <div className="space-y-5">
                <form onSubmit={handleAddJob} className="glass-card rounded-2xl p-5 space-y-4">
                  <h3 className="text-sm font-semibold text-white">Add a Hidden Post or Portal Opportunity</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      value={jobForm.title}
                      onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                      placeholder="Job Title"
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                    />
                    <input
                      type="text"
                      required
                      value={jobForm.company}
                      onChange={(e) => setJobForm({ ...jobForm, company: e.target.value })}
                      placeholder="Company Name (any company worldwide)"
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                    />
                    <input
                      type="text"
                      value={jobForm.location}
                      onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })}
                      placeholder="City, Country, or Remote"
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                    />
                    <select
                      value={jobForm.source}
                      onChange={(e) => setJobForm({ ...jobForm, source: e.target.value })}
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                    >
                      <option>LinkedIn Post (Hidden)</option>
                      <option>X / Twitter Post (Hidden)</option>
                      <option>Direct Company Careers</option>
                      <option>Indeed</option>
                      <option>Glassdoor</option>
                      <option>Wellfound</option>
                      <option>Naukri / Regional Portal</option>
                    </select>
                    <input
                      type="text"
                      value={jobForm.sponsorship_note}
                      onChange={(e) => setJobForm({ ...jobForm, sponsorship_note: e.target.value })}
                      placeholder="Visa sponsorship note"
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm"
                    >
                      <Plus className="h-4 w-4" />
                      Score & Add to Drop
                    </button>
                  </div>
                </form>

                <div className="space-y-3">
                  {jobData.jobs
                    .filter((j) => j.status !== "skipped")
                    .map((job) => (
                      <div key={job.id} className="glass-card rounded-2xl p-4 space-y-3">
                        <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-white">{job.title}</span>
                              <span className="text-slate-400">at</span>
                              <span className="font-medium text-cyan-300">{job.company}</span>
                              <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                {job.match_score}% Match
                              </span>
                              {String(job.source || "").toLowerCase().includes("hidden") && (
                                <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                  Hidden · Early Bird
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-400">
                              {job.location} · {job.source} · {job.sponsorship_note}
                            </div>
                            {job.match_reasons && (
                              <div className="text-[11px] text-slate-300">{job.match_reasons}</div>
                            )}
                          </div>
                          <select
                            value={job.status}
                            onChange={(e) => handleJobStatus(job.id, e.target.value)}
                            className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-200 shrink-0"
                          >
                            <option value="discovered">New Drop</option>
                            <option value="saved">Saved</option>
                            <option value="tailored">CV Tailored</option>
                            <option value="ready_for_approval">Ready for Approval (L3)</option>
                            <option value="referral_sent">Referral Sent</option>
                            <option value="applied">Applied</option>
                            <option value="interview">Interview</option>
                            <option value="rejected">Rejected</option>
                            <option value="skipped">Skipped</option>
                          </select>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
                          <button
                            onClick={() => handleApplyWithMe(job.id, false)}
                            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 hover:opacity-90 text-slate-950 font-semibold text-xs"
                          >
                            Apply with Me (Tailored Gmail)
                          </button>
                          <button
                            onClick={() => {
                              setRefTargetJob(job);
                              setApplyDraft(null);
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/30 text-indigo-200 font-semibold text-xs"
                          >
                            Get Warm Referral
                          </button>
                          <button
                            onClick={() => handleJobStatus(job.id, "skipped")}
                            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white text-xs"
                          >
                            Skip
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* SUB-TAB 2: HIDDEN JOBS & REFERRER RADAR */}
            {jobSubTab === "radar" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(hiddenRadar.presets || []).map((preset) => (
                  <div key={preset.id} className="glass-card rounded-2xl p-5 flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          {preset.badge}
                        </span>
                        <span className="text-[11px] text-slate-400">{preset.platform}</span>
                      </div>
                      <h4 className="text-sm font-bold text-white">{preset.label}</h4>
                      <p className="text-xs text-slate-400">{preset.why}</p>
                      <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[11px] text-cyan-200 break-all">
                        {preset.query}
                      </div>
                    </div>
                    <button
                      onClick={() => openRadarQuery(preset.query)}
                      className="w-full py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-xs"
                    >
                      Launch Live Hidden-Job Search (Past 7 Days) →
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* SUB-TAB 3: WARM REFERRALS PIPELINE */}
            {jobSubTab === "referrals" && (
              <div className="space-y-3">
                {referrals.length === 0 ? (
                  <div className="glass-card rounded-2xl p-6 text-center text-xs text-slate-400">
                    No warm referral asks drafted yet. Click <span className="text-indigo-300 font-semibold">Get Warm Referral</span> on any job in Today&apos;s Drop.
                  </div>
                ) : (
                  referrals.map((ref) => (
                    <div key={ref.id} className="glass-card rounded-2xl p-4 space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-white">
                            {ref.referrer_name} · <span className="text-cyan-300">{ref.company}</span>
                          </div>
                          <div className="text-xs text-slate-400">{ref.role_title}</div>
                        </div>
                        <select
                          value={ref.status}
                          onChange={(e) => handleReferralStatus(ref.id, e.target.value)}
                          className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-200"
                        >
                          <option value="drafted">Drafted</option>
                          <option value="sent">Sent</option>
                          <option value="replied">Replied</option>
                          <option value="referred">Referred</option>
                        </select>
                      </div>
                      <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-300 whitespace-pre-wrap font-mono">
                        {ref.body}
                      </pre>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {/* 4. BROWSER & FORMS (FIXED — ZERO BROKEN IMAGE) */}
        {activeTab === "browser" && (
          <div className="space-y-6">
            <form onSubmit={handleBrowseWeb} className="glass-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Globe className="h-4 w-4 text-cyan-400" />
                  Intelligent Web Browser & Form Auto-Fill
                </h3>
                <span className="text-[11px] text-emerald-400">Level 2 Fill · Level 3 Guarded Submit</span>
              </div>
              <div className="flex gap-3">
                <input
                  type="text"
                  required
                  value={browserUrl}
                  onChange={(e) => setBrowserUrl(e.target.value)}
                  placeholder="Enter any URL (e.g., httpbin.org/forms/post)"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                />
                <button
                  type="submit"
                  disabled={browsing}
                  className="px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-slate-950 font-semibold text-sm"
                >
                  {browsing ? "Inspecting..." : "Browse & Detect Forms"}
                </button>
              </div>
              {browserNotice && <p className="text-xs text-cyan-300">{browserNotice}</p>}
            </form>

            {browseResult && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="glass-card rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white truncate">{browseResult.page_title}</span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-800 text-cyan-300">
                      {browseResult.engine || "Playwright"}
                    </span>
                  </div>
                  {activeScreenshot ? (
                    <img
                      src={activeScreenshot}
                      alt="Live browser view"
                      className="w-full rounded-xl border border-slate-800"
                    />
                  ) : (
                    <div className="p-4 rounded-xl bg-slate-950/90 border border-cyan-500/20 text-xs text-slate-300 space-y-1.5">
                      <div className="font-semibold text-cyan-300">Lightweight HTTP Form Mode Active</div>
                      <p className="text-slate-400">
                        Form detection and auto-fill are working cleanly. To also render live visual Chromium screenshots here, run <code className="text-cyan-300">uvicorn main:app --reload --port 8000</code> directly in your Mac Terminal.
                      </p>
                    </div>
                  )}
                  <div className="text-xs text-slate-400 leading-relaxed max-h-40 overflow-y-auto">
                    {browseResult.summary}
                  </div>
                </div>

                <div className="glass-card rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-white">
                      Detected Fields ({browseResult.fields.length})
                    </h4>
                    <button
                      type="button"
                      onClick={handleAutoFillProfile}
                      className="text-xs px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30"
                    >
                      Auto-Fill from Profile
                    </button>
                  </div>

                  <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                    {browseResult.fields.map((f) => (
                      <div key={f.selector} className="space-y-1">
                        <label className="block text-[11px] text-slate-300 font-medium">
                          {f.label} <span className="text-slate-500 font-mono">({f.type})</span>
                        </label>
                        <input
                          type="text"
                          value={formValues[f.selector] || ""}
                          onChange={(e) => setFormValues({ ...formValues, [f.selector]: e.target.value })}
                          placeholder={`Value for ${f.label}`}
                          className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-slate-800 space-y-3">
                    <label className="flex items-center gap-2 text-xs text-amber-300">
                      <input type="checkbox" checked={confirmL3} onChange={(e) => setConfirmL3(e.target.checked)} />
                      Level 3 Approval: Allow agent to submit this form
                    </label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={filling}
                        onClick={() => handleFillForm(false)}
                        className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 font-semibold text-xs"
                      >
                        {filling ? "Filling..." : "Fill Form (Level 2 Preview)"}
                      </button>
                      <button
                        type="button"
                        disabled={filling || !confirmL3}
                        onClick={() => handleFillForm(true)}
                        className="flex-1 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-40 text-slate-950 font-semibold text-xs"
                      >
                        Fill & Submit (Level 3)
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {browserSessions.length > 0 && (
              <div className="glass-card rounded-2xl p-4 space-y-2">
                <h4 className="text-xs font-semibold uppercase text-slate-400">Recent Visits</h4>
                {browserSessions.slice(0, 5).map((s) => (
                  <div key={s.id} className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between text-xs">
                    <span className="truncate text-slate-200">{s.url}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 shrink-0">{s.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 5. FILES & LOCAL MAC */}
        {activeTab === "files" && (
          <div className="space-y-6">
            {fileNotice && (
              <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-200 text-xs">
                {fileNotice}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="glass-card rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Upload className="h-4 w-4 text-cyan-400" />
                  Upload File (PDF, DOCX, TXT, MD, Code)
                </h3>
                <label className="flex items-center gap-2 text-xs text-slate-300">
                  <input type="checkbox" checked={isResumeUpload} onChange={(e) => setIsResumeUpload(e.target.checked)} />
                  Mark as my Primary Resume (Source of Truth)
                </label>
                <label className="flex flex-col items-center justify-center p-7 border-2 border-dashed border-slate-700 hover:border-cyan-400/60 rounded-2xl cursor-pointer transition bg-slate-950/50">
                  <Upload className="h-6 w-6 text-cyan-400 mb-2" />
                  <span className="text-xs font-medium text-slate-200">Click to choose a file from your Mac</span>
                  <span className="text-[11px] text-slate-500 mt-1">PDF, DOCX, TXT, MD, CSV, JSON, JS, PY</span>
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

              <form onSubmit={handlePasteContext} className="glass-card rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-semibold text-white">Paste Context or Resume Text</h3>
                <input
                  type="text"
                  required
                  value={pasteForm.title}
                  onChange={(e) => setPasteForm({ ...pasteForm, title: e.target.value })}
                  placeholder="Title (e.g., My Resume or Job Description)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
                <textarea
                  rows={4}
                  required
                  value={pasteForm.content}
                  onChange={(e) => setPasteForm({ ...pasteForm, content: e.target.value })}
                  placeholder="Paste any content you want your agent to know..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={pasteForm.is_resume}
                      onChange={(e) => setPasteForm({ ...pasteForm, is_resume: e.target.checked })}
                    />
                    Primary Resume
                  </label>
                  <button type="submit" className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-xs">
                    Save Context
                  </button>
                </div>
              </form>
            </div>

            {documents.length > 0 && (
              <div className="glass-card rounded-2xl p-5 space-y-2.5">
                <h3 className="text-sm font-semibold text-white">Uploaded Files ({documents.length})</h3>
                {documents.map((doc) => (
                  <div key={doc.id} className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <span className="font-semibold text-white">{doc.filename}</span>
                      <span className="text-slate-500 ml-2">({doc.char_count} chars)</span>
                    </div>
                    <button onClick={() => handleDeleteDoc(doc.id)} className="text-slate-500 hover:text-rose-400">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="glass-card rounded-2xl p-5 space-y-4">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-cyan-400" />
                Authorized Local Mac Folders
              </h3>
              <form onSubmit={handleAuthorizeFolder} className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={folderInput.folder_path}
                  onChange={(e) => setFolderInput({ ...folderInput, folder_path: e.target.value })}
                  placeholder="/path/to/your/folder"
                  className="md:col-span-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
                <input
                  type="text"
                  value={folderInput.label}
                  onChange={(e) => setFolderInput({ ...folderInput, label: e.target.value })}
                  placeholder="Folder label"
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
                <button type="submit" className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-xs">
                  Authorize Folder
                </button>
              </form>

              <div className="space-y-2">
                {authFolders.map((f) => (
                  <div key={f.id} className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-white">{f.label}</div>
                      <div className="font-mono text-slate-400 truncate">{f.folder_path}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => handleBrowseDir(f.folder_path)} className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300">
                        Browse
                      </button>
                      <button onClick={() => handleRevokeFolder(f.id)} className="p-1.5 text-slate-500 hover:text-rose-400">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {browsedDir && (
                <div className="p-4 rounded-xl bg-slate-950 border border-cyan-500/20 space-y-2">
                  <div className="text-xs font-mono text-cyan-300">{browsedDir.path}</div>
                  <div className="max-h-52 overflow-y-auto divide-y divide-slate-800/70 text-xs">
                    {browsedDir.entries.map((ent) => (
                      <div key={ent.path} className="py-2 flex items-center justify-between">
                        <span className={ent.is_dir ? "text-amber-300" : "text-slate-200"}>
                          {ent.is_dir ? `📁 ${ent.name}` : `📄 ${ent.name}`}
                        </span>
                        <div className="flex gap-2">
                          {ent.is_dir ? (
                            <button onClick={() => handleBrowseDir(ent.path)} className="px-2.5 py-1 rounded bg-slate-800 text-cyan-300">
                              Open
                            </button>
                          ) : (
                            <>
                              <button onClick={() => handleReadFile(ent.path, false)} className="px-2.5 py-1 rounded bg-slate-800 text-slate-200">
                                Read
                              </button>
                              <button onClick={() => handleReadFile(ent.path, true)} className="px-2.5 py-1 rounded bg-cyan-500/20 text-cyan-300">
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

              {readPreview && (
                <pre className="p-4 rounded-xl bg-slate-950 border border-emerald-500/30 text-[11px] text-slate-300 whitespace-pre-wrap max-h-48 overflow-y-auto font-mono">
                  {readPreview.content.slice(0, 2500)}
                </pre>
              )}
            </div>
          </div>
        )}

        {/* 6. MEMORY, PERMISSIONS & AUDIT LOG */}
        {activeTab === "safety" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-card rounded-2xl p-5 space-y-4">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Brain className="h-4 w-4 text-cyan-400" />
                Personal Memory ({memory.length})
              </h3>
              <form onSubmit={handleAddMemory} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={memForm.key_name}
                  onChange={(e) => setMemForm({ ...memForm, key_name: e.target.value })}
                  placeholder="Key (e.g., Skills)"
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
                <input
                  type="text"
                  required
                  value={memForm.value}
                  onChange={(e) => setMemForm({ ...memForm, value: e.target.value })}
                  placeholder="Value"
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
                <button type="submit" className="px-3 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-xs">
                  Save
                </button>
              </form>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {memory.map((m) => (
                  <div key={m.id} className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="font-semibold text-white">{m.key_name}: </span>
                      <span className="text-slate-300">{m.value}</span>
                    </div>
                    <button onClick={() => handleDeleteMemory(m.id)} className="text-slate-500 hover:text-rose-400">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div className="glass-card rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Lock className="h-4 w-4 text-cyan-400" />
                    4-Level Permission Guardrails
                  </h3>
                  <div className="flex gap-1.5">
                    {["assistant", "autonomous"].map((mode) => (
                      <button
                        key={mode}
                        onClick={() => handleModeToggle(mode)}
                        className={`px-3 py-1 rounded-lg text-[11px] font-semibold uppercase ${
                          permissions.autonomy_mode === mode
                            ? "bg-cyan-400 text-slate-950"
                            : "bg-slate-900 border border-slate-700 text-slate-300"
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {permissions.levels.map((lvl) => (
                    <div key={lvl.level} className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                      <div className="font-semibold text-cyan-300">
                        L{lvl.level} · {lvl.name}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">{lvl.policy}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="glass-card rounded-2xl p-5 space-y-2.5">
                <h3 className="text-sm font-semibold text-white">Live Agent Activity Log</h3>
                <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs">
                  {logs.slice(0, 12).map((log) => (
                    <div key={log.id} className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800">
                      <span className="font-semibold text-cyan-300">{log.agent_name}</span>{" "}
                      <span className="text-white">· {log.action}</span>
                      <div className="text-[11px] text-slate-400 mt-0.5 truncate">{log.details}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function StatBox({ label, value, color }) {
  return (
    <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
      <div className={`text-lg font-bold ${color}`}>{value}</div>
      <div className="text-[10px] text-slate-400 uppercase mt-0.5">{label}</div>
    </div>
  );
}
