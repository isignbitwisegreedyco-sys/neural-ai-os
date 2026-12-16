import React, { useEffect, useState } from "react";
import {
  Command,
  Cpu,
  Flame,
  Globe,
  Layers,
  MessageCircle,
  Moon,
  Palette,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { handleDemoApi } from "./demoFallback";
import JobReelsView from "./components/JobReelsView";
import WhatsAppChatView from "./components/WhatsAppChatView";
import ChromeBrowserView from "./components/ChromeBrowserView";
import StudioVaultView from "./components/StudioVaultView";

const MODES = [
  { id: "reels", label: "Job Reels", hint: "Insta Feed", icon: Flame },
  { id: "chat", label: "Copilot Chat", hint: "WhatsApp AI", icon: MessageCircle },
  { id: "browser", label: "Omni-Browser", hint: "Chrome Radar", icon: Globe },
  { id: "studio", label: "Vault & Studio", hint: "CV & Evolve", icon: Layers },
];

const THEMES = [
  { id: "aurora", label: "Aurora", icon: Sparkles },
  { id: "cyber", label: "Cyber", icon: Moon },
  { id: "light", label: "Solar", icon: Sun },
];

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
  const [activeMode, setActiveMode] = useState("reels");
  const [theme, setTheme] = useState(() => localStorage.getItem("neural_ai_theme") || "aurora");
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");

  // Core data state
  const [health, setHealth] = useState(null);
  const [messages, setMessages] = useState([]);
  const [jobData, setJobData] = useState({ profile: null, jobs: [] });
  const [hiddenRadar, setHiddenRadar] = useState({ active_resume: "", presets: [] });
  const [referrals, setReferrals] = useState([]);
  const [permissions, setPermissions] = useState({ autonomy_mode: "assistant", levels: [] });
  const [memory, setMemory] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [authFolders, setAuthFolders] = useState([]);
  const [browserSessions, setBrowserSessions] = useState([]);
  const [diagnostics, setDiagnostics] = useState(null);
  const [evolutions, setEvolutions] = useState([]);

  // Job Reels & Profile state
  const [applyDraft, setApplyDraft] = useState(null);
  const [refTargetJob, setRefTargetJob] = useState(null);
  const [refForm, setRefForm] = useState({ referrer_name: "", referrer_email: "", post_context: "" });
  const [activeReferralDraft, setActiveReferralDraft] = useState(null);
  const [jobNotice, setJobNotice] = useState("");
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

  // Chat state
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [chatNotice, setChatNotice] = useState("");

  // Browser state
  const [browserUrl, setBrowserUrl] = useState("httpbin.org/forms/post");
  const [browsing, setBrowsing] = useState(false);
  const [browseResult, setBrowseResult] = useState(null);
  const [formValues, setFormValues] = useState({});
  const [confirmL3, setConfirmL3] = useState(false);
  const [filling, setFilling] = useState(false);
  const [fillResult, setFillResult] = useState(null);
  const [browserNotice, setBrowserNotice] = useState("");

  // Vault & Studio state
  const [isResumeUpload, setIsResumeUpload] = useState(true);
  const [fileNotice, setFileNotice] = useState("");
  const [pasteForm, setPasteForm] = useState({ title: "", content: "", is_resume: false });
  const [folderInput, setFolderInput] = useState({ folder_path: "", label: "" });
  const [browsedDir, setBrowsedDir] = useState(null);
  const [readPreview, setReadPreview] = useState(null);
  const [evolvePrompt, setEvolvePrompt] = useState("");
  const [evolveNotice, setEvolveNotice] = useState("");
  const [healing, setHealing] = useState(false);
  const [proposing, setProposing] = useState(false);
  const [applyingId, setApplyingId] = useState(null);
  const [memForm, setMemForm] = useState({ category: "preferences", key_name: "", value: "" });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("neural_ai_theme", theme);
  }, [theme]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const loadAll = async () => {
    const [h, m, j, p, mem, docs, folders, sessions, diag, evos, radar, refs] = await Promise.all([
      apiFetch("/api/health"),
      apiFetch("/api/messages"),
      apiFetch("/api/jobs"),
      apiFetch("/api/permissions"),
      apiFetch("/api/memory"),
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
    setJobData(j || { profile: null, jobs: [] });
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
    setPermissions(p || { autonomy_mode: "assistant", levels: [] });
    setMemory(mem.memory || []);
    setDocuments(docs.documents || []);
    setAuthFolders(folders.folders || []);
    setBrowserSessions(sessions.sessions || []);
    setDiagnostics(diag);
    setEvolutions(evos.evolutions || []);
    setHiddenRadar(radar || { active_resume: "", presets: [] });
    setReferrals(refs.referrals || []);
  };

  useEffect(() => {
    loadAll();
  }, []);

  // Handlers
  const handleSend = async (override) => {
    const text = (override ?? input).trim();
    if (!text || sending) return;
    setSending(true);
    setInput("");
    try {
      await apiFetch("/api/chat", { method: "POST", body: JSON.stringify({ message: text }) });
      await loadAll();
    } finally {
      setSending(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    await apiFetch("/api/jobs/profile", { method: "PUT", body: JSON.stringify(profileForm) });
    setJobNotice("Global Candidate Profile saved — Job Reels & Hidden Radar updated.");
    await loadAll();
  };

  const handleAddJob = async (e) => {
    e.preventDefault();
    if (!jobForm.company.trim() || !jobForm.title.trim()) return;
    const res = await apiFetch("/api/jobs", { method: "POST", body: JSON.stringify(jobForm) });
    if (res.duplicate) setJobNotice("Already in your Job Reels feed.");
    else {
      setJobNotice(`Scored ${res.job.match_score}% Match: ${res.job.title} at ${res.job.company}`);
      setJobForm((p) => ({ ...p, title: "", company: "", notes: "" }));
    }
    await loadAll();
  };

  const handleJobStatus = async (jobId, status) => {
    await apiFetch(`/api/jobs/${jobId}`, { method: "PATCH", body: JSON.stringify({ status }) });
    await loadAll();
  };

  const handleApplyWithMe = async (jobId, markApplied = false) => {
    const res = await apiFetch(`/api/jobs/${jobId}/apply-draft`, {
      method: "POST",
      body: JSON.stringify({ recipient_email: "", mark_applied: markApplied }),
    });
    setApplyDraft(res.draft);
    setActiveReferralDraft(null);
    setRefTargetJob(null);
    setJobNotice(
      markApplied
        ? `Marked Applied for ${res.draft.role_title} at ${res.draft.company}.`
        : `Tailored email ready using ${res.draft.resume_filename}. Review & send below.`
    );
    await loadAll();
  };

  const handleCreateReferralDraft = async (e) => {
    e.preventDefault();
    if (!refTargetJob) return;
    const res = await apiFetch(`/api/jobs/${refTargetJob.id}/referral-draft`, {
      method: "POST",
      body: JSON.stringify(refForm),
    });
    setActiveReferralDraft(res.referral);
    setRefTargetJob(null);
    setRefForm({ referrer_name: "", referrer_email: "", post_context: "" });
    setJobNotice(`Warm referral drafted for ${res.referral.company}.`);
    await loadAll();
  };

  const handleReferralStatus = async (refId, status) => {
    await apiFetch(`/api/jobs/referrals/${refId}`, { method: "PATCH", body: JSON.stringify({ status }) });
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

  const handleBrowseWeb = async (e) => {
    e?.preventDefault();
    if (!browserUrl.trim() || browsing) return;
    setBrowsing(true);
    setBrowserNotice("");
    setFillResult(null);
    setConfirmL3(false);
    try {
      const res = await apiFetch("/api/browser/browse", { method: "POST", body: JSON.stringify({ url: browserUrl }) });
      setBrowseResult(res);
      const init = {};
      (res.fields || []).forEach((f) => {
        init[f.selector] = "";
      });
      setFormValues(init);
      setBrowserNotice(`Loaded '${res.page_title}' — ${(res.fields || []).length} field(s) detected.`);
      await loadAll();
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
        next[f.selector] = `Availability: ${prof.availability || "Immediate"}. ${prof.work_authorization || "Open globally."}`;
      }
    });
    setFormValues(next);
    setBrowserNotice("Global Profile details matched into form fields.");
  };

  const handleFillForm = async (submit) => {
    if (!browseResult || filling) return;
    setFilling(true);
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
          ? `Level 3 Approved: Submitted ${res.filled_fields.length} field(s).`
          : `Level 2 Safe Preview: Filled ${res.filled_fields.length} field(s) without submitting.`
      );
      await loadAll();
    } finally {
      setFilling(false);
    }
  };

  const handleFileUpload = async (file, markResume, target = "files") => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("doc_type", markResume ? "resume" : "context");
    fd.append("is_resume", markResume ? "true" : "false");
    const res = await apiFetch("/api/files/upload", { method: "POST", body: fd });
    const msg = `Uploaded '${res.document.filename}' (${res.document.char_count} chars).`;
    if (target === "chat") setChatNotice(msg);
    else setFileNotice(msg);
    await loadAll();
  };

  const handlePasteContext = async (e) => {
    e.preventDefault();
    if (!pasteForm.title.trim() || !pasteForm.content.trim()) return;
    const res = await apiFetch("/api/files/context", { method: "POST", body: JSON.stringify(pasteForm) });
    setFileNotice(`Saved '${res.document.filename}'.`);
    setPasteForm({ title: "", content: "", is_resume: false });
    await loadAll();
  };

  const handleDeleteDoc = async (id) => {
    await apiFetch(`/api/files/${id}`, { method: "DELETE" });
    await loadAll();
  };

  const handleAuthorizeFolder = async (e) => {
    e.preventDefault();
    if (!folderInput.folder_path.trim()) return;
    await apiFetch("/api/local-files/folders", { method: "POST", body: JSON.stringify(folderInput) });
    setFolderInput({ folder_path: "", label: "" });
    await loadAll();
  };

  const handleRevokeFolder = async (id) => {
    await apiFetch(`/api/local-files/folders/${id}`, { method: "DELETE" });
    setBrowsedDir(null);
    await loadAll();
  };

  const handleBrowseDir = async (dirPath) => {
    const data = await apiFetch(`/api/local-files/browse?path=${encodeURIComponent(dirPath)}`);
    setBrowsedDir(data);
    setReadPreview(null);
  };

  const handleReadFile = async (filePath, ingest) => {
    const data = await apiFetch("/api/local-files/read", {
      method: "POST",
      body: JSON.stringify({ file_path: filePath, ingest_to_context: ingest }),
    });
    setReadPreview(data);
    if (ingest) await loadAll();
  };

  const handleAutoHeal = async () => {
    setHealing(true);
    try {
      const res = await apiFetch("/api/evolve/heal", { method: "POST" });
      if (res.diagnostics) setDiagnostics(res.diagnostics);
      setEvolveNotice("Auto-Heal scan completed cleanly.");
      await loadAll();
    } finally {
      setHealing(false);
    }
  };

  const handleProposeEvolution = async (e) => {
    e.preventDefault();
    if (!evolvePrompt.trim() || proposing) return;
    setProposing(true);
    try {
      await apiFetch("/api/evolve/propose", { method: "POST", body: JSON.stringify({ prompt: evolvePrompt }) });
      setEvolvePrompt("");
      setEvolveNotice("New feature code patch generated below.");
      await loadAll();
    } finally {
      setProposing(false);
    }
  };

  const handleApplyEvolution = async (evoId) => {
    setApplyingId(evoId);
    try {
      await apiFetch(`/api/evolve/apply/${evoId}`, { method: "POST" });
      setEvolveNotice(`Applied Evolution #${evoId} cleanly.`);
      await loadAll();
    } finally {
      setApplyingId(null);
    }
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
  const isCloudDemo = health?.mode === "cloud_demo";

  const quickCommands = [
    { label: "Scroll Job Reels (Insta Feed)", action: () => setActiveMode("reels") },
    { label: "Chat with AI Copilot (WhatsApp Mode)", action: () => setActiveMode("chat") },
    { label: "Open Hidden Jobs Radar & Browser (Chrome Mode)", action: () => setActiveMode("browser") },
    { label: "Manage Resume, Self-Evolve & Guardrails", action: () => setActiveMode("studio") },
    { label: "Switch Theme: Aurora Dark", action: () => setTheme("aurora") },
    { label: "Switch Theme: Cyber Neon", action: () => setTheme("cyber") },
    { label: "Switch Theme: Solar Light", action: () => setTheme("light") },
  ].filter((c) => c.label.toLowerCase().includes(cmdQuery.toLowerCase()));

  return (
    <div className="min-h-screen relative flex flex-col">
      {/* Animated Futuristic Aurora Art Canvas */}
      <div className="aurora-canvas" aria-hidden="true">
        <div className="aurora-orb aurora-orb-1" />
        <div className="aurora-orb aurora-orb-2" />
        <div className="aurora-orb aurora-orb-3" />
      </div>
      <div className="grid-mesh" aria-hidden="true" />

      {/* Sleek Floating Top Header */}
      <header className="sticky top-0 z-30 px-4 pt-3 pb-2">
        <div className="max-w-6xl mx-auto glass-dock rounded-full px-4 py-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-cyan-400 via-sky-500 to-indigo-500 flex items-center justify-center shadow-lg shadow-cyan-500/30 shrink-0">
              <Cpu className="h-4.5 w-4.5 text-slate-950" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-tight text-sm truncate">Neural AI OS</span>
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-400/15 text-emerald-400 border border-emerald-400/30">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {isCloudDemo ? "Live Cloud" : "Llama 3.2"}
                </span>
              </div>
              <p className="hidden md:block text-[10px] opacity-65 truncate">
                Scroll like Insta · Chat like WhatsApp · Hunt like Chrome · Worldwide
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Cmd+K Search Trigger */}
            <button
              onClick={() => setCmdOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-950/50 border border-white/10 hover:border-cyan-400/40 text-xs opacity-80 hover:opacity-100 transition"
            >
              <Search className="h-3.5 w-3.5 text-cyan-400" />
              <span>Quick Jump</span>
              <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 font-mono">⌘K</kbd>
            </button>

            {/* 3-Theme Color Art Switcher */}
            <div className="flex items-center p-0.5 rounded-full bg-slate-950/50 border border-white/10">
              {THEMES.map((t) => {
                const Icon = t.icon;
                const active = theme === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setTheme(t.id)}
                    title={`${t.label} theme`}
                    className={`p-1.5 rounded-full transition ${
                      active ? "bg-cyan-400 text-slate-950 shadow" : "opacity-65 hover:opacity-100"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                );
              })}
            </div>

            <button
              onClick={loadAll}
              title="Refresh live data"
              className="p-2 rounded-full bg-slate-950/50 border border-white/10 hover:border-cyan-400/40 transition"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Active Workspace View */}
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 pt-3">
        {activeMode === "reels" && (
          <JobReelsView
            jobData={jobData}
            referrals={referrals}
            activeResume={activeResume}
            profileForm={profileForm}
            setProfileForm={setProfileForm}
            handleSaveProfile={handleSaveProfile}
            jobForm={jobForm}
            setJobForm={setJobForm}
            handleAddJob={handleAddJob}
            handleJobStatus={handleJobStatus}
            handleApplyWithMe={handleApplyWithMe}
            applyDraft={applyDraft}
            setApplyDraft={setApplyDraft}
            refTargetJob={refTargetJob}
            setRefTargetJob={setRefTargetJob}
            refForm={refForm}
            setRefForm={setRefForm}
            handleCreateReferralDraft={handleCreateReferralDraft}
            activeReferralDraft={activeReferralDraft}
            setActiveReferralDraft={setActiveReferralDraft}
            handleReferralStatus={handleReferralStatus}
            openMailtoDraft={openMailtoDraft}
            jobNotice={jobNotice}
            setJobNotice={setJobNotice}
            onOpenVault={() => setActiveMode("studio")}
          />
        )}

        {activeMode === "chat" && (
          <WhatsAppChatView
            messages={messages}
            input={input}
            setInput={setInput}
            sending={sending}
            handleSend={handleSend}
            handleFileUpload={handleFileUpload}
            chatNotice={chatNotice}
            documents={documents}
            jobData={jobData}
            referrals={referrals}
            isCloudDemo={isCloudDemo}
            onJumpReels={() => setActiveMode("reels")}
          />
        )}

        {activeMode === "browser" && (
          <ChromeBrowserView
            hiddenRadar={hiddenRadar}
            openRadarQuery={openRadarQuery}
            browserUrl={browserUrl}
            setBrowserUrl={setBrowserUrl}
            browsing={browsing}
            browseResult={browseResult}
            handleBrowseWeb={handleBrowseWeb}
            formValues={formValues}
            setFormValues={setFormValues}
            handleAutoFillProfile={handleAutoFillProfile}
            confirmL3={confirmL3}
            setConfirmL3={setConfirmL3}
            filling={filling}
            handleFillForm={handleFillForm}
            fillResult={fillResult}
            browserNotice={browserNotice}
            browserSessions={browserSessions}
          />
        )}

        {activeMode === "studio" && (
          <StudioVaultView
            diagnostics={diagnostics}
            healing={healing}
            handleAutoHeal={handleAutoHeal}
            evolvePrompt={evolvePrompt}
            setEvolvePrompt={setEvolvePrompt}
            proposing={proposing}
            handleProposeEvolution={handleProposeEvolution}
            evolutions={evolutions}
            applyingId={applyingId}
            handleApplyEvolution={handleApplyEvolution}
            evolveNotice={evolveNotice}
            isResumeUpload={isResumeUpload}
            setIsResumeUpload={setIsResumeUpload}
            handleFileUpload={handleFileUpload}
            fileNotice={fileNotice}
            pasteForm={pasteForm}
            setPasteForm={setPasteForm}
            handlePasteContext={handlePasteContext}
            documents={documents}
            handleDeleteDoc={handleDeleteDoc}
            folderInput={folderInput}
            setFolderInput={setFolderInput}
            handleAuthorizeFolder={handleAuthorizeFolder}
            authFolders={authFolders}
            handleBrowseDir={handleBrowseDir}
            handleRevokeFolder={handleRevokeFolder}
            browsedDir={browsedDir}
            handleReadFile={handleReadFile}
            readPreview={readPreview}
            memory={memory}
            memForm={memForm}
            setMemForm={setMemForm}
            handleAddMemory={handleAddMemory}
            handleDeleteMemory={handleDeleteMemory}
            permissions={permissions}
            handleModeToggle={handleModeToggle}
          />
        )}
      </main>

      {/* Floating VisionOS-Style Spatial Bottom Dock */}
      <nav className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 px-3 w-full max-w-xl">
        <div className="glass-dock rounded-full p-1.5 flex items-center justify-between gap-1">
          {MODES.map((m) => {
            const Icon = m.icon;
            const active = activeMode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setActiveMode(m.id)}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-full transition-all duration-200 ${
                  active
                    ? "bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 text-slate-950 font-bold shadow-lg shadow-cyan-500/30 scale-[1.02]"
                    : "opacity-75 hover:opacity-100 hover:bg-white/5"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <div className="text-left hidden sm:block leading-none">
                  <div className="text-xs font-bold">{m.label}</div>
                  <div className={`text-[9px] mt-0.5 ${active ? "text-slate-900/80" : "opacity-65"}`}>{m.hint}</div>
                </div>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Cmd+K Futuristic Command Palette */}
      {cmdOpen && (
        <div
          onClick={() => setCmdOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex items-start justify-center pt-24 px-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-dock rounded-3xl w-full max-w-lg overflow-hidden animate-spring"
          >
            <div className="px-4 py-3 border-b border-white/10 flex items-center gap-2.5">
              <Command className="h-4 w-4 text-cyan-400" />
              <input
                autoFocus
                type="text"
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Jump to Job Reels, Copilot Chat, Chrome Radar, or switch theme..."
                className="flex-1 bg-transparent text-sm focus:outline-none"
              />
              <button onClick={() => setCmdOpen(false)} className="opacity-60 hover:opacity-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-2 max-h-72 overflow-y-auto space-y-1">
              {quickCommands.map((c) => (
                <button
                  key={c.label}
                  onClick={() => {
                    c.action();
                    setCmdOpen(false);
                    setCmdQuery("");
                  }}
                  className="w-full text-left px-3.5 py-2.5 rounded-2xl hover:bg-cyan-400/15 hover:text-cyan-300 text-xs font-medium flex items-center justify-between transition"
                >
                  <span>{c.label}</span>
                  <Palette className="h-3.5 w-3.5 opacity-40" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
