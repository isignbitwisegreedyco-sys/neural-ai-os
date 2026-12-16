import React, { useEffect, useState } from "react";
import LandingPage from "./components/LandingPage";
import AuthModal from "./components/AuthModal";
import WorkspaceApp from "./components/WorkspaceApp";

const SESSION_KEY = "neuraljobs_user_session_v1";

async function apiFetch(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = isFormData
    ? { ...(options.headers || {}) }
    : { "Content-Type": "application/json", ...(options.headers || {}) };
  let res;
  try {
    res = await fetch(path, { ...options, headers });
  } catch {
    throw new Error("Cannot reach Neural AI OS backend at " + path + ". Start the backend and try again.");
  }
  const contentType = res.headers.get("content-type") || "";
  const payload = contentType.includes("application/json") ? await res.json() : await res.text();
  if (!res.ok) {
    const detail = typeof payload === "object" ? payload.detail : payload;
    throw new Error(detail || ("Backend request failed (" + res.status + ")."));
  }
  if (!contentType.includes("application/json")) {
    throw new Error("Unexpected backend response for " + path + "; no demo data was substituted.");
  }
  return payload;
}

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(SESSION_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [authModal, setAuthModal] = useState(null);

  // Core Workspace data
  const [health, setHealth] = useState(null);
  const [messages, setMessages] = useState([]);
  const [skills, setSkills] = useState([]);
  const [knowledge, setKnowledge] = useState([]);
  const [codeFiles, setCodeFiles] = useState([]);
  const [evolutions, setEvolutions] = useState([]);

  // Job Hunter data
  const [jobData, setJobData] = useState({ profile: null, jobs: [] });
  const [hiddenRadar, setHiddenRadar] = useState({ active_resume: "", presets: [] });
  const [referrals, setReferrals] = useState([]);
  const [permissions, setPermissions] = useState({ autonomy_mode: "assistant", levels: [] });
  const [documents, setDocuments] = useState([]);
  const [diagnostics, setDiagnostics] = useState(null);

  // Interactive Job drafts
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

  // Chat, Deep Think, Skills & LLM router
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [chatNotice, setChatNotice] = useState("");
  const [fileNotice, setFileNotice] = useState("");
  const [llmMode, setLlmMode] = useState("ollama");
  const [hasGeminiKey, setHasGeminiKey] = useState(false);
  const [thinkingMode, setThinkingMode] = useState("deep");
  const [selectedSkill, setSelectedSkill] = useState("");

  // AI Browser (Search + Browse + Page Copilot + Form Auto-Fill)
  const [browserUrl, setBrowserUrl] = useState("httpbin.org/forms/post");
  const [browsing, setBrowsing] = useState(false);
  const [browseResult, setBrowseResult] = useState(null);
  const [searchResults, setSearchResults] = useState(null);
  const [pageAnswer, setPageAnswer] = useState(null);
  const [askingPage, setAskingPage] = useState(false);
  const [formValues, setFormValues] = useState({});
  const [confirmL3, setConfirmL3] = useState(false);
  const [filling, setFilling] = useState(false);
  const [browserNotice, setBrowserNotice] = useState("");

  // Code & Evolve Studio
  const [codeOutput, setCodeOutput] = useState(null);
  const [runningCode, setRunningCode] = useState(false);

  const loadAll = async () => {
    const [h, m, j, p, docs, diag, radar, refs, settingsRes, sk, kn, cf, ev] = await Promise.all([
      apiFetch("/api/health"),
      apiFetch("/api/messages"),
      apiFetch("/api/jobs"),
      apiFetch("/api/permissions"),
      apiFetch("/api/files"),
      apiFetch("/api/evolve/diagnostics"),
      apiFetch("/api/jobs/hidden-radar"),
      apiFetch("/api/jobs/referrals"),
      apiFetch("/api/settings"),
      apiFetch("/api/skills"),
      apiFetch("/api/knowledge"),
      apiFetch("/api/code/files"),
      apiFetch("/api/evolve/list"),
    ]);
    setHealth(h);
    setMessages(m.messages || []);
    setSkills(sk.skills || []);
    setKnowledge(kn.knowledge || []);
    setCodeFiles(cf.files || []);
    setEvolutions(ev.evolutions || []);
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
    setDocuments(docs.documents || []);
    setDiagnostics(diag);
    setHiddenRadar(radar || { active_resume: "", presets: [] });
    setReferrals(refs.referrals || []);
    const settingsMap = Object.fromEntries((settingsRes?.settings || []).map((s) => [s.key, s.value]));
    if (settingsMap.llm_mode) setLlmMode(settingsMap.llm_mode);
    setHasGeminiKey(Boolean(settingsMap.gemini_api_key));
  };

  useEffect(() => {
    if (user) loadAll();
  }, [user]);

  const handleAuthenticate = async (account) => {
    setUser(account);
    setAuthModal(null);
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(account));
    } catch {
      // ignore
    }
    await apiFetch("/api/jobs/profile", {
      method: "PUT",
      body: JSON.stringify({
        candidate_name: account.name,
        candidate_email: account.email,
        target_role: account.target_role || "Any Role",
        target_location: account.target_location || "Worldwide / Remote",
      }),
    });
    await loadAll();
  };

  const handleLogout = () => {
    setUser(null);
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  };

  const handleSend = async (override) => {
    const text = (override ?? input).trim();
    if (!text || sending) return;
    setSending(true);
    setInput("");
    try {
      await apiFetch("/api/chat", {
        method: "POST",
        body: JSON.stringify({
          message: text,
          thinking_mode: thinkingMode,
          skill_slug: selectedSkill,
        }),
      });
      await loadAll();
    } finally {
      setSending(false);
    }
  };

  const handleLlmModeChange = async (nextMode) => {
    setLlmMode(nextMode);
    await apiFetch("/api/settings/llm", {
      method: "POST",
      body: JSON.stringify({ llm_mode: nextMode }),
    });
    const label = nextMode === "ollama" ? "Local Llama (Ollama)" : nextMode === "gemini" ? "Gemini API" : "Auto (Llama → Gemini)";
    setChatNotice(`Switched AI brain to ${label}.`);
    await loadAll();
  };

  const handleSaveGeminiKey = async (apiKey) => {
    const trimmed = (apiKey || "").trim();
    if (!trimmed) return;
    await apiFetch("/api/settings/llm", {
      method: "POST",
      body: JSON.stringify({ llm_mode: llmMode, gemini_api_key: trimmed }),
    });
    setHasGeminiKey(true);
    setChatNotice("Gemini API key saved.");
    await loadAll();
  };

  // Skills & Learning handlers
  const handleCreateSkill = async (payload) => {
    const res = await apiFetch("/api/skills", { method: "POST", body: JSON.stringify(payload) });
    setChatNotice(`Skill '${res.skill?.name || payload.name}' created & activated.`);
    await loadAll();
  };

  const handleToggleSkill = async (skillId) => {
    await apiFetch(`/api/skills/${skillId}/toggle`, { method: "PATCH" });
    await loadAll();
  };

  const handleDeleteSkill = async (skillId) => {
    await apiFetch(`/api/skills/${skillId}`, { method: "DELETE" });
    await loadAll();
  };

  const handleLearnKnowledge = async (payload) => {
    const res = await apiFetch("/api/knowledge/learn", { method: "POST", body: JSON.stringify(payload) });
    const skillNote = res.skill ? ` + forged skill '${res.skill.name}'` : "";
    setChatNotice(`Learned '${res.knowledge?.title || payload.title}'${skillNote}.`);
    await loadAll();
    return res;
  };

  const handleDeleteKnowledge = async (id) => {
    await apiFetch(`/api/knowledge/${id}`, { method: "DELETE" });
    await loadAll();
  };

  // Code & Self-Evolve handlers
  const handleRunCode = async (code, filename = "") => {
    setRunningCode(true);
    try {
      const res = await apiFetch("/api/code/run", {
        method: "POST",
        body: JSON.stringify({ code, filename }),
      });
      setCodeOutput(res);
      await loadAll();
      return res;
    } finally {
      setRunningCode(false);
    }
  };

  const handleAutoHeal = async () => {
    const res = await apiFetch("/api/evolve/heal", { method: "POST" });
    setJobNotice(res.summary || "Auto-Heal completed.");
    await loadAll();
  };

  const handleProposeEvolution = async (prompt) => {
    const res = await apiFetch("/api/evolve/propose", { method: "POST", body: JSON.stringify({ prompt }) });
    await loadAll();
    return res.evolution;
  };

  const handleApplyEvolution = async (evoId) => {
    const res = await apiFetch(`/api/evolve/apply/${evoId}`, { method: "POST" });
    setJobNotice(res.message || "Evolution applied & hot-reloaded.");
    await loadAll();
  };

  // Browser Search, Browse & Page Copilot
  const handleWebSearch = async (query) => {
    if (!query.trim() || browsing) return;
    setBrowsing(true);
    setBrowserNotice("");
    try {
      const res = await apiFetch("/api/browser/search", {
        method: "POST",
        body: JSON.stringify({ query: query.trim(), max_results: 6 }),
      });
      setSearchResults(res);
      setBrowserNotice(`Found ${(res.results || []).length} live web result(s) for "${query.trim()}".`);
      await loadAll();
    } finally {
      setBrowsing(false);
    }
  };

  const handleBrowseWeb = async (e, overrideUrl) => {
    e?.preventDefault();
    const target = (overrideUrl || browserUrl).trim();
    if (!target || browsing) return;
    setBrowserUrl(target);
    setBrowsing(true);
    setBrowserNotice("");
    setPageAnswer(null);
    setConfirmL3(false);
    try {
      const res = await apiFetch("/api/browser/browse", { method: "POST", body: JSON.stringify({ url: target }) });
      setBrowseResult(res);
      const init = {};
      (res.fields || []).forEach((f) => {
        init[f.selector] = "";
      });
      setFormValues(init);
      setBrowserNotice(`Loaded ${res.page_title} · ${(res.fields || []).length} form field(s) detected.`);
      await loadAll();
    } finally {
      setBrowsing(false);
    }
  };

  const handleAskPage = async (question) => {
    if (!browseResult || !question.trim() || askingPage) return;
    setAskingPage(true);
    try {
      const res = await apiFetch("/api/browser/ask", {
        method: "POST",
        body: JSON.stringify({
          url: browseResult.url,
          question: question.trim(),
          page_text: browseResult.summary || "",
        }),
      });
      setPageAnswer(res);
    } finally {
      setAskingPage(false);
    }
  };

  const handleAutoFillProfile = () => {
    if (!browseResult?.fields?.length) return;
    const prof = jobData.profile || {};
    const next = { ...formValues };
    browseResult.fields.forEach((f) => {
      const k = `${f.label} ${f.name} ${f.placeholder}`.toLowerCase();
      if (k.includes("name")) next[f.selector] = prof.candidate_name || user?.name || "Your Name";
      else if (k.includes("email") || k.includes("mail")) next[f.selector] = prof.candidate_email || user?.email || "you@example.com";
      else if (k.includes("city") || k.includes("location")) next[f.selector] = prof.target_location || "Worldwide / Remote";
      else if (k.includes("note") || k.includes("comment")) next[f.selector] = `Available ${prof.availability || "immediately"}.`;
    });
    setFormValues(next);
    setBrowserNotice("Matched your global profile into the form fields.");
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
      setBrowserNotice(
        res.submitted
          ? `Level 3 approved: submitted ${res.filled_fields.length} field(s).`
          : `Level 2 preview: filled ${res.filled_fields.length} field(s) safely.`
      );
      await loadAll();
    } finally {
      setFilling(false);
    }
  };

  // Job Hunter handlers
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    await apiFetch("/api/jobs/profile", { method: "PUT", body: JSON.stringify(profileForm) });
    setJobNotice("Profile saved—matches and Hidden Radar updated.");
    await loadAll();
  };

  const handleAddJob = async (e) => {
    e.preventDefault();
    if (!jobForm.company.trim() || !jobForm.title.trim()) return;
    const res = await apiFetch("/api/jobs", { method: "POST", body: JSON.stringify(jobForm) });
    if (res.duplicate) setJobNotice("This role is already in your drop.");
    else {
      setJobNotice(`Added ${res.job.title} at ${res.job.company} (${res.job.match_score}% match).`);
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
        : `Tailored email ready using ${res.draft.resume_filename}.`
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

  const handleFileUpload = async (file, markResume, target = "files") => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("doc_type", markResume ? "resume" : "context");
    fd.append("is_resume", markResume ? "true" : "false");
    const res = await apiFetch("/api/files/upload", { method: "POST", body: fd });
    const msg = `Uploaded '${res.document.filename}'.`;
    if (target === "chat") setChatNotice(msg);
    else setFileNotice(msg);
    await loadAll();
  };

  const handleDeleteDoc = async (id) => {
    await apiFetch(`/api/files/${id}`, { method: "DELETE" });
    await loadAll();
  };

  if (!user) {
    return (
      <>
        <LandingPage
          onOpenAuth={(mode) => setAuthModal(mode)}
          onTryDemo={() =>
            handleAuthenticate({
              name: "Guest",
              email: "",
              target_role: "Any Role",
              target_location: "Worldwide / Remote",
            })
          }
        />
        {authModal && (
          <AuthModal
            initialMode={authModal}
            onClose={() => setAuthModal(null)}
            onAuthenticate={handleAuthenticate}
          />
        )}
      </>
    );
  }

  return (
    <WorkspaceApp
      user={user}
      onLogout={handleLogout}
      isCloudDemo={health?.mode === "cloud_demo"}
      onRefresh={loadAll}
      messages={messages}
      skills={skills}
      knowledge={knowledge}
      codeFiles={codeFiles}
      evolutions={evolutions}
      thinkingMode={thinkingMode}
      setThinkingMode={setThinkingMode}
      selectedSkill={selectedSkill}
      setSelectedSkill={setSelectedSkill}
      handleCreateSkill={handleCreateSkill}
      handleToggleSkill={handleToggleSkill}
      handleDeleteSkill={handleDeleteSkill}
      handleLearnKnowledge={handleLearnKnowledge}
      handleDeleteKnowledge={handleDeleteKnowledge}
      handleRunCode={handleRunCode}
      codeOutput={codeOutput}
      runningCode={runningCode}
      handleAutoHeal={handleAutoHeal}
      handleProposeEvolution={handleProposeEvolution}
      handleApplyEvolution={handleApplyEvolution}
      jobData={jobData}
      hiddenRadar={hiddenRadar}
      referrals={referrals}
      documents={documents}
      permissions={permissions}
      diagnostics={diagnostics}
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
      openRadarQuery={openRadarQuery}
      jobNotice={jobNotice}
      setJobNotice={setJobNotice}
      input={input}
      setInput={setInput}
      sending={sending}
      handleSend={handleSend}
      chatNotice={chatNotice}
      llmMode={llmMode}
      hasGeminiKey={hasGeminiKey}
      onChangeLlmMode={handleLlmModeChange}
      onSaveGeminiKey={handleSaveGeminiKey}
      handleFileUpload={handleFileUpload}
      handleDeleteDoc={handleDeleteDoc}
      fileNotice={fileNotice}
      browserUrl={browserUrl}
      setBrowserUrl={setBrowserUrl}
      browsing={browsing}
      browseResult={browseResult}
      searchResults={searchResults}
      handleWebSearch={handleWebSearch}
      handleBrowseWeb={handleBrowseWeb}
      handleAskPage={handleAskPage}
      pageAnswer={pageAnswer}
      askingPage={askingPage}
      formValues={formValues}
      setFormValues={setFormValues}
      handleAutoFillProfile={handleAutoFillProfile}
      confirmL3={confirmL3}
      setConfirmL3={setConfirmL3}
      filling={filling}
      handleFillForm={handleFillForm}
      browserNotice={browserNotice}
    />
  );
}
