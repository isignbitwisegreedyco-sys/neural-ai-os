import React, { useMemo, useState } from "react";
import {
  Bookmark,
  Briefcase,
  Check,
  Copy,
  Flame,
  Globe2,
  Heart,
  Mail,
  MapPin,
  Plus,
  Send,
  SlidersHorizontal,
  Sparkles,
  UserPlus,
  X,
  Zap,
} from "lucide-react";

const CARD_AURAS = [
  "from-cyan-500/25 via-sky-500/15 to-indigo-600/25",
  "from-fuchsia-500/25 via-purple-500/15 to-cyan-500/20",
  "from-emerald-500/25 via-teal-500/15 to-sky-600/25",
  "from-amber-500/25 via-rose-500/15 to-purple-600/25",
  "from-indigo-500/25 via-blue-500/15 to-emerald-500/20",
];

function MatchRing({ score = 90 }) {
  const r = 24;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(100, Math.max(0, score)) / 100) * c;
  return (
    <div className="relative h-16 w-16 flex items-center justify-center shrink-0">
      <svg className="h-16 w-16 -rotate-90" viewBox="0 0 60 60">
        <circle cx="30" cy="30" r={r} fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth="5" />
        <circle
          cx="30"
          cy="30"
          r={r}
          fill="none"
          stroke="url(#matchGrad)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.8s cubic-bezier(0.22,1,0.36,1)" }}
        />
        <defs>
          <linearGradient id="matchGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="100%" stopColor="#34d399" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="text-sm font-bold">{score}%</span>
        <span className="text-[9px] uppercase tracking-wider opacity-65">Match</span>
      </div>
    </div>
  );
}

export default function JobReelsView({
  jobData,
  referrals,
  activeResume,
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
  jobNotice,
  setJobNotice,
  onOpenVault,
}) {
  const [filter, setFilter] = useState("all");
  const [showProfile, setShowProfile] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  const visibleJobs = useMemo(() => {
    const list = (jobData.jobs || []).filter((j) => j.status !== "skipped");
    if (filter === "hidden") return list.filter((j) => String(j.source || "").toLowerCase().includes("hidden"));
    if (filter === "saved") return list.filter((j) => j.status === "saved");
    if (filter === "applied") return list.filter((j) => j.status === "applied" || j.status === "interview");
    return list;
  }, [jobData.jobs, filter]);

  const stories = [
    { id: "all", label: "For You", count: (jobData.jobs || []).filter((j) => j.status !== "skipped").length, ring: "from-cyan-400 to-indigo-500" },
    { id: "hidden", label: "Hidden Early", count: (jobData.jobs || []).filter((j) => j.status !== "skipped" && String(j.source || "").toLowerCase().includes("hidden")).length, ring: "from-amber-400 to-rose-500" },
    { id: "saved", label: "Saved", count: (jobData.jobs || []).filter((j) => j.status === "saved").length, ring: "from-pink-400 to-purple-500" },
    { id: "applied", label: "Applied", count: (jobData.jobs || []).filter((j) => j.status === "applied" || j.status === "interview").length, ring: "from-emerald-400 to-teal-500" },
  ];

  return (
    <div className="space-y-5 pb-24">
      {/* Instagram-Style Story Bar + Quick Controls */}
      <div className="glass-panel rounded-3xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 overflow-x-auto pb-1">
          {stories.map((st) => {
            const active = filter === st.id;
            return (
              <button
                key={st.id}
                onClick={() => setFilter(st.id)}
                className="group flex flex-col items-center gap-1.5 shrink-0"
              >
                <div
                  className={`p-[2.5px] rounded-full bg-gradient-to-tr ${st.ring} transition-transform duration-200 ${
                    active ? "scale-105 shadow-lg shadow-cyan-500/25" : "opacity-75 group-hover:opacity-100"
                  }`}
                >
                  <div className="h-12 w-12 rounded-full bg-slate-950/95 flex items-center justify-center text-sm font-bold text-white">
                    {st.count}
                  </div>
                </div>
                <span className={`text-[11px] font-medium ${active ? "text-cyan-400" : "opacity-70"}`}>
                  {st.label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowProfile(!showProfile)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-xs font-semibold text-cyan-300 transition"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {jobData.profile?.target_role || "Any Role"} · {jobData.profile?.target_location || "Worldwide"}
          </button>
          <button
            onClick={() => setShowAddModal(!showAddModal)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-indigo-500 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/20 hover:opacity-95 transition"
          >
            <Plus className="h-3.5 w-3.5" />
            Drop Role
          </button>
        </div>
      </div>

      {/* Inline Global Candidate Profile Drawer */}
      {showProfile && (
        <form
          onSubmit={(e) => {
            handleSaveProfile(e);
            setShowProfile(false);
          }}
          className="glass-panel rounded-3xl p-5 space-y-4 animate-spring border-cyan-400/35"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-cyan-400" />
              <h3 className="text-sm font-bold">Global Candidate Profile — Open to Any Person, Any Role, Anywhere</h3>
            </div>
            <button type="button" onClick={() => setShowProfile(false)} className="opacity-60 hover:opacity-100">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <input
              type="text"
              value={profileForm.candidate_name}
              onChange={(e) => setProfileForm({ ...profileForm, candidate_name: e.target.value })}
              placeholder="Your Full Name"
              className="px-3.5 py-2.5 rounded-2xl bg-slate-950/60 border border-slate-700/60 focus:border-cyan-400 focus:outline-none"
            />
            <input
              type="email"
              value={profileForm.candidate_email}
              onChange={(e) => setProfileForm({ ...profileForm, candidate_email: e.target.value })}
              placeholder="Your Email (for Gmail drafts)"
              className="px-3.5 py-2.5 rounded-2xl bg-slate-950/60 border border-slate-700/60 focus:border-cyan-400 focus:outline-none"
            />
            <input
              type="text"
              value={profileForm.target_role}
              onChange={(e) => setProfileForm({ ...profileForm, target_role: e.target.value })}
              placeholder="Target Role (e.g., Any Role, SWE, Designer)"
              className="px-3.5 py-2.5 rounded-2xl bg-slate-950/60 border border-slate-700/60 focus:border-cyan-400 focus:outline-none"
            />
            <input
              type="text"
              value={profileForm.target_location}
              onChange={(e) => setProfileForm({ ...profileForm, target_location: e.target.value })}
              placeholder="Location (Worldwide / Remote, NYC, London...)"
              className="px-3.5 py-2.5 rounded-2xl bg-slate-950/60 border border-slate-700/60 focus:border-cyan-400 focus:outline-none"
            />
            <input
              type="text"
              value={profileForm.work_authorization}
              onChange={(e) => setProfileForm({ ...profileForm, work_authorization: e.target.value })}
              placeholder="Work authorization / visa preference"
              className="px-3.5 py-2.5 rounded-2xl bg-slate-950/60 border border-slate-700/60 focus:border-cyan-400 focus:outline-none"
            />
            <input
              type="text"
              value={profileForm.availability}
              onChange={(e) => setProfileForm({ ...profileForm, availability: e.target.value })}
              placeholder="Availability (Immediate, 2 weeks...)"
              className="px-3.5 py-2.5 rounded-2xl bg-slate-950/60 border border-slate-700/60 focus:border-cyan-400 focus:outline-none"
            />
            <input
              type="text"
              value={profileForm.skills_summary}
              onChange={(e) => setProfileForm({ ...profileForm, skills_summary: e.target.value })}
              placeholder="Key skills & achievements (auto-merges with uploaded resume)"
              className="md:col-span-2 px-3.5 py-2.5 rounded-2xl bg-slate-950/60 border border-slate-700/60 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold"
            >
              Save & Refresh Feed
            </button>
          </div>
          <div className="flex items-center justify-between text-[11px] opacity-75">
            <span>Active Resume: {activeResume ? activeResume.filename : "None uploaded yet"}</span>
            <button type="button" onClick={onOpenVault} className="text-cyan-400 hover:underline font-semibold">
              Manage Resume in Vault →
            </button>
          </div>
        </form>
      )}

      {/* Quick Add Role Drawer */}
      {showAddModal && (
        <form
          onSubmit={(e) => {
            handleAddJob(e);
            setShowAddModal(false);
          }}
          className="glass-panel rounded-3xl p-5 space-y-3 animate-spring border-indigo-400/35"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">Drop a New Hidden Post or Role into Your Reels</h3>
            <button type="button" onClick={() => setShowAddModal(false)} className="opacity-60 hover:opacity-100">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <input
              type="text"
              required
              value={jobForm.title}
              onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
              placeholder="Role Title (e.g., AI Engineer, Analyst)"
              className="px-3.5 py-2.5 rounded-2xl bg-slate-950/60 border border-slate-700/60"
            />
            <input
              type="text"
              required
              value={jobForm.company}
              onChange={(e) => setJobForm({ ...jobForm, company: e.target.value })}
              placeholder="Company Name (any company worldwide)"
              className="px-3.5 py-2.5 rounded-2xl bg-slate-950/60 border border-slate-700/60"
            />
            <input
              type="text"
              value={jobForm.location}
              onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })}
              placeholder="Location (Worldwide / Remote, City...)"
              className="px-3.5 py-2.5 rounded-2xl bg-slate-950/60 border border-slate-700/60"
            />
            <select
              value={jobForm.source}
              onChange={(e) => setJobForm({ ...jobForm, source: e.target.value })}
              className="px-3.5 py-2.5 rounded-2xl bg-slate-950/60 border border-slate-700/60"
            >
              <option>LinkedIn Post (Hidden)</option>
              <option>X / Twitter Post (Hidden)</option>
              <option>Direct Company Careers</option>
              <option>Wellfound</option>
              <option>Indeed / Glassdoor</option>
            </select>
            <input
              type="text"
              value={jobForm.sponsorship_note}
              onChange={(e) => setJobForm({ ...jobForm, sponsorship_note: e.target.value })}
              placeholder="Remote / Visa note"
              className="px-3.5 py-2.5 rounded-2xl bg-slate-950/60 border border-slate-700/60"
            />
            <button type="submit" className="px-4 py-2.5 rounded-2xl bg-cyan-400 text-slate-950 font-bold">
              Score & Add to Reels
            </button>
          </div>
        </form>
      )}

      {jobNotice && (
        <div className="glass-panel rounded-2xl px-4 py-3 text-xs text-cyan-300 border-cyan-400/35 flex items-center justify-between animate-spring">
          <span>{jobNotice}</span>
          <button onClick={() => setJobNotice("")} className="opacity-60 hover:opacity-100">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Inline Apply-with-Me Review Drawer */}
      {applyDraft && (
        <div className="glass-panel rounded-3xl p-5 border-cyan-400/45 space-y-3 animate-spring">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-cyan-400/20 text-cyan-300">
                Apply with Me · Level 3 Human Approval
              </span>
              <h4 className="text-base font-bold mt-1.5">
                {applyDraft.role_title} <span className="opacity-60">at</span> {applyDraft.company}
              </h4>
            </div>
            <button onClick={() => setApplyDraft(null)} className="p-1.5 rounded-xl hover:bg-slate-800/60">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="text-xs opacity-80">
            <span className="font-semibold">Subject:</span> {applyDraft.subject}
          </div>
          <textarea
            rows={7}
            value={applyDraft.body}
            onChange={(e) => setApplyDraft({ ...applyDraft, body: e.target.value })}
            className="w-full p-3.5 rounded-2xl bg-slate-950/70 border border-slate-700/60 text-xs font-mono leading-relaxed focus:outline-none focus:border-cyan-400"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-emerald-400 font-medium">Attach: {applyDraft.resume_filename}</span>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(`Subject: ${applyDraft.subject}\n\n${applyDraft.body}`);
                  setJobNotice("Copied tailored application email to clipboard.");
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 font-medium"
              >
                <Copy className="h-3.5 w-3.5" /> Copy
              </button>
              <button
                onClick={() => openMailtoDraft(applyDraft.recipient_email, applyDraft.subject, applyDraft.body)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-300 font-semibold"
              >
                <Mail className="h-3.5 w-3.5" /> Open Gmail / Mail
              </button>
              <button
                onClick={() => handleApplyWithMe(applyDraft.job_id, true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 text-slate-950 font-bold"
              >
                <Check className="h-3.5 w-3.5" /> Approve & Mark Applied
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline Warm Referral Composer */}
      {refTargetJob && (
        <form onSubmit={handleCreateReferralDraft} className="glass-panel rounded-3xl p-5 border-indigo-400/45 space-y-3 animate-spring">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-indigo-400" />
              Warm Referral Ask · {refTargetJob.title} at {refTargetJob.company}
            </h4>
            <button type="button" onClick={() => setRefTargetJob(null)} className="opacity-60 hover:opacity-100">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <input
              type="text"
              required
              value={refForm.referrer_name}
              onChange={(e) => setRefForm({ ...refForm, referrer_name: e.target.value })}
              placeholder="Employee / Referrer Name"
              className="px-3.5 py-2.5 rounded-2xl bg-slate-950/60 border border-slate-700/60"
            />
            <input
              type="email"
              value={refForm.referrer_email}
              onChange={(e) => setRefForm({ ...refForm, referrer_email: e.target.value })}
              placeholder="Email (optional)"
              className="px-3.5 py-2.5 rounded-2xl bg-slate-950/60 border border-slate-700/60"
            />
            <input
              type="text"
              value={refForm.post_context}
              onChange={(e) => setRefForm({ ...refForm, post_context: e.target.value })}
              placeholder="What they posted (e.g., #referral on LinkedIn)"
              className="px-3.5 py-2.5 rounded-2xl bg-slate-950/60 border border-slate-700/60"
            />
          </div>
          <button type="submit" className="px-4 py-2 rounded-2xl bg-indigo-400 hover:bg-indigo-300 text-slate-950 font-bold text-xs">
            Draft 3-Line Warm Referral
          </button>
        </form>
      )}

      {activeReferralDraft && (
        <div className="glass-panel rounded-3xl p-5 border-indigo-400/45 space-y-3 animate-spring">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold">
              Warm Referral Draft → {activeReferralDraft.referrer_name} ({activeReferralDraft.company})
            </h4>
            <button onClick={() => setActiveReferralDraft(null)} className="opacity-60 hover:opacity-100">
              <X className="h-4 w-4" />
            </button>
          </div>
          <pre className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-700/60 text-xs whitespace-pre-wrap font-mono">
            {activeReferralDraft.body}
          </pre>
          <div className="flex gap-2 justify-end text-xs">
            <button
              onClick={() => openMailtoDraft(activeReferralDraft.referrer_email, activeReferralDraft.subject, activeReferralDraft.body)}
              className="px-3.5 py-2 rounded-xl bg-indigo-500/20 border border-indigo-400/40 text-indigo-300 font-semibold"
            >
              Open in Gmail / Mail
            </button>
            <button
              onClick={() => {
                handleReferralStatus(activeReferralDraft.id, "sent");
                setActiveReferralDraft(null);
              }}
              className="px-4 py-2 rounded-xl bg-emerald-400 text-slate-950 font-bold"
            >
              Mark Referral Sent
            </button>
          </div>
        </div>
      )}

      {/* Instagram-Style Vertical Job Reels Feed */}
      <div className="reel-feed grid grid-cols-1 lg:grid-cols-2 gap-5">
        {visibleJobs.length === 0 ? (
          <div className="lg:col-span-2 glass-panel rounded-3xl p-12 text-center space-y-3">
            <Briefcase className="h-8 w-8 mx-auto text-cyan-400 opacity-80" />
            <p className="text-sm font-semibold">No roles in this filter yet.</p>
            <button
              onClick={() => setFilter("all")}
              className="px-4 py-2 rounded-2xl bg-cyan-400 text-slate-950 text-xs font-bold"
            >
              Show All Drops
            </button>
          </div>
        ) : (
          visibleJobs.map((job, idx) => {
            const aura = CARD_AURAS[idx % CARD_AURAS.length];
            const isHidden = String(job.source || "").toLowerCase().includes("hidden");
            const isSaved = job.status === "saved";
            const isApplied = job.status === "applied" || job.status === "interview";

            return (
              <article
                key={job.id}
                className="reel-card glass-panel glass-panel-hover relative rounded-[28px] overflow-hidden p-6 flex flex-col justify-between min-h-[300px]"
              >
                {/* Generative Art Aura Layer */}
                <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${aura} opacity-75`} />
                <div className="pointer-events-none absolute -top-20 -right-20 h-48 w-48 rounded-full bg-white/10 blur-3xl" />

                <div className="relative z-10 flex items-start justify-between gap-4">
                  <div className="space-y-2.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-950/65 border border-white/15 text-white">
                        {job.company}
                      </span>
                      {isHidden && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/35">
                          <Flame className="h-3 w-3" /> Early-Bird Hidden
                        </span>
                      )}
                      {isApplied && (
                        <span className="text-[10px] font-bold uppercase px-2.5 py-1 rounded-full bg-emerald-400/20 text-emerald-300 border border-emerald-400/35">
                          Applied ✓
                        </span>
                      )}
                    </div>

                    <h3 className="text-xl font-bold tracking-tight leading-snug">{job.title}</h3>

                    <div className="flex flex-wrap items-center gap-3 text-xs opacity-85">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                        {job.location}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Globe2 className="h-3.5 w-3.5 text-indigo-400" />
                        {job.sponsorship_note || "Open globally"}
                      </span>
                    </div>
                  </div>

                  <MatchRing score={job.match_score || 90} />
                </div>

                {/* Transparent "Why You Match" AI Explanation */}
                <div className="relative z-10 my-4 p-3.5 rounded-2xl bg-slate-950/45 border border-white/10 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                    <Sparkles className="h-3 w-3" /> AI Match Signal · {job.source}
                  </div>
                  <p className="text-xs leading-relaxed opacity-90">
                    {job.match_reasons || job.notes || "Aligned with your global candidate profile and skills."}
                  </p>
                </div>

                {/* Instagram-Style Tactile Action Bar */}
                <div className="relative z-10 flex items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={() => handleApplyWithMe(job.id, false)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/20 hover:scale-[1.02] active:scale-95 transition"
                    >
                      <Zap className="h-3.5 w-3.5" /> Apply with Me
                    </button>
                    <button
                      onClick={() => {
                        setRefTargetJob(job);
                        setApplyDraft(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-slate-950/60 hover:bg-slate-900 border border-white/15 text-xs font-semibold transition"
                    >
                      <Send className="h-3.5 w-3.5 text-indigo-400" /> Warm Referral
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleJobStatus(job.id, isSaved ? "discovered" : "saved")}
                      title={isSaved ? "Unsave" : "Save drop"}
                      className={`p-2.5 rounded-2xl border transition active:scale-90 ${
                        isSaved
                          ? "bg-pink-500/25 border-pink-400/50 text-pink-300"
                          : "bg-slate-950/55 border-white/10 hover:border-pink-400/40"
                      }`}
                    >
                      {isSaved ? <Heart className="h-4 w-4 fill-current" /> : <Bookmark className="h-4 w-4" />}
                    </button>
                    <button
                      onClick={() => handleJobStatus(job.id, "skipped")}
                      title="Skip this role"
                      className="p-2.5 rounded-2xl bg-slate-950/55 border border-white/10 hover:border-rose-400/50 hover:text-rose-300 transition active:scale-90"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Compact Warm Referrals Strip if any exist */}
      {referrals.length > 0 && (
        <div className="glass-panel rounded-3xl p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300">
            Active Warm Referrals ({referrals.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {referrals.map((r) => (
              <div key={r.id} className="p-3.5 rounded-2xl bg-slate-950/55 border border-white/10 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-bold truncate">{r.referrer_name} · {r.company}</div>
                  <div className="opacity-70 truncate">{r.role_title}</div>
                </div>
                <select
                  value={r.status}
                  onChange={(e) => handleReferralStatus(r.id, e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs"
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
    </div>
  );
}
