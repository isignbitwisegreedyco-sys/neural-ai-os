import React, { useEffect, useState } from "react";
import LandingPage from "./components/LandingPage";
import AuthModal from "./components/AuthModal";
import WorkspaceApp from "./components/WorkspaceApp";
import {
  ensureSupabaseReady,
  getAccessToken,
  getSupabaseClient,
  isSupabaseConfigured,
  signOutSupabase,
} from "./lib/supabase";
import {
  exportWorkspaceJson,
  extractBrowserFileText,
  extractProfileFieldsFromText,
  extractSkillsFromText,
  loadBrowserState,
  mergeRememberedAccount,
  saveBrowserState,
} from "./lib/browserWorkspace";
import {
  buildApplicationDraft,
  buildReferralDraft,
  executeWishCommand,
  scoreJobMatch,
} from "./lib/wishCommander";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

async function apiFetch(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const token = options.accessToken ?? (await getAccessToken());
  const authHeader = token ? { Authorization: `Bearer ${token}` } : {};
  const headers = isFormData
    ? { ...authHeader, ...(options.headers || {}) }
    : { "Content-Type": "application/json", ...authHeader, ...(options.headers || {}) };
  let res;
  try {
    res = await fetch(API_BASE + path, { ...options, headers });
  } catch {
    throw new Error("Cannot reach Neural AI OS backend at " + path + ". Start the backend and try again.");
  }
  const contentType = res.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const payload = isJson ? await res.json() : await res.text();
  if (!res.ok) {
    if (isJson && payload?.detail) {
      throw new Error(payload.detail);
    }
    if (!isJson && /<html|<!doctype/i.test(String(payload))) {
      throw new Error(
        "No backend server is connected on this static site (" +
          path +
          " returned HTTP " +
          res.status +
          "). Click 'Launch Free Workspace (No Sign-Up)' to use all features right in your browser."
      );
    }
    const detail = typeof payload === "object" ? payload?.detail : String(payload).slice(0, 180);
    throw new Error(detail || "Backend request failed (" + res.status + ").");
  }
  if (!isJson) {
    throw new Error("Unexpected backend response for " + path + "; no demo data was substituted.");
  }
  return payload;
}

function userFromSupabaseSession(session) {
  if (!session?.user) return null;
  const meta = session.user.user_metadata || {};
  return {
    id: session.user.id,
    name: meta.full_name || session.user.email?.split("@")[0] || "Account",
    email: session.user.email || "",
    accessToken: session.access_token,
    authProvider: "supabase",
    target_role: meta.target_role || "Any suitable role",
    target_location: meta.target_location || "Any location",
  };
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authModal, setAuthModal] = useState(null);
  const [initialPortalBot, setInitialPortalBot] = useState("");
  const [welcomeBanner, setWelcomeBanner] = useState("");
  const [cloudAuthReady, setCloudAuthReady] = useState(isSupabaseConfigured);
  const [apiError, setApiError] = useState("");
  const [browserState, setBrowserState] = useState(() => loadBrowserState());

  useEffect(() => {
    saveBrowserState(browserState);
  }, [browserState]);

  // Cloud conversation & durable task runs
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [agentRuns, setAgentRuns] = useState([]);
  const [activeRunSnapshot, setActiveRunSnapshot] = useState(null);
  const [memories, setMemories] = useState([]);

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
    target_location: "India & Worldwide / Remote",
    india_priority: true,
    followed_companies: "",
    college: "",
    skills_summary: "",
    work_authorization: "Open to India, remote, or visa-sponsored roles",
    availability: "Immediate",
  });
  const [jobForm, setJobForm] = useState({
    title: "",
    company: "",
    location: "India / Remote",
    source: "Official Company Portal",
    sponsorship_note: "Open to India / Remote",
    notes: "",
  });

  // Chat, Deep Think, Skills & LLM router
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [chatNotice, setChatNotice] = useState("");
  const [fileNotice, setFileNotice] = useState("");
  const [llmMode, setLlmMode] = useState("auto");
  const [hasGeminiKey, setHasGeminiKey] = useState(false);
  const [sessionGeminiKey, setSessionGeminiKey] = useState("");
  const [sessionGroqKey, setSessionGroqKey] = useState("");
  const [aiProviderPref, setAiProviderPref] = useState("auto");
  const [thinkingMode, setThinkingMode] = useState("deep");
  const [selectedSkill, setSelectedSkill] = useState("");

  // AI Browser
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

  // Initialize Supabase Auth (build env or backend /api/cloud/public-config) and subscribe to session changes
  useEffect(() => {
    let mounted = true;
    let subscription = null;

    const attachClient = (client) => {
      if (!client || !mounted) return;
      setCloudAuthReady(true);
      client.auth.getSession().then(({ data }) => {
        if (mounted && data?.session) {
          setUser(userFromSupabaseSession(data.session));
        }
      });
      const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
        if (!session) {
          setUser((prev) => (prev?.authProvider === "browser" ? prev : null));
          return;
        }
        const nextUser = userFromSupabaseSession(session);
        const provName = session?.user?.app_metadata?.provider || "Cloud";
        setBrowserState((prev) => ({
          ...prev,
          rememberedAccounts: mergeRememberedAccount(prev.rememberedAccounts, {
            name: nextUser.name,
            email: nextUser.email,
            authProvider: "supabase",
            providerLabel: provName.replace("_oidc", "").replace(/^./, (c) => c.toUpperCase()),
            target_role: nextUser.target_role,
            jobsCount: (prev.jobs || []).length,
            orgsCount: (prev.connectedOrganizations || []).length,
          }),
        }));
        setUser((prev) => {
          if (prev && prev.id === nextUser.id && prev.accessToken === nextUser.accessToken) return prev;
          return nextUser;
        });
      });
      subscription = listener?.subscription || null;
    };

    const existing = getSupabaseClient();
    if (existing) {
      attachClient(existing);
    } else {
      ensureSupabaseReady(API_BASE).then(({ configured, client }) => {
        if (mounted && configured && client) {
          attachClient(client);
        }
      });
    }

    return () => {
      mounted = false;
      subscription?.unsubscribe();
    };
  }, []);

  const syncFromBrowserState = (nextState) => {
    const st = nextState || browserState;
    setProfileForm(st.profile);
    setJobData({ profile: st.profile, jobs: st.jobs || [] });
    setReferrals(st.referrals || []);
    setDocuments(st.documents || []);
    setMemories(st.memories || []);
    setKnowledge(st.knowledge || []);
    setMessages(st.messages || []);
    setHiddenRadar({
      active_resume: st.profile?.resume_filename || "",
      presets: (st.radarPortals || []).map((p, idx) => ({
        id: p.id || `radar-${idx}`,
        badge: p.badge || "Radar",
        why: p.why || "Searches recent public hiring posts & direct ATS listings past 7 days.",
        label: p.name,
        query: (p.template || p.queryTemplate || "")
          .replace(/\{role\}/g, st.profile?.target_role || "Software Engineer")
          .replace(/\{location\}/g, st.profile?.target_location || "India")
          .replace(/\{company\}/g, (st.profile?.followed_companies || "Groww").split(",")[0].trim()),
      })),
    });
  };

  const loadAll = async (overrideUser) => {
    const activeUser = overrideUser || user;
    if (!activeUser) return;
    setApiError("");

    if (activeUser.authProvider === "browser") {
      syncFromBrowserState(browserState);
      return;
    }

    const isCloudAuth = activeUser.authProvider === "supabase" && Boolean(activeUser.accessToken);
    const reqOpts = isCloudAuth ? { accessToken: activeUser.accessToken } : {};

    try {
      const [h, p, diag, radar] = isCloudAuth
        ? [
            ...(await Promise.all([apiFetch("/api/health", reqOpts)])),
            { autonomy_mode: "assistant", levels: [] },
            null,
            await apiFetch("/api/jobs/hidden-radar", reqOpts),
          ]
        : await Promise.all([
            apiFetch("/api/health", reqOpts),
            apiFetch("/api/permissions", reqOpts),
            apiFetch("/api/evolve/diagnostics", reqOpts),
            apiFetch("/api/jobs/hidden-radar", reqOpts),
          ]);
      setHealth(h);
      setPermissions(p || { autonomy_mode: "assistant", levels: [] });
      setDiagnostics(diag);
      setHiddenRadar(radar || { active_resume: "", presets: [] });

      if (isCloudAuth) {
        const [profRes, convsRes, memRes, jobsRes, knowRes, runsRes] = await Promise.all([
          apiFetch("/api/cloud/profile", reqOpts),
          apiFetch("/api/cloud/conversations", reqOpts),
          apiFetch("/api/cloud/memory", reqOpts),
          apiFetch("/api/cloud/jobs", reqOpts),
          apiFetch("/api/cloud/knowledge", reqOpts),
          apiFetch("/api/agents/runs", reqOpts),
        ]);

        const cloudProfile = profRes?.profile?.profile_json || {};
        const mergedProfile = {
          candidate_name: profRes?.profile?.display_name || activeUser.name || "",
          candidate_email: cloudProfile.candidate_email || activeUser.email || "",
          target_role: cloudProfile.target_role || activeUser.target_role || "Any Role",
          target_location: cloudProfile.target_location || activeUser.target_location || "India & Worldwide / Remote",
          india_priority: cloudProfile.india_priority !== undefined ? Boolean(cloudProfile.india_priority) : true,
          followed_companies: cloudProfile.followed_companies || "",
          college: cloudProfile.college || "",
          skills_summary: cloudProfile.skills_summary || "",
          work_authorization: cloudProfile.work_authorization || "Open to India, remote, or visa-sponsored roles",
          availability: cloudProfile.availability || "Immediate",
        };
        setProfileForm(mergedProfile);
        const cloudJobs = jobsRes.jobs || [];
        setJobData({ profile: mergedProfile, jobs: cloudJobs });
        setReferrals([]);
        setSkills([]);
        setCodeFiles([]);
        setEvolutions([]);
        setMemories(memRes.memories || []);
        setKnowledge(knowRes.knowledge || []);
        setAgentRuns(runsRes.runs || []);

        let convId = activeConversationId || convsRes.conversations?.[0]?.id;
        if (!convId) {
          const created = await apiFetch("/api/cloud/conversations", {
            ...reqOpts,
            method: "POST",
            body: JSON.stringify({ title: "Main Workspace Chat" }),
          });
          convId = created.conversation?.id;
        }
        setActiveConversationId(convId);
        if (convId) {
          const msgsRes = await apiFetch(`/api/cloud/conversations/${convId}/messages`, reqOpts);
          setMessages(msgsRes.messages || []);
        }
        try {
          const docsRes = await apiFetch("/api/cloud/files", reqOpts);
          setDocuments(docsRes.documents || []);
        } catch {
          setDocuments([]);
        }
      } else {
        const [m, j, docs, kn, memRes, refs, settingsRes, sk, cf, ev] = await Promise.all([
          apiFetch("/api/messages"),
          apiFetch("/api/jobs"),
          apiFetch("/api/files"),
          apiFetch("/api/knowledge"),
          apiFetch("/api/memory"),
          apiFetch("/api/jobs/referrals"),
          apiFetch("/api/settings"),
          apiFetch("/api/skills"),
          apiFetch("/api/code/files"),
          apiFetch("/api/evolve/list"),
        ]);
        setMessages(m.messages || []);
        setJobData(j || { profile: null, jobs: [] });
        setMemories(memRes?.memory || []);
        setReferrals(refs?.referrals || []);
        setSkills(sk?.skills || []);
        setCodeFiles(cf?.files || []);
        setEvolutions(ev?.evolutions || []);
        const settingsMap = Object.fromEntries((settingsRes?.settings || []).map((s) => [s.key, s.value]));
        if (settingsMap.llm_mode) setLlmMode(settingsMap.llm_mode);
        setHasGeminiKey(Boolean(settingsMap.gemini_api_key));
        if (j?.profile) {
          setProfileForm({
            candidate_name: j.profile.candidate_name || "",
            candidate_email: j.profile.candidate_email || "",
            target_role: j.profile.target_role || "Any Role",
            target_location: j.profile.target_location || "India & Worldwide / Remote",
            india_priority: j.profile.india_priority !== undefined ? Boolean(j.profile.india_priority) : true,
            followed_companies: j.profile.followed_companies || "",
            college: j.profile.college || "",
            skills_summary: j.profile.skills_summary || "",
            work_authorization: j.profile.work_authorization || "Open to India, remote, or visa-sponsored roles",
            availability: j.profile.availability || "Immediate",
          });
        }
        setDocuments(docs.documents || []);
        setKnowledge(kn.knowledge || []);
      }
    } catch (err) {
      setApiError(err?.message || "Failed to load workspace data.");
    }
  };

  const activeUserId = user?.id;
  useEffect(() => {
    if (activeUserId) loadAll(user);
  }, [activeUserId]);

  const handleLaunchBrowserWorkspace = (overrides = {}) => {
    const nextProfile = {
      ...browserState.profile,
      ...(overrides.name && overrides.name !== "Guest Builder" ? { candidate_name: overrides.name } : {}),
      ...(overrides.email ? { candidate_email: overrides.email } : {}),
      ...(overrides.target_role ? { target_role: overrides.target_role } : {}),
    };
    const nextJobsCount = (browserState.jobs || []).length;
    const nextOrgsCount = (browserState.connectedOrganizations || []).length;
    const merged = {
      ...browserState,
      profile: nextProfile,
      rememberedAccounts: mergeRememberedAccount(browserState.rememberedAccounts, {
        name: nextProfile.candidate_name || "Guest Builder",
        email: nextProfile.candidate_email || "",
        authProvider: "browser",
        providerLabel: overrides.providerLabel || "Free Workspace",
        target_role: nextProfile.target_role,
        jobsCount: nextJobsCount,
        orgsCount: nextOrgsCount,
      }),
    };
    setBrowserState(merged);
    syncFromBrowserState(merged);
    setInitialPortalBot(overrides.initialPortalBot || "");
    const returningName =
      nextProfile.candidate_name && nextProfile.candidate_name !== "Guest Builder" ? nextProfile.candidate_name : "";
    if (returningName && (nextJobsCount > 0 || nextOrgsCount > 0 || nextProfile.resume_filename)) {
      setWelcomeBanner(
        `Welcome back, ${returningName}! Remembered ${nextJobsCount} role(s), ${nextOrgsCount} connected org(s)${
          nextProfile.resume_filename ? `, and resume ${nextProfile.resume_filename}` : ""
        }.`
      );
    }
    setUser({
      id: "browser-guest",
      name: nextProfile.candidate_name || "Guest Builder",
      email: nextProfile.candidate_email || "",
      authProvider: "browser",
      target_role: nextProfile.target_role,
      target_location: nextProfile.target_location,
    });
    setAuthModal(null);
  };

  const handleAuthenticate = async (account) => {
    if (account.authProvider === "browser") {
      handleLaunchBrowserWorkspace(account);
      return;
    }
    if (account.authProvider === "local") {
      await apiFetch("/api/health");
    }
    if (account.authProvider === "supabase" && account.accessToken) {
      const existing = await apiFetch("/api/cloud/profile", { accessToken: account.accessToken });
      const localProf = browserState.profile || {};
      const localSkills = localProf.skills_summary || "";
      if (!existing?.profile) {
        await apiFetch("/api/cloud/profile", {
          method: "PUT",
          accessToken: account.accessToken,
          body: JSON.stringify({
            display_name: (localProf.candidate_name && localProf.candidate_name !== "Guest Builder" ? localProf.candidate_name : account.name),
            profile_json: {
              candidate_email: localProf.candidate_email || account.email,
              target_role: localProf.target_role || account.target_role || "Any Role",
              target_location: localProf.target_location || account.target_location || "India & Worldwide / Remote",
              india_priority: localProf.india_priority !== false,
              college: localProf.college || "",
              skills_summary: localSkills,
              work_authorization: localProf.work_authorization || "",
              availability: localProf.availability || "Immediate",
            },
          }),
        });
      }
      if ((browserState.jobs || []).length > 0) {
        try {
          const existingJobs = await apiFetch("/api/cloud/jobs", { accessToken: account.accessToken });
          if (!(existingJobs?.jobs || []).length) {
            for (const j of (browserState.jobs || []).slice(0, 5)) {
              await apiFetch("/api/cloud/jobs", {
                method: "POST",
                accessToken: account.accessToken,
                body: JSON.stringify({
                  title: j.title,
                  company: j.company,
                  location: j.location || "India / Remote",
                  source_url: j.source_url || null,
                  status: "ready_to_send",
                  match_score: j.match_score || 75,
                  details: j.details || {},
                }),
              });
            }
          }
        } catch {
          // Non-fatal carryover
        }
      }
    }
    setBrowserState((prev) => ({
      ...prev,
      rememberedAccounts: mergeRememberedAccount(prev.rememberedAccounts, {
        name: account.name,
        email: account.email,
        authProvider: account.authProvider,
        providerLabel: account.providerLabel || "Cloud Account",
        target_role: account.target_role,
        jobsCount: (browserState.jobs || []).length,
        orgsCount: (browserState.connectedOrganizations || []).length,
      }),
    }));
    setWelcomeBanner(
      `Signed in cleanly as ${account.name} (${account.providerLabel || account.authProvider}) — Workspace & Express Pass ready.`
    );
    setUser(account);
    setAuthModal(null);
  };

  const handleLogout = async () => {
    await signOutSupabase();
    setUser(null);
    setInitialPortalBot("");
    setActiveConversationId(null);
    setAgentRuns([]);
    setActiveRunSnapshot(null);
    setSessionGeminiKey("");
    setHasGeminiKey(false);
  };

  const normalizeAgentJobs = (rawJobs = []) =>
    (rawJobs || []).map((j) => {
      const jd = j.details && typeof j.details === "object" ? j.details : {};
      const refLeads = Array.isArray(jd.referral_leads || j.referral_leads) ? (jd.referral_leads || j.referral_leads) : [];
      const refDrafts = Array.isArray(jd.referral_drafts || j.referral_drafts) ? (jd.referral_drafts || j.referral_drafts) : [];
      const appEmail = jd.application_email || j.application_email || null;
      const postedTs = Number(j.posted_ts || jd.posted_ts || 0);
      return {
        id: j.id || `job-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: j.title,
        company: j.company,
        location: j.location || "India / Remote",
        source: j.source || jd.source || "ATS Portal",
        source_url: j.source_url || "",
        status: "ready_to_send",
        match_score: j.match_score || 80,
        matched_skills: Array.isArray(j.matched_skills || jd.matched_skills) ? (j.matched_skills || jd.matched_skills) : [],
        posted_at: j.posted_at || jd.posted_at || "",
        posted_ts: postedTs,
        freshness_label: j.freshness_label || jd.freshness_label || "",
        notes: j.notes || j.snippet || "",
        created_at: new Date().toISOString(),
        details: {
          source: j.source || jd.source || "ATS Portal",
          matched_skills: Array.isArray(j.matched_skills || jd.matched_skills) ? (j.matched_skills || jd.matched_skills) : [],
          reasons: Array.isArray(j.reasons || jd.reasons) ? (j.reasons || jd.reasons) : [],
          posted_at: j.posted_at || jd.posted_at || "",
          posted_ts: postedTs,
          freshness_label: j.freshness_label || jd.freshness_label || "",
          india_match: Boolean(j.india_match ?? jd.india_match),
          application_email: appEmail,
          referral_leads: refLeads,
          referral_drafts: refDrafts,
          referral_draft: jd.referral_draft || j.referral_draft || refDrafts[0] || null,
        },
      };
    });

  const handleSaveAiKeys = ({ geminiKey, groqKey, providerPref }) => {
    if (geminiKey !== undefined) {
      const cleanG = geminiKey.trim();
      setSessionGeminiKey(cleanG);
      setHasGeminiKey(Boolean(cleanG));
    }
    if (groqKey !== undefined) {
      setSessionGroqKey(groqKey.trim());
    }
    if (providerPref) {
      setAiProviderPref(providerPref);
    }
    setChatNotice("Updated session AI model configuration (stored strictly in browser memory).");
  };

  const handleRunAiAgentWish = async (wishText, portalMode = "") => {
    const res = await apiFetch("/api/ai/agent", {
      method: "POST",
      body: JSON.stringify({
        message: wishText,
        profile: { ...browserState.profile, ...profileForm },
        jobs: (jobData.jobs || []).slice(0, 15),
        history: (messages || []).slice(-8).map((m) => ({ role: m.role, content: m.content })),
        boards: (browserState.companyBoards || []).filter((b) => b.enabled),
        portal_mode: portalMode || "",
        gemini_api_key: sessionGeminiKey,
        groq_api_key: sessionGroqKey,
        preferred_provider: aiProviderPref,
      }),
    });

    if (Array.isArray(res.actions?.add_jobs) && res.actions.add_jobs.length > 0 && user?.authProvider === "browser") {
      const incoming = normalizeAgentJobs(res.actions.add_jobs);
      const existingJobs = browserState.jobs || [];
      const keys = new Set(incoming.map((j) => (j.source_url || `${j.title}::${j.company}`).toLowerCase()));
      const kept = existingJobs.filter((j) => !keys.has((j.source_url || `${j.title}::${j.company}`).toLowerCase()));
      const next = { ...browserState, jobs: [...incoming, ...kept] };
      setBrowserState(next);
      syncFromBrowserState(next);
      setJobNotice(`Career AI Agents queued ${incoming.length} role(s) into Ready to send.`);
    }
    return res;
  };

  const handleTailorJob = async (job) => {
    return await apiFetch("/api/ai/tailor-job", {
      method: "POST",
      body: JSON.stringify({
        title: job.title || "Open Role",
        company: job.company || "Hiring Team",
        location: job.location || "India / Remote",
        source_url: job.source_url || "",
        snippet: job.details?.jd_snippet || job.notes || "",
        profile: { ...browserState.profile, ...profileForm },
      }),
    });
  };

  const handleSend = async (override, options = {}) => {
    const text = (override ?? input).trim();
    const portalMode = options?.portalMode || "";
    if (!text || sending) return;
    setSending(true);
    setInput("");
    setChatNotice("");
    try {
      if (user?.authProvider === "browser") {
        const userMsg = {
          id: `u-${Date.now()}`,
          role: "user",
          content: text,
          created_at: new Date().toISOString(),
        };
        let botReply = "";
        let traceText = "";
        let providerLabel = "Live Tool-Use Career Agents";
        let mergedJobs = browserState.jobs || [];
        let updatedBoards = browserState.companyBoards;
        let updatedProfile = browserState.profile;
        let updatedInterview = browserState.interviewSession;
        let updatedDeck = browserState.pitchDeck;
        let traceEntries = [];
        let portalKit = null;
        let updatedVault = browserState.applicationVault || {};
        let updatedAtsDraft = browserState.atsBuilderDraft || null;

        try {
          const localIntent = await executeWishCommand(text, {
            profile: { ...browserState.profile, ...profileForm },
            companyBoards: browserState.companyBoards,
          });
          if (localIntent.actions?.addBoard) updatedBoards = [localIntent.actions.addBoard, ...(updatedBoards || [])];
          if (localIntent.actions?.updateProfile) updatedProfile = { ...updatedProfile, ...localIntent.actions.updateProfile };
          if (localIntent.actions?.setInterviewSession) updatedInterview = localIntent.actions.setInterviewSession;
          if (localIntent.actions?.setPitchDeck) updatedDeck = localIntent.actions.setPitchDeck;

          const aiRes = await apiFetch("/api/ai/agent", {
            method: "POST",
            body: JSON.stringify({
              message: text,
              profile: { ...browserState.profile, ...profileForm },
              jobs: mergedJobs.slice(0, 15),
              history: (messages || []).slice(-8).map((m) => ({ role: m.role, content: m.content })),
              boards: (updatedBoards || []).filter((b) => b.enabled),
              portal_mode: portalMode || localIntent.actions?.portalMode || "",
              gemini_api_key: sessionGeminiKey,
              groq_api_key: sessionGroqKey,
              preferred_provider: aiProviderPref,
            }),
          });
          botReply = aiRes.reply || localIntent.summary;
          providerLabel = aiRes.provider || providerLabel;
          traceEntries = aiRes.tool_trace || localIntent.trace || [];
          traceText = traceEntries.map((t) => `[${t.agent}] ${t.summary || t.detail}`).join("\n");
          portalKit = aiRes.actions?.portal_kit || null;
          const builtPack = aiRes.actions?.built_profile ? aiRes.actions : null;
          if (builtPack) {
            const bp = builtPack.built_profile || {};
            updatedProfile = {
              ...updatedProfile,
              ...(bp.candidate_name && bp.candidate_name !== "Candidate" ? { candidate_name: bp.candidate_name } : {}),
              ...(bp.candidate_email ? { candidate_email: bp.candidate_email } : {}),
              ...(bp.target_role ? { target_role: bp.target_role } : {}),
              ...(bp.target_location ? { target_location: bp.target_location } : {}),
              ...(bp.skills_summary ? { skills_summary: bp.skills_summary } : {}),
              ...(bp.college ? { college: bp.college } : {}),
              ...(bp.resume_text ? { resume_text: bp.resume_text } : {}),
            };
            updatedVault = { ...updatedVault, ...(builtPack.application_vault || {}) };
            if (builtPack.ats_builder_draft) {
              updatedAtsDraft = builtPack.ats_builder_draft;
            }
            setProfileForm((prev) => ({ ...prev, ...updatedProfile }));
          }

          if (Array.isArray(aiRes.actions?.add_jobs) && aiRes.actions.add_jobs.length > 0) {
            const incoming = normalizeAgentJobs(aiRes.actions.add_jobs);
            const keys = new Set(incoming.map((j) => (j.source_url || `${j.title}::${j.company}`).toLowerCase()));
            const kept = mergedJobs.filter((j) => !keys.has((j.source_url || `${j.title}::${j.company}`).toLowerCase()));
            mergedJobs = [...incoming, ...kept];
            setChatNotice(`Queued ${incoming.length} live job card(s) into Job Pipeline -> Ready to send.`);
          }
        } catch {
          const fallbackRes = await executeWishCommand(text, {
            profile: { ...browserState.profile, ...profileForm },
            companyBoards: browserState.companyBoards,
          });
          botReply = fallbackRes.summary;
          traceEntries = fallbackRes.trace || [];
          traceText = traceEntries.map((t) => `[${t.agent}] ${t.detail}`).join("\n");
          providerLabel = "Offline Workspace Router";
        }

        const botMsg = {
          id: `a-${Date.now() + 1}`,
          role: "assistant",
          agent_name: providerLabel,
          content: botReply,
          thinking_trace: traceText,
          portal_kit: portalKit,
          created_at: new Date().toISOString(),
        };
        const nextState = {
          ...browserState,
          messages: [...(browserState.messages || []), userMsg, botMsg],
          jobs: mergedJobs,
          companyBoards: updatedBoards,
          profile: updatedProfile,
          applicationVault: updatedVault,
          atsBuilderDraft: updatedAtsDraft,
          interviewSession: updatedInterview,
          pitchDeck: updatedDeck,
          agentLogs: [
            { id: `log-${Date.now()}`, wish: text, summary: botReply.slice(0, 260), trace: traceEntries, created_at: new Date().toISOString() },
            ...(browserState.agentLogs || []).slice(0, 29),
          ],
        };
        setBrowserState(nextState);
        syncFromBrowserState(nextState);
        return;
      }
      if (user?.authProvider === "supabase" && activeConversationId) {
        await apiFetch("/api/cloud/chat", {
          method: "POST",
          body: JSON.stringify({
            conversation_id: activeConversationId,
            message: text,
            thinking_mode: thinkingMode,
            skill_slug: selectedSkill,
            portal_mode: portalMode,
            ...(sessionGeminiKey ? { gemini_api_key: sessionGeminiKey } : {}),
            ...(sessionGroqKey ? { groq_api_key: sessionGroqKey } : {}),
            preferred_provider: aiProviderPref,
          }),
        });
      } else {
        await apiFetch("/api/chat", {
          method: "POST",
          body: JSON.stringify({
            message: text,
            thinking_mode: thinkingMode,
            skill_slug: selectedSkill,
          }),
        });
      }
      await loadAll();
    } catch (err) {
      setChatNotice(err?.message || "Message failed.");
    } finally {
      setSending(false);
    }
  };

  const handleImportRun = async (runId) => {
    const imported = await apiFetch(`/api/jobs/import-run/${runId}`, { method: "POST" });
    setJobNotice(`Imported ${imported.imported_count || 0} pre-written Apply + Referral pair(s) into Ready to send.`);
    await loadAll();
    return imported;
  };

  // Durable India-Priority + Global Job & Referral Hunter execution
  const handleRunGlobalJobHunter = async () => {
    const skillsList = (profileForm.skills_summary || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const followedList = (profileForm.followed_companies || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      target_role: profileForm.target_role || "Any Role",
      target_location: profileForm.target_location || "India & Worldwide / Remote",
      india_priority: profileForm.india_priority !== false,
      followed_companies: followedList,
      college: profileForm.college || "",
      candidate_name: profileForm.candidate_name || user?.name || "Candidate",
      candidate_email: profileForm.candidate_email || user?.email || "",
      skills: skillsList,
    };

    if (user?.authProvider === "browser") {
      const enabledBoards = (browserState.companyBoards || [])
        .filter((b) => b.enabled)
        .map((b) => ({
          company: b.company,
          provider: b.provider,
          slug: b.slug,
          region: b.region,
        }));

      setActiveRunSnapshot({
        run: {
          id: `hunt-${Date.now().toString(36)}`,
          status: "running",
          objective: `Live ATS + Public Feed Hunt for ${payload.target_role}`,
        },
        steps: [
          { step_key: "ats_company_boards", status: "running" },
          { step_key: "public_job_feeds", status: "running" },
          { step_key: "referrers_and_drafts", status: "pending" },
        ],
        progress_percent: 35,
      });

      try {
        const res = await apiFetch("/api/jobs/public-hunt", {
          method: "POST",
          body: JSON.stringify({
            ...payload,
            resume_text: profileForm.resume_text || browserState.profile?.resume_text || "",
            boards: enabledBoards,
            include_public_feeds: true,
            max_jobs: 24,
          }),
        });

        const incoming = (res.jobs || []).map((j) => {
          const jd = j.details && typeof j.details === "object" ? j.details : {};
          const refLeads = Array.isArray(jd.referral_leads || j.referral_leads)
            ? (jd.referral_leads || j.referral_leads)
            : [];
          const refDrafts = Array.isArray(jd.referral_drafts || j.referral_drafts)
            ? (jd.referral_drafts || j.referral_drafts)
            : [];
          const appEmail = jd.application_email || j.application_email || null;
          const postedTs = Number(j.posted_ts || jd.posted_ts || 0);
          return {
            id: j.id || `job-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            title: j.title,
            company: j.company,
            location: j.location || "India / Remote",
            source: j.source || jd.source || "ATS Portal",
            source_url: j.source_url || "",
            status: "ready_to_send",
            match_score: j.match_score || 80,
            matched_skills: Array.isArray(j.matched_skills || jd.matched_skills) ? (j.matched_skills || jd.matched_skills) : [],
            posted_at: j.posted_at || jd.posted_at || "",
            posted_ts: postedTs,
            freshness_label: j.freshness_label || jd.freshness_label || "",
            notes: j.notes || j.snippet || "",
            created_at: new Date().toISOString(),
            details: {
              source: j.source || jd.source || "ATS Portal",
              matched_skills: Array.isArray(j.matched_skills || jd.matched_skills) ? (j.matched_skills || jd.matched_skills) : [],
              reasons: Array.isArray(j.reasons || jd.reasons) ? (j.reasons || jd.reasons) : [],
              posted_at: j.posted_at || jd.posted_at || "",
              posted_ts: postedTs,
              freshness_label: j.freshness_label || jd.freshness_label || "",
              india_match: Boolean(j.india_match ?? jd.india_match),
              application_email: appEmail,
              referral_leads: refLeads,
              referral_drafts: refDrafts,
              referral_draft: jd.referral_draft || j.referral_draft || refDrafts[0] || null,
            },
          };
        });

        const existingJobs = browserState.jobs || [];
        const incomingKeys = new Set(
          incoming.map((j) => (j.source_url || `${j.title}::${j.company}`).toLowerCase())
        );
        const keptOld = existingJobs.filter(
          (j) => !incomingKeys.has((j.source_url || `${j.title}::${j.company}`).toLowerCase())
        );
        const mergedJobs = [...incoming, ...keptOld];

        const next = {
          ...browserState,
          profile: { ...browserState.profile, ...profileForm },
          jobs: mergedJobs,
        };
        setBrowserState(next);
        syncFromBrowserState(next);

        setActiveRunSnapshot({
          run: {
            id: `hunt-${Date.now().toString(36)}`,
            status: "waiting_approval",
            objective: `Live ATS + Public Feed Hunt (${incoming.length} roles queued)`,
          },
          steps: [
            { step_key: "ats_company_boards", status: "succeeded" },
            { step_key: "public_job_feeds", status: "succeeded" },
            { step_key: "referrers_and_drafts", status: "waiting_approval" },
          ],
          progress_percent: 100,
        });

        const sourceList = (res.sources_scanned || []).slice(0, 5).join(", ");
        setJobNotice(
          incoming.length > 0
            ? `Discovered ${incoming.length} live opening(s)${sourceList ? ` from ${sourceList}` : ""} — Apply + Referral drafts queued in Ready to send.`
            : "No matching roles returned by selected boards right now. Try broadening your Target Role or enabling more boards in Command OS."
        );
        return res;
      } catch (err) {
        setActiveRunSnapshot({
          run: { id: "hunt-err", status: "failed", objective: "Live job hunt failed" },
          steps: [{ step_key: "ats_company_boards", status: "failed" }],
          progress_percent: 100,
        });
        setJobNotice(err?.message || "Live job search failed. Please retry in a moment.");
        throw err;
      }
    }

    if (user?.authProvider === "supabase") {
      const snapshot = await apiFetch("/api/jobs/execute", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setActiveRunSnapshot(snapshot);
      const runId = snapshot.run?.id;
      setJobNotice(`Started durable Job + Referral hunt (${runId?.slice(0, 8)}).`);
      let latest = snapshot;
      for (let i = 0; i < 45 && runId; i += 1) {
        const st = latest?.run?.status;
        if (st && !["queued", "running"].includes(st)) break;
        await new Promise((r) => setTimeout(r, 1000));
        latest = await apiFetch(`/api/agents/runs/${runId}`);
        setActiveRunSnapshot(latest);
      }
      if (runId && ["waiting_approval", "completed", "partial"].includes(latest?.run?.status)) {
        await handleImportRun(runId);
      } else {
        await loadAll();
      }
      return latest;
    }

    const localRes = await apiFetch("/api/jobs/local-execute", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const stepsList = Object.entries(localRes.steps || {}).map(([stepKey, st]) => ({
      step_key: stepKey,
      status: st.status === "completed" ? "succeeded" : st.status,
    }));
    const doneSteps = stepsList.filter((s) => s.status === "succeeded").length;
    setActiveRunSnapshot({
      run: { id: "local-run", status: localRes.status || "waiting_approval", objective: localRes.objective },
      steps: stepsList,
      progress_percent: stepsList.length ? Math.round((100 * doneSteps) / stepsList.length) : 100,
    });
    setJobNotice(
      `Discovered & prepared ${localRes.imported_count || (localRes.drafts || []).length} Apply + Referral pair(s) into Ready to send.`
    );
    await loadAll();
    return localRes;
  };

  const handleCancelRun = async (runId) => {
    const snapshot = await apiFetch(`/api/agents/runs/${runId}/cancel`, { method: "POST" });
    setActiveRunSnapshot(snapshot);
    await loadAll();
    return snapshot;
  };

  const handleRecoverRun = async (runId, approvedSteps = []) => {
    const snapshot = await apiFetch(`/api/agents/runs/${runId}/recover`, {
      method: "POST",
      body: JSON.stringify({ approved_steps: approvedSteps }),
    });
    setActiveRunSnapshot(snapshot);
    await loadAll();
    return snapshot;
  };

  const handleLlmModeChange = async (nextMode) => {
    setLlmMode(nextMode);
    if (user?.authProvider === "supabase") {
      setChatNotice(`Cloud chat router set to ${nextMode === "gemini" ? "Gemini API" : "Cloud Context"} for this session.`);
      return;
    }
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
    if (user?.authProvider === "supabase") {
      setSessionGeminiKey(trimmed);
      setLlmMode("gemini");
      setHasGeminiKey(true);
      setChatNotice("Gemini API key active in browser memory for this session only.");
      return;
    }
    await apiFetch("/api/settings/llm", {
      method: "POST",
      body: JSON.stringify({ llm_mode: llmMode, gemini_api_key: trimmed }),
    });
    setHasGeminiKey(true);
    setChatNotice("Gemini API key saved.");
    await loadAll();
  };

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
    if (user?.authProvider === "browser") {
      const item = {
        id: `know-${Date.now()}`,
        title: payload.title,
        summary: payload.content,
        content_text: payload.content,
        source_type: payload.source_type || "note",
        created_at: new Date().toISOString(),
      };
      const next = { ...browserState, knowledge: [item, ...(browserState.knowledge || [])] };
      setBrowserState(next);
      syncFromBrowserState(next);
      setChatNotice(`Saved '${item.title}' in your browser knowledge base.`);
      return { knowledge: item };
    }
    if (user?.authProvider === "supabase") {
      const res = await apiFetch("/api/cloud/knowledge", {
        method: "POST",
        body: JSON.stringify({
          title: payload.title,
          content_text: payload.content,
          source_type: payload.source_type || "user",
          source_ref: payload.source_ref || null,
        }),
      });
      setChatNotice(`Saved '${res.knowledge?.title || payload.title}' to cloud knowledge.`);
      await loadAll();
      return res;
    }
    const res = await apiFetch("/api/knowledge/learn", { method: "POST", body: JSON.stringify(payload) });
    const skillNote = res.skill ? ` + forged skill '${res.skill.name}'` : "";
    setChatNotice(`Learned '${res.knowledge?.title || payload.title}'${skillNote}.`);
    await loadAll();
    return res;
  };

  const handleDeleteKnowledge = async (id) => {
    if (user?.authProvider === "browser") {
      const next = { ...browserState, knowledge: (browserState.knowledge || []).filter((k) => k.id !== id) };
      setBrowserState(next);
      syncFromBrowserState(next);
      return;
    }
    const endpoint = user?.authProvider === "supabase" ? `/api/cloud/knowledge/${id}` : `/api/knowledge/${id}`;
    await apiFetch(endpoint, { method: "DELETE" });
    await loadAll();
  };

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

  const handleWebSearch = async (query) => {
    if (!query.trim() || browsing) return;
    setBrowsing(true);
    setBrowserNotice("");
    try {
      const endpoint = user?.authProvider === "browser" ? "/api/ai/search" : "/api/browser/search";
      const res = await apiFetch(endpoint, {
        method: "POST",
        body: JSON.stringify({ query: query.trim(), max_results: 6 }),
      });
      setSearchResults(res);
      setBrowserNotice(`Found ${(res.results || []).length} live web result(s) for "${query.trim()}".`);
      await loadAll();
    } catch (err) {
      setBrowserNotice(err?.message || "Web search failed.");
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
      const endpoint = user?.authProvider === "browser" ? "/api/ai/browse" : "/api/browser/browse";
      const res = await apiFetch(endpoint, { method: "POST", body: JSON.stringify({ url: target }) });
      const normalized = {
        ...res,
        url: res.url || res.final_url || target,
        summary: res.summary || res.cleanText || "",
      };
      setBrowseResult(normalized);
      const init = {};
      (normalized.fields || []).forEach((f) => {
        init[f.selector] = "";
      });
      setFormValues(init);
      setBrowserNotice(`Loaded ${normalized.page_title} · ${(normalized.fields || []).length} form field(s) detected.`);
      await loadAll();
    } catch (err) {
      setBrowserNotice(err?.message || "Could not load this URL.");
    } finally {
      setBrowsing(false);
    }
  };

  const handleAskPage = async (question) => {
    if (!browseResult || !question.trim() || askingPage) return;
    setAskingPage(true);
    try {
      if (user?.authProvider === "browser") {
        const res = await apiFetch("/api/ai/agent", {
          method: "POST",
          body: JSON.stringify({
            message: `Answer this question using the loaded webpage (${browseResult.url} — ${browseResult.page_title}): ${question.trim()}\nDetected Form Fields (${(browseResult.fields || []).length}): ${(browseResult.fields || []).map((f) => `${f.label || f.name || f.selector} [${f.type || f.tag || "text"}]`).join(", ") || "None"}\n\nWebpage content:\n${(browseResult.summary || browseResult.cleanText || "").slice(0, 5000)}`,
            profile: { ...browserState.profile, ...profileForm },
            jobs: (jobData.jobs || []).slice(0, 10),
            gemini_api_key: sessionGeminiKey,
            groq_api_key: sessionGroqKey,
            preferred_provider: aiProviderPref,
          }),
        });
        setPageAnswer({ answer: res.reply, provider: res.provider });
        return;
      }
      const res = await apiFetch("/api/browser/ask", {
        method: "POST",
        body: JSON.stringify({
          url: browseResult.url,
          question: question.trim(),
          page_text: browseResult.summary || "",
        }),
      });
      setPageAnswer(res);
    } catch (err) {
      setBrowserNotice(err?.message || "Page Copilot query failed.");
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
      else if (k.includes("city") || k.includes("location")) next[f.selector] = prof.target_location || "Any location";
      else if (k.includes("note") || k.includes("comment")) next[f.selector] = `Available ${prof.availability || "immediately"}.`;
    });
    setFormValues(next);
    setBrowserNotice("Matched your global profile into the form fields.");
  };

  const handleFillForm = async (submit) => {
    if (!browseResult || filling) return;
    if (user?.authProvider === "browser") {
      if (submit && !confirmL3) {
        setBrowserNotice("Enable Level 3 confirmation checkbox before submitting forms.");
        return;
      }
      const filledCount = Object.values(formValues).filter((v) => String(v || "").trim()).length;
      setBrowserNotice(
        `Matched ${filledCount} non-password field(s) in preview. Open ${browseResult.url} directly and use the 1-Click Bookmarklet in Command OS -> Auto-Fill to fill & submit under your session.`
      );
      return;
    }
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
    } catch (err) {
      setBrowserNotice(err?.message || "Form action failed.");
    } finally {
      setFilling(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      if (user?.authProvider === "browser") {
        const next = { ...browserState, profile: { ...browserState.profile, ...profileForm } };
        setBrowserState(next);
        syncFromBrowserState(next);
        setJobNotice("Profile saved in your browser (zero cost, instant).");
        return;
      }
      if (user?.authProvider === "supabase") {
        await apiFetch("/api/cloud/profile", {
          method: "PUT",
          body: JSON.stringify({
            display_name: profileForm.candidate_name,
            profile_json: profileForm,
          }),
        });
        setJobNotice("Profile saved to Supabase cloud.");
      } else {
        await apiFetch("/api/jobs/profile", { method: "PUT", body: JSON.stringify(profileForm) });
        setJobNotice("Profile saved—matches and Hidden Radar updated.");
      }
      await loadAll();
    } catch (err) {
      setApiError(err?.message || "Failed to save profile.");
    }
  };

  const handleAddJob = async (e) => {
    e.preventDefault();
    if (!jobForm.company.trim() || !jobForm.title.trim()) return;
    try {
      if (user?.authProvider === "browser") {
        const { score, matchedSkills } = scoreJobMatch(
          `${jobForm.title} ${jobForm.company} ${jobForm.notes}`,
          browserState.profile
        );
        const newJob = {
          id: `job-${Date.now()}`,
          title: jobForm.title.trim(),
          company: jobForm.company.trim(),
          location: jobForm.location || "India / Remote",
          source: jobForm.source || "Manual Entry",
          sponsorship_note: jobForm.sponsorship_note || "",
          notes: jobForm.notes || "",
          status: "ready_to_send",
          match_score: score,
          matched_skills: matchedSkills,
          created_at: new Date().toISOString(),
        };
        newJob.details = {
          application_email: buildApplicationDraft(newJob, browserState.profile),
          referral_draft: buildReferralDraft(newJob, browserState.profile),
        };
        const next = { ...browserState, jobs: [newJob, ...(browserState.jobs || [])] };
        setBrowserState(next);
        syncFromBrowserState(next);
        setJobNotice(`Added ${newJob.title} at ${newJob.company} (${score}% match) with Apply + Referral drafts.`);
        setJobForm((p) => ({ ...p, title: "", company: "", notes: "" }));
        return;
      }
      if (user?.authProvider === "supabase") {
        const res = await apiFetch("/api/cloud/jobs", {
          method: "POST",
          body: JSON.stringify({
            title: jobForm.title,
            company: jobForm.company,
            location: jobForm.location || "India / Remote",
            status: "saved",
            details: { source: jobForm.source, notes: jobForm.notes, sponsorship_note: jobForm.sponsorship_note },
          }),
        });
        setJobNotice(`Saved ${res.job.title} at ${res.job.company} to cloud.`);
        setJobForm((p) => ({ ...p, title: "", company: "", notes: "" }));
      } else {
        const res = await apiFetch("/api/jobs", { method: "POST", body: JSON.stringify(jobForm) });
        if (res.duplicate) setJobNotice("This role is already in your drop.");
        else {
          setJobNotice(`Added ${res.job.title} at ${res.job.company} (${res.job.match_score}% match).`);
          setJobForm((p) => ({ ...p, title: "", company: "", notes: "" }));
        }
      }
      await loadAll();
    } catch (err) {
      setApiError(err?.message || "Failed to add job.");
    }
  };

  const handleJobStatus = async (jobId, status) => {
    try {
      if (user?.authProvider === "browser") {
        const next = {
          ...browserState,
          jobs: (browserState.jobs || []).map((j) => (j.id === jobId ? { ...j, status } : j)),
        };
        setBrowserState(next);
        syncFromBrowserState(next);
        return;
      }
      const endpoint = user?.authProvider === "supabase" ? `/api/cloud/jobs/${jobId}` : `/api/jobs/${jobId}`;
      await apiFetch(endpoint, { method: "PATCH", body: JSON.stringify({ status }) });
      await loadAll();
    } catch (err) {
      setApiError(err?.message || "Failed to update job status.");
    }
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
    try {
      if (user?.authProvider === "browser") {
        const next = {
          ...browserState,
          referrals: (browserState.referrals || []).map((r) => (r.id === refId ? { ...r, status } : r)),
        };
        setBrowserState(next);
        syncFromBrowserState(next);
        return;
      }
      await apiFetch(`/api/jobs/referrals/${refId}`, { method: "PATCH", body: JSON.stringify({ status }) });
      await loadAll();
    } catch (err) {
      setApiError(err?.message || "Failed to update referral status.");
    }
  };

  const openMailtoDraft = (to, subject, body) => {
    const href = `mailto:${encodeURIComponent(to || "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.open(href, "_blank");
  };

  const openRadarQuery = (q) => {
    const base = ["https", "://", "www.google.com/search?tbs=qdr:w&q="].join("");
    window.open(base + encodeURIComponent(q), "_blank", "noopener,noreferrer");
  };

  const handleBuildDraftPair = async (job, findReferrers = true) => {
    try {
      if (user?.authProvider === "browser") {
        const appEmail = buildApplicationDraft(job, browserState.profile);
        const refDraft = buildReferralDraft(job, browserState.profile);
        const updatedDetails = {
          ...(job.details || {}),
          application_email: appEmail,
          referral_draft: refDraft,
          referral_drafts: [refDraft],
        };
        const next = {
          ...browserState,
          jobs: (browserState.jobs || []).map((j) =>
            j.id === job.id ? { ...j, status: "ready_to_send", details: updatedDetails } : j
          ),
        };
        setBrowserState(next);
        syncFromBrowserState(next);
        setJobNotice(`Prepared Apply + Referral pair for ${job.title} at ${job.company}.`);
        return { application_email: appEmail, referral_drafts: [refDraft] };
      }
      const res = await apiFetch("/api/jobs/draft-pair", {
        method: "POST",
        body: JSON.stringify({
          title: job.title,
          company: job.company,
          location: job.location || "India / Remote",
          source_url: job.source_url || "",
          snippet: job.details?.jd_snippet || job.notes || "",
          candidate_name: profileForm.candidate_name || user?.name || "",
          candidate_email: profileForm.candidate_email || user?.email || "",
          skills: (profileForm.skills_summary || "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          college: profileForm.college || "",
          find_referrers: findReferrers,
        }),
      });
      const updatedDetails = {
        ...(job.details || {}),
        application_email: res.application_email,
        referral_leads: res.referral_leads,
        referral_drafts: res.referral_drafts,
      };
      if (user?.authProvider === "supabase") {
        await apiFetch(`/api/cloud/jobs/${job.id}`, {
          method: "PATCH",
          body: JSON.stringify({ status: "ready_to_send", details: updatedDetails }),
        });
      } else {
        await apiFetch("/api/jobs/local-save-pair", {
          method: "POST",
          body: JSON.stringify({ job_id: Number(job.id), details: updatedDetails }),
        });
      }
      setJobNotice(`Prepared resume-grounded Apply + Referral pair for ${job.title} at ${job.company}.`);
      await loadAll();
      return res;
    } catch (err) {
      setApiError(err?.message || "Could not prepare Apply + Referral pair.");
      return null;
    }
  };

  const handleReadySendEmail = async (payload) => {
    try {
      if (user?.authProvider === "browser") {
        const hasCreds = Boolean(
          payload.gmail_access_token?.trim() || (payload.smtp_email?.trim() && payload.smtp_password?.trim())
        );
        const res = await apiFetch("/api/jobs/public-send", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        const targetJob = (browserState.jobs || []).find((j) => j.id === payload.job_id);
        let nextReferrals = browserState.referrals || [];
        if (payload.kind === "referral" && targetJob) {
          const refEntry = {
            id: `ref-${Date.now()}`,
            company: targetJob.company,
            role_title: targetJob.title,
            referrer_name: payload.referrer_name || `${targetJob.company} Insider`,
            status: res.sent ? "sent" : "drafted",
            created_at: new Date().toISOString(),
          };
          nextReferrals = [refEntry, ...nextReferrals];
        }
        if (!hasCreds && !payload.to_email?.trim() && payload.kind === "application") {
          navigator.clipboard?.writeText(payload.body || "");
        }
        if (payload.job_id) {
          const nextStatus = payload.kind === "referral" ? "referral_sent" : "applied";
          const nextState = {
            ...browserState,
            referrals: nextReferrals,
            jobs: (browserState.jobs || []).map((j) => (j.id === payload.job_id ? { ...j, status: nextStatus } : j)),
          };
          setBrowserState(nextState);
          syncFromBrowserState(nextState);
        }
        setJobNotice(
          res.sent
            ? `Sent (${res.status}) directly to ${res.to_email}.`
            : payload.kind === "referral" && !payload.to_email?.trim()
            ? "Referral note copied — send to your selected insider on LinkedIn."
            : res.detail || "Opened Gmail compose with your tailored draft."
        );
        return res;
      }
      const res = await apiFetch("/api/jobs/ready-send", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setJobNotice(
        res.sent
          ? `Sent (${res.status}) to ${res.to_email}.`
          : res.detail || "Opened compose link / copied outreach note."
      );
      await loadAll();
      return res;
    } catch (err) {
      setApiError(err?.message || "Failed to send email.");
      return null;
    }
  };

  const handleAddMemory = async (payload) => {
    try {
      if (user?.authProvider === "browser") {
        const item = {
          id: `mem-${Date.now()}`,
          category: payload.category || "career",
          key_name: payload.key_name,
          value: payload.value,
          updated_at: new Date().toISOString(),
        };
        const next = { ...browserState, memories: [item, ...(browserState.memories || [])] };
        setBrowserState(next);
        syncFromBrowserState(next);
        return;
      }
      if (user?.authProvider === "supabase") {
        await apiFetch("/api/cloud/memory", {
          method: "POST",
          body: JSON.stringify({
            category: payload.category || "general",
            memory_key: payload.key_name,
            memory_value: payload.value,
          }),
        });
      } else {
        await apiFetch("/api/memory", { method: "POST", body: JSON.stringify(payload) });
      }
      await loadAll();
    } catch (err) {
      setApiError(err?.message || "Failed to save memory.");
    }
  };

  const handleDeleteMemory = async (id) => {
    try {
      if (user?.authProvider === "browser") {
        const next = { ...browserState, memories: (browserState.memories || []).filter((m) => m.id !== id) };
        setBrowserState(next);
        syncFromBrowserState(next);
        return;
      }
      const endpoint = user?.authProvider === "supabase" ? `/api/cloud/memory/${id}` : `/api/memory/${id}`;
      await apiFetch(endpoint, { method: "DELETE" });
      await loadAll();
    } catch (err) {
      setApiError(err?.message || "Failed to delete memory.");
    }
  };

  const handleFileUpload = async (file, markResume, target = "files") => {
    if (!file) return;
    try {
      const parseViaBackendOrBrowser = async () => {
        try {
          const pfd = new FormData();
          pfd.append("file", file);
          const parsedRes = await apiFetch("/api/jobs/parse-resume", { method: "POST", body: pfd });
          return {
            extracted: parsedRes.extracted_text || "",
            parsed: parsedRes.parsed || {},
            usedBackend: true,
          };
        } catch {
          const extracted = await extractBrowserFileText(file);
          return {
            extracted,
            parsed: extractProfileFieldsFromText(extracted),
            usedBackend: false,
          };
        }
      };

      const mergeResumeFields = (prevState, parsed, extracted, fileName) => {
        const currentProfile = prevState.profile || {};
        const currentVault = prevState.applicationVault || {};
        const existingSkills = (currentProfile.skills_summary || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        const parsedSkills = Array.isArray(parsed.skills) && parsed.skills.length
          ? parsed.skills
          : extractSkillsFromText(extracted);
        const mergedSkills = Array.from(new Set([...existingSkills, ...parsedSkills])).join(", ");

        const nextProfile = {
          ...currentProfile,
          resume_filename: fileName,
          resume_text: extracted,
          skills_summary: mergedSkills || currentProfile.skills_summary || "",
          candidate_name:
            !currentProfile.candidate_name || currentProfile.candidate_name === "Guest Builder"
              ? parsed.candidate_name || currentProfile.candidate_name
              : currentProfile.candidate_name,
          candidate_email: currentProfile.candidate_email || parsed.candidate_email || "",
          college: currentProfile.college || parsed.college || "",
        };

        const vaultKeys = [
          "phone",
          "linkedin_url",
          "github_url",
          "portfolio_url",
          "degree",
          "graduation_year",
          "years_experience",
          "cover_pitch",
        ];
        const nextVault = { ...currentVault };
        let autoFilledCount = 0;
        for (const k of vaultKeys) {
          if (!nextVault[k] && parsed[k]) {
            nextVault[k] = parsed[k];
            autoFilledCount += 1;
          }
        }
        if (parsed.candidate_name && (!currentProfile.candidate_name || currentProfile.candidate_name === "Guest Builder")) {
          autoFilledCount += 1;
        }
        if (parsed.candidate_email && !currentProfile.candidate_email) autoFilledCount += 1;
        if (parsed.college && !currentProfile.college) autoFilledCount += 1;

        return { nextProfile, nextVault, detectedSkills: parsedSkills, autoFilledCount };
      };

      if (user?.authProvider === "browser") {
        const { extracted, parsed } = await parseViaBackendOrBrowser();
        const doc = {
          id: `doc-${Date.now()}`,
          filename: file.name,
          doc_type: markResume ? "resume" : "context",
          is_resume: Boolean(markResume),
          size_bytes: file.size,
          extracted_preview: (extracted || "").slice(0, 400),
          created_at: new Date().toISOString(),
        };
        let nextProfile = { ...browserState.profile, ...profileForm };
        let nextVault = { ...(browserState.applicationVault || {}) };
        if (markResume) {
          const merged = mergeResumeFields(
            { ...browserState, profile: { ...browserState.profile, ...profileForm } },
            parsed,
            extracted,
            file.name
          );
          nextProfile = merged.nextProfile;
          nextVault = merged.nextVault;
          const next = {
            ...browserState,
            documents: [doc, ...(browserState.documents || [])],
            profile: nextProfile,
            applicationVault: nextVault,
          };
          setBrowserState(next);
          syncFromBrowserState(next);
          const msg = `Parsed '${file.name}' (${merged.detectedSkills.length} skills, ${merged.autoFilledCount} Auto-Fill Vault field(s) populated).`;
          if (target === "chat") setChatNotice(msg);
          else if (target === "autofill") setJobNotice(msg);
          else {
            setFileNotice(msg);
            setJobNotice(msg);
          }
        } else {
          const next = { ...browserState, documents: [doc, ...(browserState.documents || [])] };
          setBrowserState(next);
          syncFromBrowserState(next);
          const msg = `Parsed '${file.name}' in browser.`;
          if (target === "chat") setChatNotice(msg);
          else setFileNotice(msg);
        }
        return { extracted, parsed, filename: file.name, doc, nextProfile, nextVault };
      }

      const fd = new FormData();
      fd.append("file", file);
      fd.append("doc_type", markResume ? "resume" : "context");
      fd.append("is_resume", markResume ? "true" : "false");
      const endpoint = user?.authProvider === "supabase" ? "/api/cloud/files/upload" : "/api/files/upload";
      const res = await apiFetch(endpoint, { method: "POST", body: fd });
      let msg = `Uploaded '${res.document.filename}'.`;
      let parsedReturn = { extracted: "", parsed: {}, filename: file.name };
      if (markResume) {
        const { extracted, parsed } = await parseViaBackendOrBrowser();
        const finalText = extracted || res.document?.extracted_text || res.document?.extracted_preview || "";
        parsedReturn = { extracted: finalText, parsed, filename: file.name };
        const { nextProfile, nextVault, detectedSkills, autoFilledCount } = mergeResumeFields(
          { ...browserState, profile: { ...browserState.profile, ...profileForm } },
          parsed,
          finalText,
          file.name
        );
        if (user?.authProvider === "supabase") {
          try {
            await apiFetch("/api/cloud/profile", {
              method: "PUT",
              body: JSON.stringify({
                display_name: nextProfile.candidate_name || user?.name || "",
                profile_json: {
                  candidate_email: nextProfile.candidate_email || "",
                  target_role: nextProfile.target_role || "Any Role",
                  target_location: nextProfile.target_location || "India & Worldwide / Remote",
                  india_priority: nextProfile.india_priority !== false,
                  followed_companies: nextProfile.followed_companies || "",
                  college: nextProfile.college || "",
                  skills_summary: nextProfile.skills_summary || "",
                  work_authorization: nextProfile.work_authorization || "",
                  availability: nextProfile.availability || "Immediate",
                },
              }),
            });
          } catch {
            // Non-fatal: still apply locally for this session
          }
        }
        await loadAll();
        setProfileForm((prev) => ({ ...prev, ...nextProfile }));
        setBrowserState((prev) => ({ ...prev, profile: nextProfile, applicationVault: nextVault }));
        msg = `Uploaded '${res.document.filename}' (${detectedSkills.length} skills, ${autoFilledCount} Auto-Fill Vault field(s) populated).`;
      } else {
        await loadAll();
      }
      if (target === "chat") setChatNotice(msg);
      else if (target === "autofill") setJobNotice(msg);
      else {
        setFileNotice(msg);
        if (markResume) setJobNotice(msg);
      }
      return parsedReturn;
    } catch (err) {
      setApiError(err?.message || "File upload failed.");
      return null;
    }
  };

  const handleDeleteDoc = async (id) => {
    try {
      if (user?.authProvider === "browser") {
        const next = { ...browserState, documents: (browserState.documents || []).filter((d) => d.id !== id) };
        setBrowserState(next);
        syncFromBrowserState(next);
        return;
      }
      const endpoint = user?.authProvider === "supabase" ? `/api/cloud/files/${id}` : `/api/files/${id}`;
      await apiFetch(endpoint, { method: "DELETE" });
      await loadAll();
    } catch (err) {
      setApiError(err?.message || "Failed to delete file.");
    }
  };

  // Multi-Agent Command OS callbacks (work in Browser, Local, and Cloud modes)
  const handleAddBoard = (board) => {
    setBrowserState((prev) => ({ ...prev, companyBoards: [board, ...(prev.companyBoards || [])] }));
    setJobNotice(`Added ${board.company} (${board.provider}) to your career board catalog.`);
  };

  const handleToggleBoard = (boardId) => {
    setBrowserState((prev) => ({
      ...prev,
      companyBoards: (prev.companyBoards || []).map((b) => (b.id === boardId ? { ...b, enabled: !b.enabled } : b)),
    }));
  };

  const handleRemoveBoard = (boardId) => {
    setBrowserState((prev) => ({
      ...prev,
      companyBoards: (prev.companyBoards || []).filter((b) => b.id !== boardId),
    }));
  };

  const handleAddParsedJob = async (parsedJob) => {
    if (user?.authProvider === "browser") {
      const next = { ...browserState, jobs: [parsedJob, ...(browserState.jobs || [])] };
      setBrowserState(next);
      syncFromBrowserState(next);
      setJobNotice(`Saved parsed opportunity: ${parsedJob.title} at ${parsedJob.company} (${parsedJob.match_score}% match).`);
      return;
    }
    try {
      if (user?.authProvider === "supabase") {
        await apiFetch("/api/cloud/jobs", {
          method: "POST",
          body: JSON.stringify({
            title: parsedJob.title,
            company: parsedJob.company,
            location: parsedJob.location,
            status: "ready_to_send",
            details: parsedJob.details || {},
          }),
        });
      } else {
        await apiFetch("/api/jobs", {
          method: "POST",
          body: JSON.stringify({
            title: parsedJob.title,
            company: parsedJob.company,
            location: parsedJob.location,
            source: parsedJob.source,
            notes: parsedJob.notes,
          }),
        });
      }
      setJobNotice(`Saved parsed opportunity: ${parsedJob.title} at ${parsedJob.company}.`);
      await loadAll();
    } catch (err) {
      setApiError(err?.message || "Could not save parsed job.");
    }
  };

  const handleUpdateProfileFields = (fields) => {
    setProfileForm((prev) => ({ ...prev, ...fields }));
    setBrowserState((prev) => ({ ...prev, profile: { ...prev.profile, ...fields } }));
  };

  const handleSetInterviewSession = (session) => {
    setBrowserState((prev) => ({ ...prev, interviewSession: session }));
  };

  const handleSetPitchDeck = (deck) => {
    setBrowserState((prev) => ({ ...prev, pitchDeck: deck }));
  };

  const handleAppendAgentLog = (entry) => {
    setBrowserState((prev) => ({ ...prev, agentLogs: [entry, ...(prev.agentLogs || []).slice(0, 29)] }));
  };

  const handleUpdateVault = (fields) => {
    setBrowserState((prev) => ({
      ...prev,
      applicationVault: { ...(prev.applicationVault || {}), ...fields },
    }));
  };

  const handleTogglePortalSession = (portalId) => {
    setBrowserState((prev) => {
      const existing = prev.portalSessions?.[portalId];
      const nextConfirmed = !existing?.confirmed;
      return {
        ...prev,
        portalSessions: {
          ...(prev.portalSessions || {}),
          [portalId]: {
            confirmed: nextConfirmed,
            confirmed_at: nextConfirmed ? new Date().toISOString() : null,
          },
        },
      };
    });
  };

  const handleExportBackup = () => {
    exportWorkspaceJson({ ...browserState, profile: profileForm, jobs: jobData.jobs || browserState.jobs });
    setJobNotice("Exported full workspace JSON backup.");
  };

  const handleConnectOrganization = async ({ organization, career_url = "" }) => {
    const res = await apiFetch("/api/ai/connect-organization", {
      method: "POST",
      body: JSON.stringify({
        organization,
        career_url,
        target_role: profileForm.target_role || "Software Engineer",
        target_location: profileForm.target_location || "India & Remote",
        profile: { ...browserState.profile, ...profileForm },
        max_results: 6,
      }),
    });

    const orgRecord = {
      organization: res.organization,
      resolved_provider: res.resolved_provider,
      resolved_slug: res.resolved_slug,
      career_portal_url: res.career_portal_url,
      live_jobs_count: res.live_jobs_count || 0,
      portal_links: res.portal_links || {},
      portal_kits: res.portal_kits || {},
      summary: res.summary,
      connected_at: new Date().toISOString(),
    };

    const incoming = normalizeAgentJobs(res.jobs || []);
    const existingJobs = browserState.jobs || [];
    const keys = new Set(incoming.map((j) => (j.source_url || `${j.title}::${j.company}`).toLowerCase()));
    const mergedJobs = [...incoming, ...existingJobs.filter((j) => !keys.has((j.source_url || `${j.title}::${j.company}`).toLowerCase()))];

    let updatedBoards = browserState.companyBoards || [];
    if (["greenhouse", "lever"].includes(res.resolved_provider) && res.resolved_slug) {
      const exists = updatedBoards.some(
        (b) => b.provider === res.resolved_provider && b.slug.toLowerCase() === res.resolved_slug.toLowerCase()
      );
      if (!exists) {
        updatedBoards = [
          {
            id: `${res.resolved_provider}-${res.resolved_slug}-${Date.now()}`,
            company: res.organization,
            provider: res.resolved_provider,
            slug: res.resolved_slug,
            region: "Connected Org",
            enabled: true,
          },
          ...updatedBoards,
        ];
      }
    }

    const milestone = {
      id: `mem-org-${Date.now()}`,
      category: "organization",
      key_name: `Connected ${res.organization}`,
      value: `${res.live_jobs_count || 0} live role(s) & ${Object.keys(res.portal_links || {}).length} portal links (${res.resolved_provider})`,
      updated_at: new Date().toISOString(),
    };

    const nextOrgs = [
      orgRecord,
      ...(browserState.connectedOrganizations || []).filter(
        (o) => o.organization.toLowerCase() !== res.organization.toLowerCase()
      ),
    ];

    const nextState = {
      ...browserState,
      connectedOrganizations: nextOrgs,
      companyBoards: updatedBoards,
      jobs: mergedJobs,
      memories: [milestone, ...(browserState.memories || [])].slice(0, 40),
    };
    setBrowserState(nextState);
    if (user?.authProvider === "browser") {
      syncFromBrowserState(nextState);
    } else if (user?.authProvider === "supabase") {
      for (const j of incoming.slice(0, 4)) {
        try {
          await apiFetch("/api/cloud/jobs", {
            method: "POST",
            body: JSON.stringify({
              title: j.title,
              company: j.company,
              location: j.location || "India / Remote",
              source_url: j.source_url || null,
              status: "ready_to_send",
              match_score: j.match_score || 80,
              details: j.details || {},
            }),
          });
        } catch {
          // Continue cleanly
        }
      }
      await loadAll();
    }
    setJobNotice(res.summary);
    return res;
  };

  const handleRemoveOrganization = (orgName) => {
    setBrowserState((prev) => ({
      ...prev,
      connectedOrganizations: (prev.connectedOrganizations || []).filter(
        (o) => o.organization.toLowerCase() !== (orgName || "").toLowerCase()
      ),
    }));
  };

  const handleScoreResume = async (payload) => {
    return await apiFetch("/api/ai/score-resume", {
      method: "POST",
      body: JSON.stringify({
        ...payload,
        gemini_api_key: sessionGeminiKey,
        groq_api_key: sessionGroqKey,
      }),
    });
  };

  const handleSaveAtsDraft = (draft) => {
    setBrowserState((prev) => ({
      ...prev,
      atsBuilderDraft: draft,
    }));
  };

  const handleApplyBuiltResume = (fields = {}) => {
    const profilePatch = {
      ...(fields.candidate_name ? { candidate_name: fields.candidate_name } : {}),
      ...(fields.candidate_email ? { candidate_email: fields.candidate_email } : {}),
      ...(fields.target_role ? { target_role: fields.target_role } : {}),
      ...(fields.skills_summary !== undefined ? { skills_summary: fields.skills_summary } : {}),
      ...(fields.resume_text !== undefined ? { resume_text: fields.resume_text } : {}),
    };
    const vaultPatch = {
      ...(fields.phone !== undefined ? { phone: fields.phone } : {}),
      ...(fields.city !== undefined ? { city: fields.city } : {}),
      ...(fields.linkedin_url !== undefined ? { linkedin_url: fields.linkedin_url } : {}),
      ...(fields.github_url !== undefined ? { github_url: fields.github_url } : {}),
      ...(fields.portfolio_url !== undefined ? { portfolio_url: fields.portfolio_url } : {}),
      ...(fields.cover_pitch !== undefined ? { cover_pitch: fields.cover_pitch } : {}),
    };
    setProfileForm((prev) => ({ ...prev, ...profilePatch }));
    const memoryEntry = {
      id: `mem-ats-${Date.now()}`,
      category: "resume",
      key_name: "Updated ATS Resume",
      value: `Synced single-column ATS resume for ${fields.target_role || profileForm.target_role || "Target Role"}`,
      updated_at: new Date().toISOString(),
    };
    const nextState = {
      ...browserState,
      profile: { ...(browserState.profile || {}), ...profilePatch },
      applicationVault: { ...(browserState.applicationVault || {}), ...vaultPatch },
      memories: [memoryEntry, ...(browserState.memories || [])].slice(0, 40),
    };
    setBrowserState(nextState);
    if (user?.authProvider === "browser") {
      syncFromBrowserState(nextState);
    }
    setJobNotice("Saved upgraded ATS Resume into Workspace Profile & Auto-Fill Vault.");
  };

  const handleUpdatePlugins = (patch = {}) => {
    setBrowserState((prev) => ({
      ...prev,
      connectedPlugins: { ...(prev.connectedPlugins || {}), ...patch },
    }));
  };

  const handleTestBackendPlugins = async () => {
    return await apiFetch("/api/custom/ping");
  };

  const handleBuildProfileFromResume = async (payload = {}) => {
    const res = await apiFetch("/api/ai/build-profile-from-resume", {
      method: "POST",
      body: JSON.stringify({
        resume_text: payload.resume_text ?? profileForm.resume_text ?? browserState.profile?.resume_text ?? "",
        target_role: payload.target_role ?? profileForm.target_role ?? "",
        target_location: payload.target_location ?? profileForm.target_location ?? "India & Worldwide / Remote",
        profile: { ...browserState.profile, ...profileForm },
        available_jobs: (jobData.jobs || browserState.jobs || []).slice(0, 15),
        boards: (browserState.companyBoards || []).filter((b) => b.enabled),
        discover_live_jobs: payload.discover_live_jobs !== false,
        gemini_api_key: sessionGeminiKey,
        groq_api_key: sessionGroqKey,
      }),
    });

    const bp = res.built_profile || {};
    const profilePatch = {
      ...(bp.candidate_name && bp.candidate_name !== "Candidate" ? { candidate_name: bp.candidate_name } : {}),
      ...(bp.candidate_email ? { candidate_email: bp.candidate_email } : {}),
      ...(bp.target_role ? { target_role: bp.target_role } : {}),
      ...(bp.target_location ? { target_location: bp.target_location } : {}),
      ...(bp.skills_summary ? { skills_summary: bp.skills_summary } : {}),
      ...(bp.college ? { college: bp.college } : {}),
      ...(bp.resume_text ? { resume_text: bp.resume_text } : {}),
      ...(payload.filename ? { resume_filename: payload.filename } : {}),
    };
    const baseDocs = browserState.documents || [];
    const nextDocs = payload.uploadedDoc
      ? [payload.uploadedDoc, ...baseDocs.filter((d) => d.id !== payload.uploadedDoc.id)]
      : baseDocs;
    const nextVault = {
      ...(browserState.applicationVault || {}),
      ...(payload.uploadedVault || {}),
      ...(res.application_vault || {}),
    };
    const incomingJobs = normalizeAgentJobs(res.matched_jobs || []);
    const existingJobs = browserState.jobs || [];
    const keys = new Set(incomingJobs.map((j) => (j.source_url || `${j.title}::${j.company}`).toLowerCase()));
    const mergedJobs = [...incomingJobs, ...existingJobs.filter((j) => !keys.has((j.source_url || `${j.title}::${j.company}`).toLowerCase()))];

    let chatMsgs = browserState.messages || [];
    if (payload.fromChat) {
      const topList = incomingJobs
        .slice(0, 4)
        .map((j) => `• ${j.title} @ ${j.company} (${j.match_score || 70}% match)`)
        .join("\n");
      chatMsgs = [
        ...chatMsgs,
        {
          id: `u-up-${Date.now()}`,
          role: "user",
          content: `Uploaded resume${payload.filename ? ` (${payload.filename})` : ""} — build my ATS profile & match available jobs`,
          created_at: new Date().toISOString(),
        },
        {
          id: `a-up-${Date.now() + 1}`,
          role: "assistant",
          agent_name: "Auto Profile & ATS Builder",
          content:
            `${res.summary}\n\n` +
            `Structured ATS Headings: SUMMARY, SKILLS, EXPERIENCE (${(res.ats_builder_draft?.experience || []).length}), ` +
            `PROJECTS (${(res.ats_builder_draft?.projects || []).length}), EDUCATION.\n\n` +
            (topList ? `Top Matched Roles (Ready to Apply):\n${topList}\n\n` : "") +
            `Ask me anything here — e.g. "Rewrite SUMMARY for Backend Engineer" or "Tailor my ATS headings to my #1 role".`,
          created_at: new Date().toISOString(),
        },
      ];
    }

    const memEntry = {
      id: `mem-build-${Date.now()}`,
      category: "resume",
      key_name: "Built ATS Profile & Job Match",
      value: `${bp.candidate_name || "Candidate"} · ${bp.target_role || "Role"} · ATS ${res.ats_audit?.overall_score || 0}/100 (${incomingJobs.length} matched jobs)`,
      updated_at: new Date().toISOString(),
    };

    const nextState = {
      ...browserState,
      documents: nextDocs,
      profile: { ...(browserState.profile || {}), ...(payload.uploadedProfile || {}), ...profilePatch },
      applicationVault: nextVault,
      atsBuilderDraft: res.ats_builder_draft || browserState.atsBuilderDraft,
      jobs: mergedJobs.length > 0 ? mergedJobs : existingJobs,
      messages: chatMsgs,
      memories: [memEntry, ...(browserState.memories || [])].slice(0, 40),
    };
    setProfileForm((prev) => ({ ...prev, ...(payload.uploadedProfile || {}), ...profilePatch }));
    setBrowserState(nextState);
    if (user?.authProvider === "browser") {
      syncFromBrowserState(nextState);
    }
    setJobNotice(res.summary || "Built ATS Profile & Matched Jobs from Resume.");
    if (payload.fromChat) {
      setChatNotice(`Built ATS profile & matched ${incomingJobs.length} job(s) from your uploaded resume.`);
    }
    return res;
  };

  const handleUploadAndBuild = async (file, opts = {}) => {
    if (!file) return null;
    const uploaded = await handleFileUpload(file, true, opts.fromChat ? "chat" : "upload");
    if (!uploaded?.extracted) return null;
    return await handleBuildProfileFromResume({
      resume_text: uploaded.extracted,
      filename: uploaded.filename || file.name,
      uploadedDoc: uploaded.doc || null,
      uploadedProfile: uploaded.nextProfile || null,
      uploadedVault: uploaded.nextVault || null,
      target_role: opts.targetRole || "",
      target_location: opts.targetLocation || "",
      discover_live_jobs: opts.discoverLiveJobs !== false,
      fromChat: Boolean(opts.fromChat),
    });
  };

  const modalWorkspaceStats = {
    jobsCount: (jobData.jobs || browserState.jobs || []).length,
    orgsCount: (browserState.connectedOrganizations || []).length,
    hasResume: Boolean(profileForm?.resume_filename || browserState.profile?.resume_filename),
  };

  const authModalEl = authModal ? (
    <AuthModal
      initialMode={authModal}
      supabaseReady={cloudAuthReady}
      rememberedAccounts={browserState.rememberedAccounts || []}
      workspaceStats={modalWorkspaceStats}
      onClose={() => setAuthModal(null)}
      onAuthenticate={handleAuthenticate}
    />
  ) : null;

  if (!user) {
    return (
      <>
        <LandingPage
          onOpenAuth={(mode) => setAuthModal(mode)}
          onTryDemo={() => handleLaunchBrowserWorkspace()}
          onTryDemoWithBot={(portal) => handleLaunchBrowserWorkspace({ initialPortalBot: portal })}
        />
        {authModalEl}
      </>
    );
  }

  return (
    <>
      <WorkspaceApp
      user={user}
      onLogout={handleLogout}
      isCloudDemo={false}
      isSupabaseConfigured={cloudAuthReady}
      apiError={apiError}
      onRefresh={() => loadAll()}
      agentRuns={agentRuns}
      activeRunSnapshot={activeRunSnapshot}
      memories={memories}
      onRunGlobalJobHunter={handleRunGlobalJobHunter}
      onCancelRun={handleCancelRun}
      onRecoverRun={handleRecoverRun}
      onImportRun={handleImportRun}
      onBuildDraftPair={handleBuildDraftPair}
      onReadySendEmail={handleReadySendEmail}
      onAddMemory={handleAddMemory}
      onDeleteMemory={handleDeleteMemory}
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
      hasGroqKey={Boolean(sessionGroqKey)}
      aiProviderPref={aiProviderPref}
      onSaveAiKeys={handleSaveAiKeys}
      onRunAiAgentWish={handleRunAiAgentWish}
      onTailorJob={handleTailorJob}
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
      companyBoards={browserState.companyBoards}
      publicApis={browserState.publicApis}
      radarPortals={browserState.radarPortals}
      interviewSession={browserState.interviewSession}
      pitchDeck={browserState.pitchDeck}
      agentLogs={browserState.agentLogs}
      onAddBoard={handleAddBoard}
      onToggleBoard={handleToggleBoard}
      onRemoveBoard={handleRemoveBoard}
      onAddParsedJob={handleAddParsedJob}
      onUpdateProfileFields={handleUpdateProfileFields}
      onSetInterviewSession={handleSetInterviewSession}
      onSetPitchDeck={handleSetPitchDeck}
      onAppendAgentLog={handleAppendAgentLog}
      onExportBackup={handleExportBackup}
      applicationVault={browserState.applicationVault}
      portalSessions={browserState.portalSessions}
      onUpdateVault={handleUpdateVault}
      onTogglePortalSession={handleTogglePortalSession}
      initialPortalBot={initialPortalBot}
      onOpenUrlInBrowser={(url) => handleBrowseWeb(null, url)}
      connectedOrganizations={browserState.connectedOrganizations || []}
      onConnectOrganization={handleConnectOrganization}
      onRemoveOrganization={handleRemoveOrganization}
      connectedPlugins={browserState.connectedPlugins || {}}
      atsBuilderDraft={browserState.atsBuilderDraft || null}
      onScoreResume={handleScoreResume}
      onSaveAtsDraft={handleSaveAtsDraft}
      onApplyBuiltResume={handleApplyBuiltResume}
      onUpdatePlugins={handleUpdatePlugins}
      onTestBackendPlugins={handleTestBackendPlugins}
      onBuildProfileFromResume={handleBuildProfileFromResume}
      onUploadAndBuild={handleUploadAndBuild}
      welcomeBanner={welcomeBanner}
      onDismissWelcomeBanner={() => setWelcomeBanner("")}
      onOpenAuthModal={() => setAuthModal("magic")}
    />
    {authModalEl}
    </>
  );
}
