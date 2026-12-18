import React, { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Bot,
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  FileCheck2,
  FileText,
  Gauge,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  Upload,
  UserCheck,
  Wand2,
} from "lucide-react";

const LIVE_CHAT_COMMANDS = [
  "Build my profile from my uploaded resume, structure under ATS headings, and match available jobs",
  "Rewrite my SUMMARY and EXPERIENCE bullets for my top matched job with strong ATS impact",
  "Find more live India & Remote jobs matching my resume skills and queue Apply + Referral emails",
  "Check my ATS score and highlight missing keywords to reach 85+",
];

export default function ResumeProfileBuilderHub({
  profile = {},
  applicationVault = {},
  jobs = [],
  atsBuilderDraft = null,
  activeResumeName = "",
  messages = [],
  sendingChat = false,
  onUploadAndBuild,
  onBuildProfileFromResume,
  onSendChatCommand,
  onOpenAtsStudio,
  onOpenPipeline,
  onOpenAutofillVault,
  onOpenBotDock,
}) {
  const [rawResumeText, setRawResumeText] = useState(profile.resume_text || "");
  const [targetRole, setTargetRole] = useState(profile.target_role || "");
  const [targetLocation, setTargetLocation] = useState(profile.target_location || "India & Worldwide / Remote");
  const [discoverLiveJobs, setDiscoverLiveJobs] = useState(true);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [building, setBuilding] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [buildResult, setBuildResult] = useState(null);
  const [notice, setNotice] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [copiedId, setCopiedId] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);

  const effectiveDraft = buildResult?.ats_builder_draft || atsBuilderDraft;
  const effectiveProfile = buildResult?.built_profile || profile;
  const matchedJobs = useMemo(() => {
    if (Array.isArray(buildResult?.matched_jobs) && buildResult.matched_jobs.length > 0) {
      return buildResult.matched_jobs;
    }
    return [...(jobs || [])]
      .filter((j) => j.status !== "skipped")
      .sort((a, b) => Number(b.match_score || 0) - Number(a.match_score || 0));
  }, [buildResult, jobs]);

  const parsedSkills = useMemo(() => {
    const src =
      effectiveProfile?.skills ||
      (effectiveProfile?.skills_summary || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    return Array.isArray(src) ? src : [];
  }, [effectiveProfile]);

  const copyText = (id, text) => {
    navigator.clipboard?.writeText(text || "");
    setCopiedId(id);
    setTimeout(() => setCopiedId(""), 1500);
  };

  const handleFileChosen = async (file) => {
    if (!file) return;
    setErrorMsg("");
    setNotice("");
    setUploadingFile(true);
    try {
      const res = await onUploadAndBuild?.(file, {
        targetRole: targetRole.trim(),
        targetLocation: targetLocation.trim(),
        discoverLiveJobs,
      });
      if (res) {
        setBuildResult(res);
        if (res.compiled_ats_resume) {
          setRawResumeText(res.built_profile?.raw_resume_text || res.compiled_ats_resume);
        }
        if (res.built_profile?.target_role) {
          setTargetRole(res.built_profile.target_role);
        }
        setNotice(res.summary || `Built profile & ATS headings from ${file.name}.`);
      } else {
        setNotice(`Uploaded ${file.name}. Click "Build Profile & Match Jobs" to structure ATS headings.`);
      }
    } catch (err) {
      setErrorMsg(err?.message || "Could not process uploaded resume file.");
    } finally {
      setUploadingFile(false);
    }
  };

  const handleRunBuild = async (overrideText) => {
    const textSource = (overrideText ?? rawResumeText ?? profile.resume_text ?? "").trim();
    if (!textSource && parsedSkills.length === 0) {
      setErrorMsg("Please upload a PDF/DOCX/TXT resume or paste resume text first.");
      return;
    }
    setErrorMsg("");
    setNotice("");
    setBuilding(true);
    try {
      const res = await onBuildProfileFromResume?.({
        resume_text: textSource,
        target_role: targetRole.trim() || profile.target_role || "",
        target_location: targetLocation.trim() || profile.target_location || "India & Worldwide / Remote",
        discover_live_jobs: discoverLiveJobs,
      });
      if (res) {
        setBuildResult(res);
        if (res.built_profile?.target_role && !targetRole.trim()) {
          setTargetRole(res.built_profile.target_role);
        }
        setNotice(res.summary);
      }
    } catch (err) {
      setErrorMsg(err?.message || "Could not build ATS profile from resume.");
    } finally {
      setBuilding(false);
    }
  };

  const handleInlineChatSubmit = async (overridePrompt) => {
    const cmd = (overridePrompt ?? chatInput).trim();
    if (!cmd || sendingChat) return;
    if (!overridePrompt) setChatInput("");
    await onSendChatCommand?.(cmd);
  };

  const recentMessages = useMemo(() => (messages || []).slice(-6), [messages]);
  const atsScore = buildResult?.ats_audit?.overall_score;
  const atsGrade = buildResult?.ats_audit?.grade;

  return (
    <div className="space-y-6 pb-20 fade-up">
      {/* HERO UPLOAD & AUTO PROFILE BUILDER */}
      <section className="pass-foil relative overflow-hidden rounded-3xl p-6 text-white border border-indigo-900/40 shadow-xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-emerald-400">
              <Sparkles className="h-3.5 w-3.5" /> AI Resume Upload · Profile &amp; ATS Headings Builder · Job Matcher
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Upload your resume once — AI builds your Profile, ATS Headings &amp; Job Match Pack
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Drop a PDF, DOCX, or TXT resume (or paste text). Our AI extracts your skills &amp; experience into clean ATS headings (Summary, Skills, Experience, Projects, Education), ranks available jobs by skill overlap, and lets you customize everything in Live Chat.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {atsScore !== undefined && (
              <div className="px-3.5 py-2 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-center">
                <div className="text-lg font-extrabold font-mono leading-none text-emerald-300">{atsScore}/100</div>
                <div className="text-[10px] font-bold text-emerald-100 uppercase mt-0.5">ATS Grade {atsGrade}</div>
              </div>
            )}
            <button
              type="button"
              onClick={() => onOpenBotDock?.("")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 text-xs font-bold transition"
            >
              <MessageSquare className="h-3.5 w-3.5 text-emerald-300" /> Open Live Chat Dock
            </button>
          </div>
        </div>

        {/* Upload Dropzone + Role Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const f = e.dataTransfer?.files?.[0];
              if (f) handleFileChosen(f);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`lg:col-span-6 rounded-2xl border-2 border-dashed p-5 flex flex-col items-center justify-center text-center gap-2 cursor-pointer transition ${
              dragOver
                ? "border-emerald-300 bg-emerald-500/15"
                : "border-white/25 bg-white/8 hover:bg-white/12 hover:border-emerald-400/70"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) handleFileChosen(f);
              }}
            />
            {uploadingFile ? (
              <Loader2 className="h-7 w-7 text-emerald-300 animate-spin" />
            ) : (
              <Upload className="h-7 w-7 text-emerald-300" />
            )}
            <div className="text-sm font-extrabold">
              {uploadingFile
                ? "Extracting Resume & Auto-Building Profile..."
                : "Drop PDF / DOCX / TXT Resume here or click to upload"}
            </div>
            <div className="text-[11px] text-slate-300">
              {activeResumeName
                ? `Loaded: ${activeResumeName} · Click anytime to upload a new version`
                : "Zero server storage in public mode · Auto-fills Profile, Vault & ATS Builder"}
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl bg-white/10 border border-white/15 p-4 flex flex-col justify-between gap-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-300 block mb-1">
                  Target Role (optional override)
                </label>
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="Auto-detect from resume (e.g. Backend Engineer)"
                  className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-400"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-300 block mb-1">
                  Preferred Location
                </label>
                <input
                  type="text"
                  value={targetLocation}
                  onChange={(e) => setTargetLocation(e.target.value)}
                  placeholder="India & Worldwide / Remote"
                  className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-400"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-[11px] text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={discoverLiveJobs}
                  onChange={(e) => setDiscoverLiveJobs(e.target.checked)}
                  className="rounded accent-emerald-400"
                />
                Also scan live ATS boards for available jobs matching my skills
              </label>
              <button
                type="button"
                onClick={() => setShowPasteBox((v) => !v)}
                className="text-[11px] font-bold text-emerald-300 hover:underline"
              >
                {showPasteBox ? "Hide Paste Resume Box" : "Or Paste Raw Resume Text"}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={building || uploadingFile}
                onClick={() => handleRunBuild()}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#0F172A] text-xs font-extrabold transition cursor-pointer"
              >
                {building ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                {building ? "AI Building Profile & Matching Jobs..." : "AI Build Profile, ATS Headings & Match Jobs"}
              </button>
            </div>
          </div>
        </div>

        {showPasteBox && (
          <div className="space-y-2">
            <textarea
              rows={6}
              value={rawResumeText}
              onChange={(e) => setRawResumeText(e.target.value)}
              placeholder="Paste your full resume text here (Name, Email, LinkedIn/GitHub, Summary, Experience bullets, Projects, Skills, Education)..."
              className="w-full p-3.5 rounded-2xl bg-slate-950/70 border border-white/20 text-xs text-white placeholder:text-slate-400 font-mono focus:outline-none focus:border-emerald-400"
            />
          </div>
        )}

        {notice && (
          <div className="px-4 py-2.5 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-xs text-emerald-100 font-semibold flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        {errorMsg && (
          <div className="px-4 py-2.5 rounded-2xl bg-rose-500/20 border border-rose-400/40 text-xs text-rose-100 font-semibold">
            {errorMsg}
          </div>
        )}
      </section>

      {/* MAIN TWO-COLUMN GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (6 cols): AI-Built Candidate Profile + Structured ATS Headings */}
        <div className="lg:col-span-6 space-y-5">
          {/* Built Profile Summary Card */}
          <div className="surface-card rounded-3xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-indigo-700" />
                <h3 className="text-sm font-extrabold text-[#0F172A]">AI-Built Candidate Apply Profile</h3>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {onOpenAutofillVault && (
                  <button
                    type="button"
                    onClick={onOpenAutofillVault}
                    className="px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-[#0F172A]"
                  >
                    Open Vault
                  </button>
                )}
                {onOpenAtsStudio && (
                  <button
                    type="button"
                    onClick={() => onOpenAtsStudio(null)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#0F172A] hover:bg-slate-800 text-[11px] font-bold text-white"
                  >
                    <Gauge className="h-3 w-3 text-emerald-300" /> Score &amp; Export PDF
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                <div className="text-[10px] font-bold uppercase text-slate-400">Candidate Name</div>
                <div className="font-bold text-[#0F172A] truncate">
                  {effectiveProfile?.candidate_name || "Upload resume to extract"}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                <div className="text-[10px] font-bold uppercase text-slate-400">Target Role</div>
                <div className="font-bold text-[#0F172A] truncate">
                  {effectiveProfile?.target_role || targetRole || "Software Engineer"}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                <div className="text-[10px] font-bold uppercase text-slate-400">Email &amp; Phone</div>
                <div className="font-semibold text-slate-700 truncate">
                  {[effectiveProfile?.candidate_email, effectiveProfile?.phone || applicationVault?.phone]
                    .filter(Boolean)
                    .join(" · ") || "Add via resume or Vault"}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                <div className="text-[10px] font-bold uppercase text-slate-400">Education &amp; Location</div>
                <div className="font-semibold text-slate-700 truncate">
                  {[
                    effectiveProfile?.college,
                    effectiveProfile?.target_location || applicationVault?.city,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "India & Remote"}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Extracted Core Skills ({parsedSkills.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {parsedSkills.length > 0 ? (
                  parsedSkills.map((sk) => (
                    <span
                      key={sk}
                      className="px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-900 text-[11px] font-semibold"
                    >
                      {sk}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400">No skills extracted yet — upload or paste your resume above.</span>
                )}
              </div>
            </div>
          </div>

          {/* Structured ATS Resume Headings */}
          <div className="surface-card rounded-3xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-emerald-600" />
                <h3 className="text-sm font-extrabold text-[#0F172A]">Structured ATS Resume Headings</h3>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {buildResult?.compiled_ats_resume && (
                  <button
                    type="button"
                    onClick={() => copyText("compiled-ats", buildResult.compiled_ats_resume)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-[#0F172A]"
                  >
                    {copiedId === "compiled-ats" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    {copiedId === "compiled-ats" ? "Copied!" : "Copy Plain Text"}
                  </button>
                )}
                {onOpenAtsStudio && (
                  <button
                    type="button"
                    onClick={() => onOpenAtsStudio(null)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-600 hover:bg-emerald-500 text-[11px] font-bold text-white"
                  >
                    Edit Headings &amp; Export <ArrowRight className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            {effectiveDraft ? (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700">SUMMARY</div>
                  <p className="text-slate-700 leading-relaxed">{effectiveDraft.summary || "Not provided yet"}</p>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700">SKILLS</div>
                  <p className="text-slate-700 font-medium">{effectiveDraft.skills || "Add core technical skills"}</p>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700">
                    EXPERIENCE ({(effectiveDraft.experience || []).length})
                  </div>
                  {(effectiveDraft.experience || []).slice(0, 3).map((exp) => (
                    <div key={exp.id || exp.role} className="space-y-1 border-l-2 border-indigo-300 pl-2.5">
                      <div className="font-bold text-[#0F172A]">
                        {exp.role} — {exp.company} {exp.period ? `(${exp.period})` : ""}
                      </div>
                      <div className="text-[11px] text-slate-600 whitespace-pre-line">{exp.bullets}</div>
                    </div>
                  ))}
                </div>

                {(effectiveDraft.projects || []).length > 0 && (
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700">
                      PROJECTS ({effectiveDraft.projects.length})
                    </div>
                    {effectiveDraft.projects.slice(0, 2).map((p) => (
                      <div key={p.id || p.name} className="space-y-0.5">
                        <div className="font-bold text-[#0F172A]">
                          {p.name} {p.tech ? `(${p.tech})` : ""}
                        </div>
                        <div className="text-[11px] text-slate-600 whitespace-pre-line">{p.bullets}</div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700">EDUCATION</div>
                  <p className="text-slate-700 font-medium">{effectiveDraft.education || "Add degree and university"}</p>
                </div>
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center space-y-2 text-xs text-slate-500">
                <FileText className="h-7 w-7 mx-auto text-slate-400" />
                <div>
                  Upload your resume or click <strong>AI Build Profile, ATS Headings &amp; Match Jobs</strong> above to structure your details into ATS sections.
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (6 cols): Matching Available Jobs + Inline Live Command Chat */}
        <div className="lg:col-span-6 space-y-5">
          {/* Available Jobs Matched to Resume Skills */}
          <div className="surface-card rounded-3xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Briefcase className="h-4 w-4 text-indigo-700" />
                <h3 className="text-sm font-extrabold text-[#0F172A]">
                  Matched Available Jobs ({matchedJobs.length})
                </h3>
              </div>
              {onOpenPipeline && (
                <button
                  type="button"
                  onClick={onOpenPipeline}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-[#0F172A]"
                >
                  Open Apply Queue <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>

            {matchedJobs.length === 0 ? (
              <div className="p-5 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-500 text-center">
                No jobs matched yet — upload or build your profile with <strong>Scan live ATS boards</strong> enabled to pull and rank matching jobs automatically.
              </div>
            ) : (
              <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                {matchedJobs.slice(0, 8).map((job) => {
                  const matched = job.matched_skills || job.details?.matched_skills || [];
                  const missing = job.missing_skills || job.details?.missing_skills || [];
                  return (
                    <div
                      key={job.id || `${job.title}-${job.company}`}
                      className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/90 space-y-2.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-extrabold text-[#0F172A] truncate">{job.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {job.company} · {job.location || "India / Remote"}
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full font-extrabold text-[11px] shrink-0 ${
                            Number(job.match_score || 0) >= 75
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-indigo-100 text-indigo-800"
                          }`}
                        >
                          {job.match_score || 70}% Match
                        </span>
                      </div>

                      {matched.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {matched.slice(0, 5).map((s) => (
                            <span
                              key={s}
                              className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-semibold text-emerald-900"
                            >
                              ✓ {s}
                            </span>
                          ))}
                          {missing.slice(0, 3).map((s) => (
                            <span
                              key={s}
                              className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-medium text-amber-900"
                            >
                              + {s}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {onOpenAtsStudio && (
                          <button
                            type="button"
                            onClick={() => onOpenAtsStudio(job)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-[11px] font-bold"
                          >
                            <FileCheck2 className="h-3 w-3 text-emerald-300" /> Match ATS Headings
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            handleInlineChatSubmit(
                              `Tailor my ATS resume headings and cover pitch for ${job.title} at ${job.company}`
                            )
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 text-[11px] font-bold"
                        >
                          <Bot className="h-3 w-3" /> Ask Live Chat
                        </button>
                        {onOpenPipeline && (
                          <button
                            type="button"
                            onClick={onOpenPipeline}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-[11px] font-bold"
                          >
                            Apply Pack →
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Live AI Command Chat Right Beside the Resume Profile Builder */}
          <div className="surface-card rounded-3xl overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 bg-[#0F172A] text-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold">
                <Bot className="h-4 w-4 text-emerald-300" />
                Live AI Resume &amp; Job Match Chat
              </div>
              <span className="text-[10px] text-emerald-300 font-semibold">
                Every command updates your Profile &amp; Jobs live
              </span>
            </div>

            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-1.5">
              {LIVE_CHAT_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  disabled={sendingChat}
                  onClick={() => handleInlineChatSubmit(cmd)}
                  className="text-left px-2.5 py-1 rounded-full bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-[10px] font-semibold text-slate-700 transition"
                >
                  {cmd}
                </button>
              ))}
            </div>

            <div className="p-4 space-y-2.5 bg-[#F8FAFC] max-h-[260px] overflow-y-auto text-xs">
              {recentMessages.length === 0 ? (
                <div className="p-3 rounded-2xl bg-white border border-slate-200 text-slate-500">
                  Upload a resume above or ask a command below (e.g.{" "}
                  <em>&quot;Build my profile from my uploaded resume and match available jobs&quot;</em>).
                </div>
              ) : (
                recentMessages.map((msg) => {
                  const isUser = msg.role === "user";
                  return (
                    <div key={msg.id} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[92%] px-3.5 py-2.5 rounded-2xl whitespace-pre-wrap leading-relaxed ${
                          isUser
                            ? "bg-[#0F172A] text-white rounded-tr-sm"
                            : "bg-white border border-slate-200 text-slate-800 rounded-tl-sm"
                        }`}
                      >
                        {!isUser && (
                          <div className="text-[10px] font-bold text-indigo-700 mb-0.5">
                            {msg.agent_name || "NeuralJobs Live Bot"}
                          </div>
                        )}
                        <div>{msg.content}</div>
                      </div>
                    </div>
                  );
                })
              )}
              {sendingChat && (
                <div className="flex justify-start">
                  <div className="px-3.5 py-2 rounded-2xl bg-white border border-slate-200 text-slate-500 flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" /> AI Agent running...
                  </div>
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleInlineChatSubmit();
              }}
              className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type live command (e.g. 'Rewrite Experience bullets for Razorpay' or 'Match my skills to jobs')..."
                className="flex-1 px-3.5 py-2 rounded-full bg-slate-100 focus:bg-white border border-transparent focus:border-[#0F172A] text-xs focus:outline-none"
              />
              <button
                type="submit"
                disabled={sendingChat || !chatInput.trim()}
                className="px-4 py-2 rounded-full bg-[#0F172A] hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
              >
                <Send className="h-3.5 w-3.5" /> Send
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
