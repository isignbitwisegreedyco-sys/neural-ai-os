import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  Bookmark,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  Mic,
  Play,
  Plus,
  Presentation,
  Radar,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  X,
} from "lucide-react";

function safeExternalUrl(raw) {
  const s = String(raw || "").trim();
  return /^https?:\/\//i.test(s) ? s : "";
}

function extractJobDetails(job) {
  const details = job?.details && typeof job.details === "object" ? job.details : {};
  return {
    source: details.source || job.source || "AI Discovery",
    matched_skills: Array.isArray(details.matched_skills) ? details.matched_skills : [],
    reasons: Array.isArray(details.reasons) ? details.reasons : [],
    freshness_label: details.freshness_label || job.freshness_label || "",
    posted_ts: Number(details.posted_ts || job.posted_ts || 0),
    application_email: details.application_email || null,
    referral_leads: Array.isArray(details.referral_leads) ? details.referral_leads : [],
    referral_drafts: Array.isArray(details.referral_drafts) ? details.referral_drafts : [],
  };
}

function isFreshJob(job) {
  const d = extractJobDetails(job);
  if (d.posted_ts > 0) {
    return Date.now() / 1000 - d.posted_ts <= 7 * 86400;
  }
  const label = (d.freshness_label || "").toLowerCase();
  return /^(just now|today|\d+[mh] ago|[1-7]d ago|fresh)/.test(label);
}

export default function JobHunterWorkspace({
  user,
  jobData,
  hiddenRadar,
  referrals = [],
  documents = [],
  profileForm,
  setProfileForm,
  handleSaveProfile,
  jobForm,
  setJobForm,
  handleAddJob,
  handleJobStatus,
  handleReferralStatus,
  openMailtoDraft,
  openRadarQuery,
  jobNotice,
  fileNotice,
  handleFileUpload,
  handleDeleteDoc,
  agentRuns = [],
  activeRunSnapshot,
  onRunGlobalJobHunter,
  onCancelRun,
  onRecoverRun,
  onImportRun,
  onBuildDraftPair,
  onReadySendEmail,
  onStartJobInterview,
  onStartJobDeck,
  onOpenAutofillVault,
  onTailorJob,
}) {
  const [jobSubTab, setJobSubTab] = useState("ready");
  const [showAddJob, setShowAddJob] = useState(false);
  const [freshOnly, setFreshOnly] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [hunting, setHunting] = useState(false);
  const [sendingKey, setSendingKey] = useState("");
  const [confirmL3Send, setConfirmL3Send] = useState(false);
  const [localError, setLocalError] = useState("");
  const [tailorByJob, setTailorByJob] = useState({});
  const [tailoringId, setTailoringId] = useState("");

  // Per-job editable apply + referral state (works for both UUID cloud jobs & SQLite jobs)
  const [pairOverrides, setPairOverrides] = useState({});
  const [selectedRefIndex, setSelectedRefIndex] = useState({});

  // Optional direct Gmail OAuth / SMTP settings kept strictly in browser memory
  const [gmailToken, setGmailToken] = useState("");
  const [smtpEmail, setSmtpEmail] = useState("");
  const [smtpPassword, setSmtpPassword] = useState("");

  const allJobs = (jobData?.jobs || []).filter((j) => j.status !== "skipped");
  const POST_SEND_STATUSES = new Set(["applied", "referral_sent", "interview", "offer", "rejected", "skipped"]);
  const readyJobs = useMemo(
    () =>
      allJobs.filter((j) => {
        if (POST_SEND_STATUSES.has(j.status)) return false;
        if (freshOnly && !isFreshJob(j)) return false;
        const d = extractJobDetails(j);
        return (
          j.status === "ready_to_send" ||
          j.status === "ready_for_approval" ||
          Boolean(d.application_email?.subject)
        );
      }),
    [allJobs, freshOnly]
  );
  const activeJobs = useMemo(
    () => (freshOnly ? allJobs.filter((j) => isFreshJob(j)) : allJobs),
    [allJobs, freshOnly]
  );
  const trackedJobs = allJobs.filter((j) =>
    ["applied", "referral_sent", "interview", "offer", "rejected", "saved"].includes(j.status)
  );
  const activeResume = documents.find((d) => d.is_resume) || documents[0];

  const handleTopResumeUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !handleFileUpload) return;
    setUploadingResume(true);
    try {
      await handleFileUpload(file, true, "jobs");
    } finally {
      setUploadingResume(false);
    }
  };

  const getPairState = (job) => {
    const base = extractJobDetails(job);
    const over = pairOverrides[job.id] || {};
    const rawEmail = over.application_email || base.application_email;
    const appEmail = rawEmail
      ? {
          ...rawEmail,
          recipient_email: rawEmail.recipient_email || rawEmail.to_email || "",
        }
      : {
          recipient_email: "",
          subject: `Application: ${job.title} at ${job.company}`,
          body: `Hi ${job.company} Hiring Team,\n\nI am applying for ${job.title} (${job.location}). Please find my resume attached.\n\nBest regards,\n${profileForm.candidate_name || user?.name || "Applicant"}`,
          portal_url: job.source_url || "",
        };
    const refDrafts = over.referral_drafts || base.referral_drafts || [];
    const refLeads = over.referral_leads || base.referral_leads || [];
    const refIdx = selectedRefIndex[job.id] || 0;
    const currentRef = refDrafts[refIdx] || {
      referrer_name: refLeads[refIdx]?.name || `${job.company} Team Member`,
      referrer_email: refLeads[refIdx]?.email || "",
      profile_or_post_url: refLeads[refIdx]?.profile_or_post_url || "",
      reason: refLeads[refIdx]?.reason || "Employee referral outreach",
      channel: refLeads[refIdx]?.email ? "email" : "linkedin_note",
      subject: `Referral request: ${job.title} at ${job.company}`,
      body: `Hi,\n\nI noticed ${job.company} is hiring for ${job.title}. Would you be open to referring me if my resume is a fit?\n\nThanks,\n${profileForm.candidate_name || user?.name || "Applicant"}`,
    };
    return { base, appEmail, refDrafts, refLeads, refIdx, currentRef };
  };

  const updateAppField = (job, field, value) => {
    const { appEmail, refDrafts, refLeads } = getPairState(job);
    setPairOverrides((prev) => ({
      ...prev,
      [job.id]: {
        ...(prev[job.id] || {}),
        application_email: { ...appEmail, [field]: value },
        referral_drafts: refDrafts,
        referral_leads: refLeads,
      },
    }));
  };

  const updateRefField = (job, field, value) => {
    const { appEmail, refDrafts, refLeads, refIdx, currentRef } = getPairState(job);
    const nextRefs = [...refDrafts];
    if (nextRefs.length === 0) nextRefs.push({ ...currentRef, [field]: value });
    else nextRefs[refIdx] = { ...nextRefs[refIdx], [field]: value };
    setPairOverrides((prev) => ({
      ...prev,
      [job.id]: {
        ...(prev[job.id] || {}),
        application_email: appEmail,
        referral_drafts: nextRefs,
        referral_leads: refLeads,
      },
    }));
  };

  const handlePreparePair = async (job) => {
    if (!onBuildDraftPair) return;
    setLocalError("");
    setSendingKey(`prep-${job.id}`);
    try {
      const pair = await onBuildDraftPair(job, true);
      if (!pair) return;
      setPairOverrides((prev) => ({
        ...prev,
        [job.id]: {
          application_email: pair.application_email,
          referral_drafts: pair.referral_drafts || [],
          referral_leads: pair.referral_leads || [],
        },
      }));
      setJobSubTab("ready");
    } catch (err) {
      setLocalError(err?.message || "Failed to prepare Apply + Referral pair.");
    } finally {
      setSendingKey("");
    }
  };

  const handleSendOne = async (job, kind) => {
    if (!onReadySendEmail) return;
    setLocalError("");
    const { appEmail, currentRef } = getPairState(job);
    const targetEmail = kind === "application" ? appEmail.recipient_email : currentRef.referrer_email;
    const subject = kind === "application" ? appEmail.subject : currentRef.subject;
    const body = kind === "application" ? appEmail.body : currentRef.body;
    setSendingKey(`${kind}-${job.id}`);
    try {
      const res = await onReadySendEmail({
        to_email: targetEmail || "",
        subject,
        body,
        confirm_level3: confirmL3Send,
        job_id: String(job.id),
        kind,
        referrer_name: currentRef.referrer_name || "",
        gmail_access_token: gmailToken,
        smtp_email: smtpEmail,
        smtp_password: smtpPassword,
      });
      if (!res) return;
      if (!res.sent && res.compose_url && targetEmail) {
        window.open(res.compose_url, "_blank", "noopener,noreferrer");
      } else if (!res.sent && !targetEmail && kind === "referral") {
        navigator.clipboard?.writeText(body);
        const safeUrl = safeExternalUrl(currentRef.profile_or_post_url);
        if (safeUrl) window.open(safeUrl, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      setLocalError(err?.message || "Failed to send email.");
    } finally {
      setSendingKey("");
    }
  };

  const handleRunTailor = async (job) => {
    if (!onTailorJob || tailoringId) return;
    setLocalError("");
    setTailoringId(job.id);
    try {
      const analysis = await onTailorJob(job);
      if (analysis) {
        setTailorByJob((prev) => ({ ...prev, [job.id]: analysis }));
      }
    } catch (err) {
      setLocalError(err?.message || "Could not analyze resume vs job description.");
    } finally {
      setTailoringId("");
    }
  };

  const handleSendBoth = async (job) => {
    await handleSendOne(job, "application");
    await handleSendOne(job, "referral");
  };

  const handleLaunchHunt = async () => {
    if (!onRunGlobalJobHunter || hunting) return;
    setLocalError("");
    setHunting(true);
    try {
      await onRunGlobalJobHunter();
      setJobSubTab("ready");
    } catch (err) {
      setLocalError(err?.message || "Job + Referral hunt failed.");
    } finally {
      setHunting(false);
    }
  };

  const runSteps = activeRunSnapshot?.steps || [];
  const runObj = activeRunSnapshot?.run;

  return (
    <div className="space-y-5 fade-up">
      {localError && (
        <div className="px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-medium flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
            {localError}
          </span>
          <button type="button" onClick={() => setLocalError("")} className="text-rose-700 hover:text-rose-950">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      {/* Hopin-Inspired Top Hunt Bar (India Priority + Worldwide Portals + Employee Posts + Referrals) */}
      <div className="surface-card rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-extrabold tracking-tight">Automated Job &amp; Referral Hunter</h1>
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                {profileForm.india_priority !== false ? "India Priority + Worldwide" : "Global Equal"}
              </span>
              <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700">
                Resume: {activeResume ? activeResume.filename : "Not uploaded yet"}
              </span>
            </div>
            <p className="text-xs text-stone-500">
              Researches official company career portals, followed companies, and employee posts, finds potential referrers, and pre-writes resume-grounded apply + referral emails into Ready to send.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-stone-100 hover:bg-stone-200 text-[#111111] text-xs font-semibold transition">
              {uploadingResume ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              {uploadingResume ? "Parsing Resume..." : activeResume ? "Update Resume" : "Upload Resume"}
              <input
                type="file"
                accept=".pdf,.docx,.txt,.md"
                disabled={uploadingResume}
                onChange={handleTopResumeUpload}
                className="hidden"
              />
            </label>
            {onOpenAutofillVault && (
              <button
                type="button"
                onClick={onOpenAutofillVault}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-stone-100 hover:bg-stone-200 text-[#111111] text-xs font-semibold transition"
              >
                <KeyRound className="h-3.5 w-3.5" /> Auto-Fill Vault
              </button>
            )}
            <button
              type="button"
              disabled={hunting}
              onClick={handleLaunchHunt}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#111111] hover:bg-stone-800 disabled:opacity-50 text-white text-xs font-semibold transition shadow-sm"
            >
              {hunting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              {hunting ? "Hunting Portals & Referrers..." : "Find Jobs + Referrals Now"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
          <input
            type="text"
            value={profileForm.target_role || ""}
            onChange={(e) => setProfileForm({ ...profileForm, target_role: e.target.value })}
            placeholder="Target role (e.g. Product Analyst, SDE)"
            className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
          />
          <input
            type="text"
            value={profileForm.target_location || ""}
            onChange={(e) => setProfileForm({ ...profileForm, target_location: e.target.value })}
            placeholder="Location (e.g. India & Remote)"
            className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
          />
          <input
            type="text"
            value={profileForm.followed_companies || ""}
            onChange={(e) => setProfileForm({ ...profileForm, followed_companies: e.target.value })}
            placeholder="Followed companies (Swiggy, Razorpay...)"
            className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
          />
          <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 cursor-pointer">
            <input
              type="checkbox"
              checked={profileForm.india_priority !== false}
              onChange={(e) => setProfileForm({ ...profileForm, india_priority: e.target.checked })}
            />
            <span className="font-semibold text-stone-700">Prioritize India + Global</span>
          </label>
        </div>

        {/* Live Durable Run Timeline */}
        {runObj && (
          <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-bold">
                <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                <span>Run {runObj.id?.slice(0, 8)}</span>
                <span className="px-2 py-0.5 rounded-full bg-white border border-stone-200 text-[10px] uppercase">
                  {runObj.status}
                </span>
                {typeof activeRunSnapshot.progress_percent === "number" && (
                  <span className="text-stone-500">{activeRunSnapshot.progress_percent}%</span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {user?.authProvider === "supabase" && ["waiting_approval", "completed", "partial"].includes(runObj.status) && (
                  <button
                    type="button"
                    onClick={() => onImportRun?.(runObj.id)}
                    className="px-2.5 py-1 rounded-full bg-[#111111] text-white text-[11px] font-semibold"
                  >
                    Import to Ready to Send
                  </button>
                )}
                {["queued", "running"].includes(runObj.status) && onCancelRun && (
                  <button
                    type="button"
                    onClick={() => onCancelRun(runObj.id)}
                    className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold"
                  >
                    Cancel
                  </button>
                )}
                {["failed", "cancelled", "partial"].includes(runObj.status) && onRecoverRun && (
                  <button
                    type="button"
                    onClick={() => onRecoverRun(runObj.id)}
                    className="px-2.5 py-1 rounded-full bg-white border border-stone-200 text-stone-700 text-[11px] font-semibold"
                  >
                    Resume Checkpoint
                  </button>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {runSteps.map((s) => (
                <span
                  key={s.id || s.step_key}
                  className={`text-[10px] font-semibold px-2.5 py-1 rounded-full border ${
                    s.status === "succeeded" || s.status === "completed"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : s.status === "running"
                      ? "bg-amber-50 border-amber-200 text-amber-800"
                      : s.status === "waiting_approval"
                      ? "bg-stone-900 border-stone-900 text-white"
                      : "bg-white border-stone-200 text-stone-500"
                  }`}
                >
                  {s.step_key}: {s.status}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 bg-stone-100 p-1 rounded-full text-xs font-semibold">
          {[
            { id: "ready", label: `Ready to send (${readyJobs.length})` },
            { id: "drop", label: `Today's Drop (${activeJobs.length})` },
            { id: "radar", label: "Portal & Employee Radar" },
            { id: "tracker", label: `History (${trackedJobs.length})` },
            { id: "profile", label: "Profile, Resume & Email" },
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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFreshOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border transition ${
              freshOnly
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
            }`}
          >
            <Clock className="h-3.5 w-3.5" /> {freshOnly ? "Fresh Only (<=7d): On" : "Fresh Only (<=7d)"}
          </button>
          <button
            onClick={() => setShowAddJob(!showAddJob)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111111] text-white text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" /> Add role manually
          </button>
        </div>
      </div>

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
              placeholder="Location (e.g. Bengaluru / Remote)"
              className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
            />
            <select
              value={jobForm.source}
              onChange={(e) => setJobForm({ ...jobForm, source: e.target.value })}
              className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
            >
              <option>Official Company Portal</option>
              <option>Employee Post</option>
              <option>Listed India Board</option>
              <option>Global Career Portal</option>
            </select>
          </div>
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#111111] text-white text-xs font-semibold">
            Score &amp; add
          </button>
        </form>
      )}

      {/* TAB A: READY TO SEND (SIMULTANEOUS PRE-WRITTEN APPLY + REFERRAL EMAILS) */}
      {jobSubTab === "ready" && (
        <div className="space-y-4">
          <div className="surface-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <label className="flex items-center gap-2 font-semibold text-stone-700 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmL3Send}
                onChange={(e) => setConfirmL3Send(e.target.checked)}
              />
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Level 3 approval: allow sending reviewed application &amp; referral emails
            </label>
            <span className="text-[11px] text-stone-500">
              {gmailToken || (smtpEmail && smtpPassword)
                ? "Direct Gmail send enabled"
                : "Zero-setup mode: opens pre-filled Gmail compose / copies LinkedIn referral note"}
            </span>
          </div>

          {readyJobs.length === 0 ? (
            <div className="surface-card rounded-3xl p-8 text-center space-y-3">
              <Mail className="h-8 w-8 mx-auto text-stone-400" />
              <h2 className="text-sm font-extrabold">No pre-written drafts queued yet</h2>
              <p className="text-xs text-stone-500 max-w-md mx-auto">
                Click &ldquo;Find Jobs + Referrals Now&rdquo; above to search official company portals &amp; employee posts, match your uploaded resume, find referrers, and pre-write both emails here.
              </p>
            </div>
          ) : (
            readyJobs.map((job) => {
              const { base, appEmail, refLeads, refDrafts, refIdx, currentRef } = getPairState(job);
              return (
                <article key={job.id} className="surface-card rounded-3xl p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-stone-500">{job.company}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-700">
                          {base.source}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {job.match_score || 85}% match
                        </span>
                        {base.freshness_label && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                            <Clock className="h-2.5 w-2.5" /> {base.freshness_label}
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-extrabold">{job.title}</h3>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" /> {job.location}
                        </span>
                        {base.matched_skills.length > 0 && (
                          <span>Resume fit: {base.matched_skills.join(", ")}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {safeExternalUrl(job.source_url || appEmail.portal_url) && (
                        <a
                          href={safeExternalUrl(job.source_url || appEmail.portal_url)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-stone-200 hover:bg-stone-100 text-xs font-semibold"
                        >
                          Show link <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {onStartJobInterview && (
                        <button
                          type="button"
                          onClick={() => onStartJobInterview(job)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-stone-200 hover:bg-stone-100 text-xs font-semibold"
                        >
                          <Mic className="h-3 w-3" /> Prep Interview
                        </button>
                      )}
                      {onStartJobDeck && (
                        <button
                          type="button"
                          onClick={() => onStartJobDeck(job)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-stone-200 hover:bg-stone-100 text-xs font-semibold"
                        >
                          <Presentation className="h-3 w-3" /> Pitch Deck
                        </button>
                      )}
                      {onTailorJob && (
                        <button
                          type="button"
                          disabled={tailoringId === job.id}
                          onClick={() => handleRunTailor(job)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-semibold"
                        >
                          <Sparkles className="h-3 w-3" />
                          {tailoringId === job.id ? "Analyzing JD..." : "AI Tailor & Gaps"}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={!confirmL3Send || sendingKey !== ""}
                        onClick={() => handleSendBoth(job)}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#111111] disabled:opacity-40 text-white text-xs font-semibold"
                      >
                        <Send className="h-3 w-3" /> Send Apply + Referral
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Pre-written Application Email */}
                    <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold">1. Pre-Written Application Email</span>
                        <button
                          type="button"
                          onClick={() => handleJobStatus(job.id, "applied")}
                          className="text-[11px] font-semibold text-emerald-700 hover:underline"
                        >
                          Mark Applied
                        </button>
                      </div>
                      <input
                        type="email"
                        value={appEmail.recipient_email || ""}
                        onChange={(e) => updateAppField(job, "recipient_email", e.target.value)}
                        placeholder="Recruiter email (auto-filled if public, or paste)"
                        className="w-full px-3 py-1.5 rounded-xl bg-white border border-stone-200"
                      />
                      <input
                        type="text"
                        value={appEmail.subject || ""}
                        onChange={(e) => updateAppField(job, "subject", e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl bg-white border border-stone-200 font-semibold"
                      />
                      <textarea
                        rows={5}
                        value={appEmail.body || ""}
                        onChange={(e) => updateAppField(job, "body", e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-white border border-stone-200 font-mono text-[11px]"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={!confirmL3Send || sendingKey === `application-${job.id}`}
                          onClick={() => handleSendOne(job, "application")}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#111111] disabled:opacity-40 text-white font-semibold"
                        >
                          <Mail className="h-3.5 w-3.5" /> Send Application
                        </button>
                        <button
                          type="button"
                          onClick={() => openMailtoDraft(appEmail.recipient_email, appEmail.subject, appEmail.body)}
                          className="px-3 py-1.5 rounded-xl bg-white border border-stone-200 font-semibold"
                        >
                          Mail Client
                        </button>
                      </div>
                    </div>

                    {/* Matched Employee Referral & Pre-written Note */}
                    <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold">2. Company Referral Finder ({refLeads.length})</span>
                        <button
                          type="button"
                          onClick={() => handlePreparePair(job)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-700 hover:underline"
                        >
                          <RefreshCw className="h-3 w-3" /> Refresh Referrers
                        </button>
                      </div>

                      {refDrafts.length > 1 && (
                        <div className="flex flex-wrap gap-1.5">
                          {refDrafts.map((rd, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setSelectedRefIndex((p) => ({ ...p, [job.id]: idx }))}
                              className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border ${
                                refIdx === idx
                                  ? "bg-[#111111] text-white border-[#111111]"
                                  : "bg-white text-stone-700 border-stone-200"
                              }`}
                            >
                              {rd.referrer_name} {rd.referrer_email ? "✉" : "(LinkedIn)"}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-600">
                        <span>
                          <strong>{currentRef.referrer_name}</strong> · {currentRef.reason}
                        </span>
                        {safeExternalUrl(currentRef.profile_or_post_url) && (
                          <a
                            href={safeExternalUrl(currentRef.profile_or_post_url)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline"
                          >
                            View Post/Profile <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>

                      <input
                        type="email"
                        value={currentRef.referrer_email || ""}
                        onChange={(e) => updateRefField(job, "referrer_email", e.target.value)}
                        placeholder="Referrer email (auto-filled if public, else LinkedIn note)"
                        className="w-full px-3 py-1.5 rounded-xl bg-white border border-stone-200"
                      />
                      <textarea
                        rows={5}
                        value={currentRef.body || ""}
                        onChange={(e) => updateRefField(job, "body", e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-white border border-stone-200 font-mono text-[11px]"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={!confirmL3Send || sendingKey === `referral-${job.id}`}
                          onClick={() => handleSendOne(job, "referral")}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#111111] disabled:opacity-40 text-white font-semibold"
                        >
                          <UserPlus className="h-3.5 w-3.5" />{" "}
                          {currentRef.referrer_email ? "Send Referral Email" : "Copy & Open LinkedIn"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleJobStatus(job.id, "referral_sent")}
                          className="px-3 py-1.5 rounded-xl bg-white border border-stone-200 font-semibold"
                        >
                          Mark Referral Sent
                        </button>
                      </div>
                    </div>
                  </div>

                  {tailorByJob[job.id] && (
                    <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200 space-y-3 text-xs fade-up">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-extrabold text-indigo-950">
                          <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                          <span>AI Resume Tailor &amp; JD Gap Analysis ({tailorByJob[job.id].match_score}% Match)</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setTailorByJob((prev) => {
                              const cp = { ...prev };
                              delete cp[job.id];
                              return cp;
                            })
                          }
                          className="text-indigo-700 hover:text-indigo-950"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {(tailorByJob[job.id].matched_skills || []).map((s) => (
                          <span key={s} className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            Matched: {s}
                          </span>
                        ))}
                        {(tailorByJob[job.id].missing_skills || []).map((s) => (
                          <span key={s} className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                            Gap / Prep: {s}
                          </span>
                        ))}
                      </div>

                      <div className="space-y-1">
                        <div className="font-bold text-indigo-900">Tailored Resume Bullets</div>
                        <ul className="list-disc pl-4 space-y-1 text-slate-700">
                          {(tailorByJob[job.id].tailored_bullets || []).map((b, i) => (
                            <li key={i}>{b}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateAppField(job, "body", tailorByJob[job.id].cover_letter || appEmail.body)
                          }
                          className="px-3 py-1.5 rounded-xl bg-[#0F172A] text-white text-[11px] font-semibold"
                        >
                          Use Tailored Cover Letter Above
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            navigator.clipboard?.writeText(
                              (tailorByJob[job.id].tailored_bullets || []).map((b) => `- ${b}`).join("\n")
                            )
                          }
                          className="px-3 py-1.5 rounded-xl bg-white border border-indigo-200 text-indigo-900 text-[11px] font-semibold"
                        >
                          Copy Resume Bullets
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* TAB B: TODAY'S DROP */}
      {jobSubTab === "drop" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeJobs.length === 0 ? (
            <div className="md:col-span-2 surface-card rounded-3xl p-8 text-center text-xs text-stone-500">
              No roles discovered yet. Click &ldquo;Find Jobs + Referrals Now&rdquo; above or add a role manually.
            </div>
          ) : (
            activeJobs.map((job) => {
              const dropMeta = extractJobDetails(job);
              return (
              <article key={job.id} className="surface-card rounded-2xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-stone-500 flex flex-wrap items-center gap-1.5">
                      <span>{job.company} · {dropMeta.source}</span>
                      {dropMeta.freshness_label && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                          <Clock className="h-2.5 w-2.5" /> {dropMeta.freshness_label}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold">{job.title}</h3>
                    <div className="text-xs text-stone-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="h-3.5 w-3.5" /> {job.location}
                    </div>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {job.match_score || 85}%
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={sendingKey === `prep-${job.id}`}
                      onClick={() => handlePreparePair(job)}
                      className="px-3.5 py-1.5 rounded-xl bg-[#111111] text-white text-xs font-semibold"
                    >
                      {sendingKey === `prep-${job.id}` ? "Preparing..." : "Prepare Apply + Referral"}
                    </button>
                    {safeExternalUrl(job.source_url) && (
                      <a
                        href={safeExternalUrl(job.source_url)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-stone-100 text-xs font-semibold"
                      >
                        Show link <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    {onStartJobInterview && (
                      <button
                        type="button"
                        onClick={() => onStartJobInterview(job)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-semibold"
                      >
                        <Mic className="h-3 w-3" /> Prep Interview
                      </button>
                    )}
                    {onStartJobDeck && (
                      <button
                        type="button"
                        onClick={() => onStartJobDeck(job)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-semibold"
                      >
                        <Presentation className="h-3 w-3" /> Pitch Deck
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleJobStatus(job.id, job.status === "saved" ? "discovered" : "saved")}
                      className={`p-2 rounded-xl border text-xs ${
                        job.status === "saved" ? "bg-stone-900 text-white" : "border-stone-200 text-stone-500"
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleJobStatus(job.id, "skipped")}
                      title="Skip"
                      className="p-2 rounded-xl border border-stone-200 text-stone-400 hover:text-rose-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
              );
            })
          )}
        </div>
      )}

      {/* TAB C: PORTAL & EMPLOYEE RADAR */}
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
                <Radar className="h-3.5 w-3.5" /> Search Past 7 Days <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* TAB D: HISTORY & REFERRAL PIPELINE */}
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
                  <option value="ready_to_send">Ready to send</option>
                  <option value="saved">Saved</option>
                  <option value="applied">Applied</option>
                  <option value="referral_sent">Referral sent</option>
                  <option value="interview">Interview</option>
                  <option value="offer">Offer</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
            ))}
          </div>

          <div className="surface-card rounded-3xl p-5 space-y-3">
            <h2 className="text-base font-extrabold">Referral &amp; Run History ({referrals.length + agentRuns.length})</h2>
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
            {agentRuns.slice(0, 6).map((run) => (
              <div key={run.id} className="p-3 rounded-2xl bg-stone-50 border border-stone-200 flex items-center justify-between text-xs">
                <div className="min-w-0">
                  <div className="font-bold truncate">{run.objective}</div>
                  <div className="text-[11px] text-stone-500">{run.status}</div>
                </div>
                {user?.authProvider === "supabase" && onImportRun && (
                  <button
                    type="button"
                    onClick={() => onImportRun(run.id)}
                    className="shrink-0 px-2.5 py-1 rounded-full bg-white border border-stone-200 font-semibold"
                  >
                    Import
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB E: PROFILE, RESUME & EMAIL SENDER SETUP */}
      {jobSubTab === "profile" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleSaveProfile} className="lg:col-span-7 surface-card rounded-3xl p-6 space-y-4">
            <h2 className="text-base font-extrabold">Candidate Profile (India Priority + Worldwide)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                type="text"
                value={profileForm.candidate_name || ""}
                onChange={(e) => setProfileForm({ ...profileForm, candidate_name: e.target.value })}
                placeholder="Full name"
                className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
              />
              <input
                type="email"
                value={profileForm.candidate_email || ""}
                onChange={(e) => setProfileForm({ ...profileForm, candidate_email: e.target.value })}
                placeholder="Email"
                className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
              />
              <input
                type="text"
                value={profileForm.target_role || ""}
                onChange={(e) => setProfileForm({ ...profileForm, target_role: e.target.value })}
                placeholder="Target role"
                className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
              />
              <input
                type="text"
                value={profileForm.target_location || ""}
                onChange={(e) => setProfileForm({ ...profileForm, target_location: e.target.value })}
                placeholder="Target location"
                className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
              />
              <input
                type="text"
                value={profileForm.followed_companies || ""}
                onChange={(e) => setProfileForm({ ...profileForm, followed_companies: e.target.value })}
                placeholder="Followed companies (comma-separated)"
                className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
              />
              <input
                type="text"
                value={profileForm.college || ""}
                onChange={(e) => setProfileForm({ ...profileForm, college: e.target.value })}
                placeholder="College / University (for alumni referrals)"
                className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
              />
            </div>
            <input
              type="text"
              value={profileForm.skills_summary || ""}
              onChange={(e) => setProfileForm({ ...profileForm, skills_summary: e.target.value })}
              placeholder="Core skills (Python, React, SQL, FastAPI...)"
              className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
            />
            <button type="submit" className="px-5 py-2 rounded-full bg-[#111111] text-white text-xs font-semibold">
              Save profile
            </button>
          </form>

          <div className="lg:col-span-5 space-y-4">
            <div className="surface-card rounded-3xl p-6 space-y-3">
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
                    {d.is_resume ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" /> : null}
                  </span>
                  <button onClick={() => handleDeleteDoc(d.id)} className="text-stone-400 hover:text-rose-600">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="surface-card rounded-3xl p-6 space-y-3 text-xs">
              <h3 className="text-sm font-extrabold">Direct Gmail Send (Optional, Session Only)</h3>
              <p className="text-stone-500">
                Leave blank to open pre-filled Gmail compose links free. To send directly from Ready to send, supply a Gmail OAuth token or Gmail App Password (kept in memory only).
              </p>
              <input
                type="password"
                value={gmailToken}
                onChange={(e) => setGmailToken(e.target.value)}
                placeholder="Optional Gmail OAuth Bearer Token"
                className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="email"
                  value={smtpEmail}
                  onChange={(e) => setSmtpEmail(e.target.value)}
                  placeholder="Gmail address (SMTP)"
                  className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                />
                <input
                  type="password"
                  value={smtpPassword}
                  onChange={(e) => setSmtpPassword(e.target.value)}
                  placeholder="Gmail App Password"
                  className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
