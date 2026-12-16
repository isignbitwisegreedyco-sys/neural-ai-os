import React, { useEffect, useState } from "react";
import { handleDemoApi } from "./demoFallback";
import LandingPage from "./components/LandingPage";
import AuthModal from "./components/AuthModal";
import WorkspaceApp from "./components/WorkspaceApp";

const SESSION_KEY = "neuraljobs_user_session_v1";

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
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(SESSION_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [authModal, setAuthModal] = useState(null); // null | "login" | "signup"

  // Workspace data
  const [health, setHealth] = useState(null);
  const [messages, setMessages] = useState([]);
  const [jobData, setJobData] = useState({ profile: null, jobs: [] });
  const [hiddenRadar, setHiddenRadar] = useState({ active_resume: "", presets: [] });
  const [referrals, setReferrals] = useState([]);
  const [permissions, setPermissions] = useState({ autonomy_mode: "assistant", levels: [] });
  const [documents, setDocuments] = useState([]);
  const [diagnostics, setDiagnostics] = useState(null);

  // Forms & interactive drafts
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

  // Chat & files
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [chatNotice, setChatNotice] = useState("");
  const [fileNotice, setFileNotice] = useState("");

  // Browser inspector
  const [browserUrl, setBrowserUrl] = useState("httpbin.org/forms/post");
  const [browsing, setBrowsing] = useState(false);
  const [browseResult, setBrowseResult] = useState(null);
  const [formValues, setFormValues] = useState({});
  const [confirmL3, setConfirmL3] = useState(false);
  const [filling, setFilling] = useState(false);
  const [browserNotice, setBrowserNotice] = useState("");

  const loadAll = async () => {
    const [h, m, j, p, docs, diag, radar, refs] = await Promise.all([
      apiFetch("/api/health"),
      apiFetch("/api/messages"),
      apiFetch("/api/jobs"),
      apiFetch("/api/permissions"),
      apiFetch("/api/files"),
      apiFetch("/api/evolve/diagnostics"),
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
    setDocuments(docs.documents || []);
    setDiagnostics(diag);
    setHiddenRadar(radar || { active_resume: "", presets: [] });
    setReferrals(refs.referrals || []);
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
      await apiFetch("/api/chat", { method: "POST", body: JSON.stringify({ message: text }) });
      await loadAll();
    } finally {
      setSending(false);
    }
  };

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

  const handleBrowseWeb = async (e) => {
    e?.preventDefault();
    if (!browserUrl.trim() || browsing) return;
    setBrowsing(true);
    setBrowserNotice("");
    setConfirmL3(false);
    try {
      const res = await apiFetch("/api/browser/browse", { method: "POST", body: JSON.stringify({ url: browserUrl }) });
      setBrowseResult(res);
      const init = {};
      (res.fields || []).forEach((f) => {
        init[f.selector] = "";
      });
      setFormValues(init);
      setBrowserNotice(`Detected ${(res.fields || []).length} field(s) on ${res.page_title}.`);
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
      jobData={jobData}
      hiddenRadar={hiddenRadar}
      referrals={referrals}
      messages={messages}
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
      handleFileUpload={handleFileUpload}
      handleDeleteDoc={handleDeleteDoc}
      fileNotice={fileNotice}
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
      browserNotice={browserNotice}
    />
  );
}
