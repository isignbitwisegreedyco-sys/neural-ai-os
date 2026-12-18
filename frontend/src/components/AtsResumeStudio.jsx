import React, { useEffect, useMemo, useState } from "react";
import {
  Award,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCheck2,
  FileText,
  Gauge,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildInitialDraft(profile = {}, vault = {}, savedDraft = null) {
  if (savedDraft && typeof savedDraft === "object") return savedDraft;
  const rawSkills = (profile.skills_summary || "").trim();
  const rawText = (profile.resume_text || "").trim();
  return {
    name: profile.candidate_name && profile.candidate_name !== "Guest Builder" ? profile.candidate_name : "",
    email: profile.candidate_email || "",
    phone: vault.phone || "",
    location: vault.city || profile.target_location || "India / Remote",
    linkedin: vault.linkedin_url || "",
    github: vault.github_url || "",
    portfolio: vault.portfolio_url || "",
    targetRole: profile.target_role || vault.current_title || "Software Engineer",
    summary:
      vault.cover_pitch ||
      (rawSkills ? `Results-driven ${profile.target_role || "Software Engineer"} experienced in ${rawSkills}.` : ""),
    skills: rawSkills || "Python, FastAPI, React, PostgreSQL, Docker",
    experience: [
      {
        id: "exp-1",
        role: vault.current_title || profile.target_role || "Software Engineer",
        company: vault.current_company || "Tech Team",
        period: vault.years_experience ? `${vault.years_experience} yrs` : "2024 – Present",
        bullets: rawText
          ? rawText
              .split(/\r?\n/)
              .map((l) => l.trim().replace(/^[-•*]\s*/, ""))
              .filter((l) => l.length > 22 && !/@|linkedin\.com|github\.com/i.test(l))
              .slice(0, 3)
              .join("\n")
          : "Built and shipped scalable APIs reducing response latency by 35% across production workloads.\nAutomated end-to-end tests and CI checks improving release reliability.",
      },
    ],
    projects: [
      {
        id: "proj-1",
        name: "Production Web Platform / AI Tooling",
        tech: rawSkills.split(",").slice(0, 4).join(", ") || "Python, React, SQL",
        bullets: "Architected modular backend APIs and clean React workflows serving active users.",
      },
    ],
    education: `${vault.degree || "B.Tech"} · ${profile.college || "University"}${vault.graduation_year ? ` (${vault.graduation_year})` : ""}`,
    certifications: "",
  };
}

export function compileAtsResumeText(draft) {
  const contacts = [draft.email, draft.phone, draft.location, draft.linkedin, draft.github, draft.portfolio]
    .map((x) => (x || "").trim())
    .filter(Boolean)
    .join(" | ");

  const expBlock = (draft.experience || [])
    .filter((e) => (e.role || e.company || e.bullets || "").trim())
    .map((e) => {
      const bullets = (e.bullets || "")
        .split(/\r?\n/)
        .map((l) => l.trim().replace(/^[-•*]\s*/, ""))
        .filter(Boolean)
        .map((l) => `- ${l}`)
        .join("\n");
      return `${e.role || "Role"} — ${e.company || "Company"} (${e.period || ""})\n${bullets}`;
    })
    .join("\n\n");

  const projBlock = (draft.projects || [])
    .filter((p) => (p.name || p.bullets || "").trim())
    .map((p) => {
      const bullets = (p.bullets || "")
        .split(/\r?\n/)
        .map((l) => l.trim().replace(/^[-•*]\s*/, ""))
        .filter(Boolean)
        .map((l) => `- ${l}`)
        .join("\n");
      return `${p.name || "Project"}${p.tech ? ` (${p.tech})` : ""}\n${bullets}`;
    })
    .join("\n\n");

  return [
    (draft.name || "Candidate Name").trim(),
    contacts,
    "",
    "SUMMARY",
    (draft.summary || "").trim(),
    "",
    "SKILLS",
    (draft.skills || "").trim(),
    "",
    "EXPERIENCE",
    expBlock,
    "",
    "PROJECTS",
    projBlock,
    "",
    "EDUCATION",
    (draft.education || "").trim(),
    draft.certifications?.trim() ? `\nCERTIFICATIONS\n${draft.certifications.trim()}` : "",
  ]
    .filter((x) => x !== undefined)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export default function AtsResumeStudio({
  profile = {},
  applicationVault = {},
  jobs = [],
  savedDraft = null,
  preselectedJob = null,
  onSaveDraft,
  onScoreResume,
  onApplyBuiltResume,
  onUploadResume,
}) {
  const [draft, setDraft] = useState(() => buildInitialDraft(profile, applicationVault, savedDraft));
  const [jobDesc, setJobDesc] = useState(
    () => preselectedJob?.details?.jd_snippet || preselectedJob?.notes || ""
  );
  const [selectedJobId, setSelectedJobId] = useState(() => preselectedJob?.id || "");
  const [sourceMode, setSourceMode] = useState("builder"); // "builder" | "uploaded"
  const [audit, setAudit] = useState(null);
  const [scoring, setScoring] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [copiedId, setCopiedId] = useState("");
  const [savedNotice, setSavedNotice] = useState("");

  useEffect(() => {
    if (savedDraft && typeof savedDraft === "object") {
      setDraft(savedDraft);
    }
  }, [savedDraft]);

  useEffect(() => {
    if (preselectedJob) {
      setSelectedJobId(preselectedJob.id || "");
      setJobDesc(
        preselectedJob.details?.jd_snippet ||
          preselectedJob.notes ||
          `${preselectedJob.title || ""} at ${preselectedJob.company || ""}`
      );
      if (preselectedJob.title) {
        setDraft((prev) => ({ ...prev, targetRole: preselectedJob.title }));
      }
    }
  }, [preselectedJob]);

  const compiledText = useMemo(() => compileAtsResumeText(draft), [draft]);
  const textToScore =
    sourceMode === "uploaded" && (profile.resume_text || "").trim() ? profile.resume_text : compiledText;

  const updateDraft = (patch) => {
    setDraft((prev) => {
      const next = typeof patch === "function" ? patch(prev) : { ...prev, ...patch };
      onSaveDraft?.(next);
      return next;
    });
  };

  const handleImportFromProfile = () => {
    const fresh = buildInitialDraft(profile, applicationVault, null);
    setDraft(fresh);
    onSaveDraft?.(fresh);
    setSavedNotice("Synced Contact, Vault links, Skills & Uploaded Resume lines into Builder.");
    setTimeout(() => setSavedNotice(""), 2500);
  };

  const runAudit = async (overrideText) => {
    setErrorMsg("");
    setScoring(true);
    try {
      const selectedJob = jobs.find((j) => j.id === selectedJobId);
      const res = await onScoreResume?.({
        resume_text: overrideText ?? textToScore,
        target_role: draft.targetRole || profile.target_role || "Software Engineer",
        job_description: jobDesc,
        job_url: selectedJob?.source_url || "",
        profile: {
          ...profile,
          ...applicationVault,
          candidate_name: draft.name || profile.candidate_name,
          candidate_email: draft.email || profile.candidate_email,
          skills_summary: draft.skills || profile.skills_summary,
        },
      });
      if (res) setAudit(res);
    } catch (err) {
      setErrorMsg(err?.message || "Could not compute ATS score.");
    } finally {
      setScoring(false);
    }
  };

  const handleSaveAndRescore = async () => {
    const text = compileAtsResumeText(draft);
    onApplyBuiltResume?.({
      resume_text: text,
      skills_summary: draft.skills,
      candidate_name: draft.name || profile.candidate_name,
      candidate_email: draft.email || profile.candidate_email,
      target_role: draft.targetRole || profile.target_role,
      phone: draft.phone,
      city: draft.location,
      linkedin_url: draft.linkedin,
      github_url: draft.github,
      portfolio_url: draft.portfolio,
      cover_pitch: draft.summary,
    });
    setSourceMode("builder");
    setSavedNotice("Saved upgraded ATS Resume into Workspace Profile & Vault!");
    await runAudit(text);
  };

  const handleAddKeyword = (kw) => {
    const current = (draft.skills || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!current.some((s) => s.toLowerCase() === kw.toLowerCase())) {
      updateDraft({ skills: [...current, kw].join(", ") });
    }
  };

  const copyText = (id, text) => {
    navigator.clipboard?.writeText(text || "");
    setCopiedId(id);
    setTimeout(() => setCopiedId(""), 1500);
  };

  const downloadTxt = () => {
    const blob = new Blob([compiledText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(draft.name || "ats-resume").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    const win = window.open("", "_blank", "width=860,height=920");
    if (!win) return;
    const contactsHtml = [draft.email, draft.phone, draft.location, draft.linkedin, draft.github, draft.portfolio]
      .filter(Boolean)
      .map((x) => escapeHtml(x))
      .join(" &nbsp;|&nbsp; ");
    const expHtml = (draft.experience || [])
      .filter((e) => (e.role || e.company || e.bullets || "").trim())
      .map((e) => {
        const lis = (e.bullets || "")
          .split(/\r?\n/)
          .map((l) => l.trim().replace(/^[-•*]\s*/, ""))
          .filter(Boolean)
          .map((l) => `<li>${escapeHtml(l)}</li>`)
          .join("");
        return `<div class="entry"><div class="row"><strong>${escapeHtml(e.role)} — ${escapeHtml(e.company)}</strong><span>${escapeHtml(e.period)}</span></div><ul>${lis}</ul></div>`;
      })
      .join("");
    const projHtml = (draft.projects || [])
      .filter((p) => (p.name || p.bullets || "").trim())
      .map((p) => {
        const lis = (p.bullets || "")
          .split(/\r?\n/)
          .map((l) => l.trim().replace(/^[-•*]\s*/, ""))
          .filter(Boolean)
          .map((l) => `<li>${escapeHtml(l)}</li>`)
          .join("");
        return `<div class="entry"><div class="row"><strong>${escapeHtml(p.name)}</strong><span>${escapeHtml(p.tech)}</span></div><ul>${lis}</ul></div>`;
      })
      .join("");
    win.document.write(
      `<!doctype html><html><head><title>${escapeHtml(draft.name || "Resume")} - ATS Resume</title>` +
        `<style>body{font-family:Arial,Helvetica,sans-serif;color:#111;max-width:780px;margin:28px auto;padding:0 24px;line-height:1.45;font-size:13px}` +
        `h1{margin:0 0 4px;font-size:22px} .meta{color:#444;font-size:12px;margin-bottom:14px;border-bottom:1px solid #ccc;padding-bottom:8px}` +
        `h2{font-size:12px;letter-spacing:1px;text-transform:uppercase;border-bottom:1px solid #ddd;padding-bottom:3px;margin:14px 0 6px}` +
        `.row{display:flex;justify-content:space-between;gap:12px} ul{margin:4px 0 8px 18px;padding:0} li{margin-bottom:3px}</style></head><body>` +
        `<h1>${escapeHtml(draft.name || "Candidate Name")}</h1><div class="meta">${contactsHtml}</div>` +
        (draft.summary ? `<h2>Summary</h2><p>${escapeHtml(draft.summary)}</p>` : "") +
        `<h2>Skills</h2><p>${escapeHtml(draft.skills)}</p>` +
        (expHtml ? `<h2>Experience</h2>${expHtml}` : "") +
        (projHtml ? `<h2>Projects</h2>${projHtml}` : "") +
        (draft.education ? `<h2>Education</h2><p>${escapeHtml(draft.education)}</p>` : "") +
        (draft.certifications ? `<h2>Certifications</h2><p>${escapeHtml(draft.certifications)}</p>` : "") +
        `<script>window.onload=function(){setTimeout(function(){window.print();},200);};</script></body></html>`
    );
    win.document.close();
  };

  const scoreColor =
    (audit?.overall_score || 0) >= 80
      ? "text-emerald-700 bg-emerald-50 border-emerald-200"
      : (audit?.overall_score || 0) >= 65
      ? "text-indigo-700 bg-indigo-50 border-indigo-200"
      : "text-amber-700 bg-amber-50 border-amber-200";

  return (
    <div className="space-y-6">
      {/* Top ATS Score Audit Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Target JD Input + Audit Trigger */}
        <div className="lg:col-span-5 surface-card rounded-3xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-widest text-indigo-700 flex items-center gap-1.5">
                <Gauge className="h-3.5 w-3.5" /> ATS Resume Scorer (0–100)
              </div>
              <h3 className="text-lg font-extrabold tracking-tight text-[#0F172A]">
                Audit &amp; score your resume against any role or JD
              </h3>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-slate-600">Source:</span>
            <button
              type="button"
              onClick={() => setSourceMode("builder")}
              className={`px-3 py-1 rounded-full font-semibold transition ${
                sourceMode === "builder" ? "bg-[#0F172A] text-white" : "bg-slate-100 text-slate-600"
              }`}
            >
              ATS Builder Draft
            </button>
            <button
              type="button"
              onClick={() => setSourceMode("uploaded")}
              className={`px-3 py-1 rounded-full font-semibold transition ${
                sourceMode === "uploaded" ? "bg-[#0F172A] text-white" : "bg-slate-100 text-slate-600"
              }`}
            >
              Uploaded Resume ({profile.resume_text ? "Loaded" : "None"})
            </button>
          </div>

          {jobs.length > 0 && (
            <div className="space-y-1 text-xs">
              <label className="font-semibold text-slate-600">Compare against a tracked job (optional)</label>
              <select
                value={selectedJobId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedJobId(id);
                  const found = jobs.find((j) => j.id === id);
                  if (found) {
                    setJobDesc(found.details?.jd_snippet || found.notes || `${found.title} at ${found.company}`);
                    updateDraft({ targetRole: found.title || draft.targetRole });
                  }
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
              >
                <option value="">General Role Audit ({draft.targetRole})</option>
                {jobs.slice(0, 15).map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title} @ {j.company}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1 text-xs">
            <label className="font-semibold text-slate-600">Target Job Description (optional for keyword gap match)</label>
            <textarea
              rows={4}
              value={jobDesc}
              onChange={(e) => setJobDesc(e.target.value)}
              placeholder="Paste any Job Description here (e.g. 'Requirements: Python, FastAPI, PostgreSQL, Kubernetes, AWS...') to get exact JD keyword coverage..."
              className="w-full p-3 rounded-2xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0F172A] focus:outline-none text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={scoring}
              onClick={() => runAudit()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#0F172A] to-[#1E1B4B] hover:opacity-95 disabled:opacity-50 text-white text-xs font-extrabold transition cursor-pointer"
            >
              {scoring ? <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-300" /> : <Sparkles className="h-3.5 w-3.5 text-emerald-300" />}
              {scoring ? "Auditing Resume..." : "Score My Resume (ATS Audit)"}
            </button>
            {onUploadResume && (
              <label className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs font-semibold">
                <Upload className="h-3.5 w-3.5" /> Upload PDF/DOCX
                <input
                  type="file"
                  accept=".pdf,.docx,.txt,.md"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) {
                      await onUploadResume(f);
                      setSourceMode("uploaded");
                    }
                  }}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {errorMsg && <p className="text-xs text-rose-700 font-medium">{errorMsg}</p>}
        </div>

        {/* Right: Live 100-Point ATS Breakdown Card */}
        <div className="lg:col-span-7 surface-card rounded-3xl p-6 space-y-4">
          {!audit ? (
            <div className="py-10 text-center space-y-3">
              <Award className="h-9 w-9 mx-auto text-indigo-600" />
              <div className="space-y-1">
                <h4 className="text-base font-extrabold text-[#0F172A]">Instant ATS Score &amp; Section Diagnostics</h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Click <strong>Score My Resume (ATS Audit)</strong> to evaluate Contact completeness, Standard Headings, Quantified Impact Metrics, JD Keyword Alignment, and Formatting Cleanliness.
                </p>
              </div>
              <button
                type="button"
                onClick={() => runAudit()}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              >
                <Gauge className="h-3.5 w-3.5" /> Run 1-Click ATS Score Now
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={`px-4 py-2.5 rounded-2xl border text-center ${scoreColor}`}>
                    <div className="text-2xl font-extrabold font-mono leading-none">{audit.overall_score}</div>
                    <div className="text-[10px] font-bold uppercase mt-1">/ 100 · Grade {audit.grade}</div>
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-[#0F172A]">{audit.ats_verdict}</div>
                    <div className="text-[11px] text-slate-500">
                      {audit.word_count} words · JD Match: {audit.jd_match_pct}% · {audit.provider}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => runAudit()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#0F172A]"
                >
                  <RefreshCw className="h-3 w-3" /> Re-Score
                </button>
              </div>

              {/* 5 Subscore Bars */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                {Object.entries(audit.subscores || {}).map(([key, item]) => {
                  const pct = Math.round((100 * item.score) / Math.max(1, item.max));
                  return (
                    <div key={key} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                      <div className="flex items-center justify-between font-bold text-[#0F172A]">
                        <span>{item.label}</span>
                        <span className="font-mono text-indigo-700">{item.score}/{item.max}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${pct >= 75 ? "bg-emerald-500" : pct >= 50 ? "bg-indigo-500" : "bg-amber-500"}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-slate-500">{item.tip}</div>
                    </div>
                  );
                })}
              </div>

              {/* Matched vs Missing Keywords */}
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {(audit.matched_keywords || []).map((k) => (
                  <span key={k} className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                    ✓ {k}
                  </span>
                ))}
                {(audit.missing_keywords || []).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => handleAddKeyword(k)}
                    title="Click to add to Builder Skills (only if you genuinely use this skill)"
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 font-semibold cursor-pointer"
                  >
                    <Plus className="h-2.5 w-2.5" /> Add {k}
                  </button>
                ))}
              </div>

              {/* Fixes & Summary Suggestion */}
              <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2 text-xs">
                <div className="font-extrabold text-indigo-950">Actionable Improvements &amp; Suggested Summary</div>
                <ul className="list-disc pl-4 space-y-1 text-[11px] text-indigo-900">
                  {(audit.improvements || []).map((imp, idx) => (
                    <li key={idx}>{imp}</li>
                  ))}
                  {(!audit.improvements || audit.improvements.length === 0) && (
                    <li>All ATS structure, contact, metrics, and keyword checks look strong!</li>
                  )}
                </ul>
                {audit.summary_suggestion && (
                  <div className="pt-2 border-t border-indigo-200/70 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-indigo-950 italic flex-1">{audit.summary_suggestion}</span>
                    <button
                      type="button"
                      onClick={() => updateDraft({ summary: audit.summary_suggestion })}
                      className="shrink-0 px-3 py-1 rounded-full bg-[#0F172A] text-white text-[10px] font-bold"
                    >
                      Use in Builder
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom: Interactive Single-Column ATS Resume Builder + Clean Export */}
      <div className="surface-card rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-700 flex items-center gap-1.5">
              <FileCheck2 className="h-3.5 w-3.5" /> ATS Resume Builder &amp; Live Exporter
            </div>
            <h3 className="text-lg font-extrabold tracking-tight text-[#0F172A]">
              Build or upgrade a single-column ATS-safe resume in real time
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleImportFromProfile}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs font-semibold"
            >
              <FileText className="h-3.5 w-3.5" /> Sync From Profile
            </button>
            <button
              type="button"
              onClick={handleSaveAndRescore}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
            >
              <Save className="h-3.5 w-3.5" /> Save &amp; Re-Score
            </button>
            <button
              type="button"
              onClick={() => copyText("ats-txt", compiledText)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold"
            >
              {copiedId === "ats-txt" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedId === "ats-txt" ? "Copied!" : "Copy Text"}
            </button>
            <button
              type="button"
              onClick={downloadTxt}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" /> .TXT
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold"
            >
              <Printer className="h-3.5 w-3.5" /> Print / Save PDF
            </button>
          </div>
        </div>

        {savedNotice && (
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" /> {savedNotice}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Builder Form */}
          <div className="lg:col-span-7 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={draft.name}
                onChange={(e) => updateDraft({ name: e.target.value })}
                placeholder="Full Name"
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              />
              <input
                type="email"
                value={draft.email}
                onChange={(e) => updateDraft({ email: e.target.value })}
                placeholder="Email"
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              />
              <input
                type="text"
                value={draft.phone}
                onChange={(e) => updateDraft({ phone: e.target.value })}
                placeholder="Phone (+91...)"
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              />
              <input
                type="text"
                value={draft.location}
                onChange={(e) => updateDraft({ location: e.target.value })}
                placeholder="City / Location"
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              />
              <input
                type="text"
                value={draft.linkedin}
                onChange={(e) => updateDraft({ linkedin: e.target.value })}
                placeholder="LinkedIn URL"
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              />
              <input
                type="text"
                value={draft.github}
                onChange={(e) => updateDraft({ github: e.target.value })}
                placeholder="GitHub / Portfolio URL"
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-600">Professional Summary</label>
              <textarea
                rows={2}
                value={draft.summary}
                onChange={(e) => updateDraft({ summary: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-600">Core Skills (comma separated)</label>
              <input
                type="text"
                value={draft.skills}
                onChange={(e) => updateDraft({ skills: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              />
            </div>

            {/* Experience Section */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-600">Experience</label>
                <button
                  type="button"
                  onClick={() =>
                    updateDraft((prev) => ({
                      ...prev,
                      experience: [
                        ...(prev.experience || []),
                        { id: `exp-${Date.now()}`, role: "", company: "", period: "", bullets: "" },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:underline"
                >
                  <Plus className="h-3 w-3" /> Add Experience
                </button>
              </div>
              {(draft.experience || []).map((exp, idx) => (
                <div key={exp.id || idx} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={exp.role}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          experience: prev.experience.map((x, i) => (i === idx ? { ...x, role: e.target.value } : x)),
                        }))
                      }
                      placeholder="Role Title"
                      className="flex-1 min-w-[120px] px-2.5 py-1.5 rounded-lg bg-white border border-slate-200"
                    />
                    <input
                      type="text"
                      value={exp.company}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          experience: prev.experience.map((x, i) => (i === idx ? { ...x, company: e.target.value } : x)),
                        }))
                      }
                      placeholder="Company"
                      className="flex-1 min-w-[110px] px-2.5 py-1.5 rounded-lg bg-white border border-slate-200"
                    />
                    <input
                      type="text"
                      value={exp.period}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          experience: prev.experience.map((x, i) => (i === idx ? { ...x, period: e.target.value } : x)),
                        }))
                      }
                      placeholder="2023 – Present"
                      className="w-28 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200"
                    />
                    {draft.experience.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft((prev) => ({
                            ...prev,
                            experience: prev.experience.filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-1.5 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    value={exp.bullets}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        experience: prev.experience.map((x, i) => (i === idx ? { ...x, bullets: e.target.value } : x)),
                      }))
                    }
                    placeholder="One quantified impact achievement per line..."
                    className="w-full p-2.5 rounded-lg bg-white border border-slate-200"
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="font-bold text-slate-600">Education</label>
                <input
                  type="text"
                  value={draft.education}
                  onChange={(e) => updateDraft({ education: e.target.value })}
                  placeholder="B.Tech CS · IIT Kanpur (2024)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-600">Certifications (optional)</label>
                <input
                  type="text"
                  value={draft.certifications}
                  onChange={(e) => updateDraft({ certifications: e.target.value })}
                  placeholder="AWS Developer / Kubernetes"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
            </div>
          </div>

          {/* Live Clean Single-Column ATS Preview */}
          <div className="lg:col-span-5 rounded-2xl bg-slate-900 text-slate-100 p-5 space-y-2 font-mono text-[11px] leading-relaxed max-h-[540px] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-700 pb-2">
              <span className="text-emerald-400 font-bold uppercase tracking-wider">ATS Plain-Text Preview</span>
              <span className="text-slate-400">{compiledText.split(/\s+/).filter(Boolean).length} words</span>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs text-slate-200 leading-relaxed">{compiledText}</pre>
          </div>
        </div>
      </div>
    </div>
  );
}
