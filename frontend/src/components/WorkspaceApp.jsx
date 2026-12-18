import React, { useEffect, useRef, useState } from "react";
import BrandLogo from "./BrandLogo";
import JobHunterWorkspace from "./JobHunterWorkspace";
import CommandCenterTab from "./CommandCenterTab";
import UnifiedActionHubModal from "./UnifiedActionHubModal";
import FloatingBotDock from "./FloatingBotDock";
import { buildAutofillBookmarklet } from "../lib/portalAutofill";
import { generateInterviewSession, generatePitchDeck } from "../lib/wishCommander";
import {
  AlertCircle,
  Bookmark,
  BookOpen,
  Bot,
  Brain,
  Briefcase,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Code2,
  Command,
  Copy,
  Cpu,
  ExternalLink,
  FileCode,
  FileText,
  Globe,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  MessageSquare,
  Paperclip,
  Play,
  Plus,
  Radar,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Wrench,
  X,
  Zap,
} from "lucide-react";

const NAV_ITEMS = [
  { id: "command", label: "Command OS", icon: Sparkles },
  { id: "chat", label: "AI Agents", icon: MessageSquare },
  { id: "jobs", label: "Job Pipeline", icon: Briefcase },
  { id: "browser", label: "AI Browser", icon: Globe },
  { id: "skills", label: "Skills & Learn", icon: Brain },
  { id: "code", label: "Code & Evolve", icon: Code2 },
];

const LLM_MODES = [
  { id: "auto", label: "Auto Tools" },
  { id: "gemini", label: "Gemini" },
  { id: "groq", label: "Groq" },
];

const STARTER_PROMPTS = [
  "Find Python & React roles at Razorpay or Stripe and queue drafts",
  "Find warm referrers & insiders at Figma for Software Engineer",
  "Tailor my resume bullets and cover letter to my shortlisted role",
  "Research 2026 hiring loops & salary benchmarks for Backend Engineer India",
];

export default function WorkspaceApp({
  user,
  onLogout,
  isSupabaseConfigured = false,
  apiError = "",
  onRefresh,
  agentRuns = [],
  activeRunSnapshot = null,
  memories = [],
  onRunGlobalJobHunter,
  onCancelRun,
  onRecoverRun,
  onImportRun,
  onBuildDraftPair,
  onReadySendEmail,
  onAddMemory,
  onDeleteMemory,
  messages,
  skills = [],
  knowledge = [],
  codeFiles = [],
  evolutions = [],
  thinkingMode = "deep",
  setThinkingMode,
  selectedSkill = "",
  setSelectedSkill,
  handleCreateSkill,
  handleToggleSkill,
  handleDeleteSkill,
  handleLearnKnowledge,
  handleDeleteKnowledge,
  handleRunCode,
  codeOutput,
  runningCode,
  handleAutoHeal,
  handleProposeEvolution,
  handleApplyEvolution,
  jobData,
  hiddenRadar,
  referrals,
  documents,
  permissions,
  diagnostics,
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
  openRadarQuery,
  jobNotice,
  setJobNotice,
  input,
  setInput,
  sending,
  handleSend,
  chatNotice,
  llmMode = "auto",
  hasGeminiKey = false,
  hasGroqKey = false,
  aiProviderPref = "auto",
  onSaveAiKeys,
  onRunAiAgentWish,
  onTailorJob,
  onChangeLlmMode,
  onSaveGeminiKey,
  handleFileUpload,
  handleDeleteDoc,
  fileNotice,
  browserUrl,
  setBrowserUrl,
  browsing,
  browseResult,
  searchResults,
  handleWebSearch,
  handleBrowseWeb,
  handleAskPage,
  pageAnswer,
  askingPage,
  formValues,
  setFormValues,
  handleAutoFillProfile,
  confirmL3,
  setConfirmL3,
  filling,
  handleFillForm,
  browserNotice,
  companyBoards = [],
  publicApis = [],
  radarPortals = [],
  interviewSession = null,
  pitchDeck = null,
  agentLogs = [],
  onAddBoard,
  onToggleBoard,
  onRemoveBoard,
  onAddParsedJob,
  onUpdateProfileFields,
  onSetInterviewSession,
  onSetPitchDeck,
  onAppendAgentLog,
  onExportBackup,
  applicationVault = {},
  portalSessions = {},
  onUpdateVault,
  onTogglePortalSession,
  initialPortalBot = "",
  onOpenUrlInBrowser,
  connectedOrganizations = [],
  onConnectOrganization,
  onRemoveOrganization,
  welcomeBanner = "",
  onDismissWelcomeBanner,
  onOpenAuthModal,
  connectedPlugins = {},
  atsBuilderDraft = null,
  onScoreResume,
  onSaveAtsDraft,
  onApplyBuiltResume,
  onUpdatePlugins,
  onTestBackendPlugins,
  onBuildProfileFromResume,
  onUploadAndBuild,
}) {
  const [tab, setTab] = useState("command");
  const [commandPanel, setCommandPanel] = useState(initialPortalBot ? "portals" : "upload");
  const [allActionsOpen, setAllActionsOpen] = useState(false);
  const [botDockOpen, setBotDockOpen] = useState(Boolean(initialPortalBot));
  const [activePortalBot, setActivePortalBot] = useState(initialPortalBot || "hopin");
  const [dockBotMode, setDockBotMode] = useState(initialPortalBot || "");
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const [groqKeyInput, setGroqKeyInput] = useState("");
  const [agentUrlInput, setAgentUrlInput] = useState("");
  const [expandedThoughts, setExpandedThoughts] = useState({});
  const chatFileRef = useRef(null);
  const chatScrollRef = useRef(null);

  // Browser Copilot local state
  const [pageQuestion, setPageQuestion] = useState("");
  const [showFormInspector, setShowFormInspector] = useState(false);

  // Skills & Learn local state
  const [skillForm, setSkillForm] = useState({ name: "", category: "Custom", description: "", system_prompt: "" });
  const [learnForm, setLearnForm] = useState({ title: "", content: "", source_type: "note", auto_build_skill: true });

  // Code & Evolve local state
  const [codeEditor, setCodeEditor] = useState(
    `# Neural AI OS — Workspace Python Sandbox\nimport platform, datetime\n\nprint("Python:", platform.python_version())\nprint("Timestamp:", datetime.datetime.now().isoformat())\n`
  );
  const [codeFilename, setCodeFilename] = useState("sandbox_test.py");
  const [evolvePrompt, setEvolvePrompt] = useState("");
  const [evolving, setEvolving] = useState(false);

  // Job Hunter local state
  const [memForm, setMemForm] = useState({ category: "career", key_name: "", value: "" });
  const isCloudUser = user?.authProvider === "supabase";
  const isBrowserUser = user?.authProvider === "browser";
  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (isBrowserUser || isCloudUser) {
      return ["command", "chat", "jobs", "browser"].includes(item.id);
    }
    return true;
  });

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  useEffect(() => {
    if (initialPortalBot) {
      setTab("command");
      setCommandPanel("portals");
      setActivePortalBot(initialPortalBot);
      setDockBotMode(initialPortalBot);
      setBotDockOpen(true);
    }
  }, [initialPortalBot]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setAllActionsOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const openFloatingBot = (portalMode = "", autoPrompt = "") => {
    setDockBotMode(portalMode);
    if (portalMode && ["hopin", "workday", "naukri", "linkedin"].includes(portalMode)) {
      setActivePortalBot(portalMode);
    }
    setBotDockOpen(true);
    if (autoPrompt) {
      handleSend(autoPrompt, { portalMode: portalMode === "tailor" ? "" : portalMode });
    }
  };

  const handleSelectUnifiedAction = async (actionId, customText = "") => {
    switch (actionId) {
      case "connect-org":
        setTab("command");
        setCommandPanel("connect");
        break;
      case "open-accounts":
        onOpenAuthModal?.();
        break;
      case "open-upload":
        setTab("command");
        setCommandPanel("upload");
        break;
      case "open-ats":
        setTab("command");
        setCommandPanel("ats");
        break;
      case "open-plugins":
        setTab("command");
        setCommandPanel("plugins");
        break;
      case "hunt-live":
        setTab("jobs");
        await onRunGlobalJobHunter?.();
        break;
      case "portal-bots-hopin":
        setTab("command");
        setCommandPanel("portals");
        setActivePortalBot("hopin");
        break;
      case "bot-workday":
        setTab("command");
        setCommandPanel("portals");
        setActivePortalBot("workday");
        openFloatingBot("workday");
        break;
      case "bot-naukri":
        setTab("command");
        setCommandPanel("portals");
        setActivePortalBot("naukri");
        openFloatingBot("naukri");
        break;
      case "bot-linkedin":
        setTab("command");
        setCommandPanel("portals");
        setActivePortalBot("linkedin");
        openFloatingBot("linkedin");
        break;
      case "copy-bookmarklet": {
        const href = buildAutofillBookmarklet(applicationVault, profileForm);
        navigator.clipboard?.writeText(href);
        setJobNotice?.("Copied 1-Click Workday + ATS Auto-Fill Bookmarklet to your clipboard.");
        break;
      }
      case "open-bot-dock":
        openFloatingBot("");
        break;
      case "open-ai-agents":
        setTab("chat");
        break;
      case "open-key-drawer":
        setTab("chat");
        setShowKeyBox(true);
        break;
      case "open-radar":
      case "paste-post":
        setTab("command");
        setCommandPanel("radar");
        break;
      case "open-pipeline":
        setTab("jobs");
        break;
      case "open-autofill":
        setTab("command");
        setCommandPanel("autofill");
        break;
      case "open-browser":
        setTab("browser");
        break;
      case "open-boards":
        setTab("command");
        setCommandPanel("sources");
        break;
      case "start-interview":
        handleStartJobInterview({});
        break;
      case "build-deck":
        handleStartJobDeck({});
        break;
      case "export-backup":
        onExportBackup?.();
        break;
      case "run-custom-bot":
        if (customText) {
          openFloatingBot(dockBotMode, customText);
        }
        break;
      default:
        break;
    }
  };

  useEffect(() => {
    if ((isBrowserUser || isCloudUser) && !["command", "chat", "jobs", "browser"].includes(tab)) {
      setTab("command");
    }
  }, [isBrowserUser, isCloudUser, tab]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const activeJobs = (jobData.jobs || []).filter((j) => j.status !== "skipped");
  const trackedJobs = activeJobs.filter((j) => j.status !== "discovered");

  const handleOmnibox = (e) => {
    e.preventDefault();
    const q = browserUrl.trim();
    if (!q) return;
    if ((q.includes(".") && !q.includes(" ")) || q.startsWith("http://") || q.startsWith("https://")) {
      handleBrowseWeb(e, q);
    } else {
      handleWebSearch(q);
    }
  };

  const toggleThought = (id) => {
    setExpandedThoughts((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const activeResumeName =
    documents.find((d) => d.is_resume)?.filename ||
    documents[0]?.filename ||
    profileForm?.resume_filename ||
    "";

  const handleStartJobInterview = (job) => {
    const sess = generateInterviewSession(
      job?.title || profileForm?.target_role,
      job?.company || "Target Company",
      profileForm
    );
    onSetInterviewSession?.(sess);
    setCommandPanel("interview");
    setTab("command");
    setJobNotice?.(`Prepared 4-round mock interview for ${sess.role} at ${sess.company}.`);
  };

  const handleStartJobDeck = (job) => {
    const deck = generatePitchDeck(
      job?.title || profileForm?.target_role,
      job?.company || "Target Company",
      profileForm
    );
    onSetPitchDeck?.(deck);
    setCommandPanel("deck");
    setTab("command");
    setJobNotice?.(`Generated 5-slide pitch deck for ${deck.title}.`);
  };

  const handleOpenAutofillVault = () => {
    setCommandPanel("autofill");
    setTab("command");
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* Commercial Top App Header */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <BrandLogo size="md" animated />
            <div className="leading-tight min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="font-extrabold text-sm tracking-tight text-[#0F172A] truncate">NeuralJobs</span>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  {isBrowserUser ? (
                    <>
                      Free<span className="hidden sm:inline">&nbsp;Workspace</span>
                    </>
                  ) : isCloudUser ? (
                    "Cloud"
                  ) : (
                    "Local"
                  )}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 hidden sm:block">
                {isBrowserUser ? "Command · Radar · Auto-Fill · Interviews" : isCloudUser ? "Command · Pipeline · AI Chat" : "Local Developer Workspace"}
              </div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-1 bg-slate-100/90 border border-slate-200/70 p-1 rounded-full">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                    active ? "bg-white text-[#0F172A] shadow-xs" : "text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAllActionsOpen(true)}
              className="whitespace-nowrap inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-gradient-to-r from-[#0F172A] to-[#1E1B4B] hover:opacity-95 text-white text-[11px] sm:text-xs font-bold shadow-xs transition cursor-pointer shrink-0"
              title="Open One-Spot All Actions Hub (Cmd/Ctrl+K)"
            >
              <Command className="h-3.5 w-3.5 text-emerald-300" />
              <span>All Actions</span>
              <span className="hidden lg:inline text-[10px] font-mono text-slate-300 px-1.5 py-0.5 rounded bg-white/10">⌘K</span>
            </button>
            <button
              type="button"
              onClick={() => setBotDockOpen((v) => !v)}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                botDockOpen
                  ? "bg-emerald-600 border-emerald-600 text-white"
                  : "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"
              }`}
              title="Toggle Floating Multi-Portal AI Bots"
            >
              <Bot className="h-3.5 w-3.5" />
              <span>AI Bots</span>
            </button>
            <button
              onClick={onRefresh}
              title="Refresh"
              className="hidden sm:inline-flex p-2 rounded-full text-slate-500 hover:text-[#0F172A] hover:bg-slate-100 transition"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              onClick={() => (onOpenAuthModal ? onOpenAuthModal() : setTab("jobs"))}
              title="Connected Accounts & Remembered Profiles"
              className="hidden sm:inline-flex items-center gap-2 pl-2 pr-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200/80 text-xs font-semibold transition cursor-pointer"
            >
              <span className="h-6 w-6 rounded-full bg-gradient-to-br from-[#0F172A] to-[#1E1B4B] text-white flex items-center justify-center text-[11px] font-bold">
                {(user?.name || "U").slice(0, 1).toUpperCase()}
              </span>
              <span className="max-w-[90px] truncate">{user?.name || "Account"}</span>
            </button>
            <button
              onClick={onLogout}
              title="Log out"
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-600 transition shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        <div className="md:hidden border-t border-slate-100 px-2 py-2 flex items-center justify-around">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold ${
                  active ? "text-[#0F172A]" : "text-slate-400"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {welcomeBanner && (
          <div className="mb-4 px-4 py-3 rounded-2xl bg-indigo-950 text-white text-xs font-medium flex items-center justify-between gap-2 fade-up shadow-md border border-indigo-800/80">
            <span className="inline-flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>{welcomeBanner}</span>
            </span>
            {onDismissWelcomeBanner && (
              <button onClick={onDismissWelcomeBanner} className="text-indigo-200 hover:text-white">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
        {apiError && (
          <div className="mb-4 px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-medium flex items-center justify-between gap-2 fade-up">
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
              {apiError}
            </span>
          </div>
        )}
        {jobNotice && (
          <div className="mb-4 px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center justify-between fade-up">
            <span>{jobNotice}</span>
            <button onClick={() => setJobNotice("")} className="text-emerald-700 hover:text-emerald-950">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* TAB 0: ONE-WISH MULTI-AGENT COMMAND OS */}
        {tab === "command" && (
          <CommandCenterTab
            profile={profileForm}
            jobs={jobData.jobs || []}
            companyBoards={companyBoards}
            publicApis={publicApis}
            radarPortals={radarPortals}
            interviewSession={interviewSession}
            pitchDeck={pitchDeck}
            agentLogs={agentLogs}
            isBrowserMode={isBrowserUser}
            panel={commandPanel}
            onChangePanel={setCommandPanel}
            activeResumeName={activeResumeName}
            autoFillNotice={jobNotice || fileNotice}
            onUploadResume={(file) => handleFileUpload(file, true, "autofill")}
            onRunAiAgentWish={onRunAiAgentWish}
            onAddBoard={onAddBoard}
            onToggleBoard={onToggleBoard}
            onRemoveBoard={onRemoveBoard}
            onAddParsedJob={onAddParsedJob}
            onUpdateProfileFields={onUpdateProfileFields}
            onSetInterviewSession={onSetInterviewSession}
            onSetPitchDeck={onSetPitchDeck}
            onAppendAgentLog={onAppendAgentLog}
            onExportBackup={onExportBackup}
            applicationVault={applicationVault}
            portalSessions={portalSessions}
            onUpdateVault={onUpdateVault}
            onTogglePortalSession={onTogglePortalSession}
            onOpenRadarQuery={openRadarQuery}
            onOpenMailto={openMailtoDraft}
            onNavigateTab={setTab}
            onTriggerJobHunt={onRunGlobalJobHunter}
            onOpenAllActions={() => setAllActionsOpen(true)}
            onOpenBotDock={openFloatingBot}
            activePortalBot={activePortalBot}
            onChangePortalBot={setActivePortalBot}
            onOpenUrlInBrowser={(url) => {
              setTab("browser");
              onOpenUrlInBrowser?.(url);
            }}
            connectedOrganizations={connectedOrganizations}
            user={user}
            onConnectOrganization={onConnectOrganization}
            onRemoveOrganization={onRemoveOrganization}
            onOpenAuthModal={onOpenAuthModal}
            hasGeminiKey={hasGeminiKey}
            hasGroqKey={hasGroqKey}
            aiProviderPref={aiProviderPref}
            onSaveAiKeys={onSaveAiKeys}
            connectedPlugins={connectedPlugins}
            atsBuilderDraft={atsBuilderDraft}
            onScoreResume={onScoreResume}
            onSaveAtsDraft={onSaveAtsDraft}
            onApplyBuiltResume={onApplyBuiltResume}
            onUpdatePlugins={onUpdatePlugins}
            onTestBackendPlugins={onTestBackendPlugins}
            messages={messages}
            sendingChat={sending}
            onBuildProfileFromResume={onBuildProfileFromResume}
            onUploadAndBuild={onUploadAndBuild}
            onSendChatCommand={(txt) => handleSend(txt)}
          />
        )}

        {/* TAB 1: AI CHAT (GEMINI / CHATGPT / CLAUDE OPUS COMMAND CENTER) */}
        {tab === "chat" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-8 surface-card rounded-3xl overflow-hidden flex flex-col h-[78vh]">
              {/* Chat Controls Bar */}
              <div className="px-4 py-3 border-b border-slate-100 bg-white flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bot className="h-4 w-4 text-[#0F172A]" />
                  <span className="text-xs font-extrabold">Career AI Agents Hub</span>
                  <button
                    type="button"
                    onClick={() => setThinkingMode(thinkingMode === "deep" ? "fast" : "deep")}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                      thinkingMode === "deep"
                        ? "bg-[#0F172A] text-white border-[#0F172A]"
                        : "bg-slate-50 text-slate-600 border-slate-200"
                    }`}
                    title="Toggle reasoning depth"
                  >
                    <Brain className="h-3 w-3" />
                    {thinkingMode === "deep" ? "Deep Think" : "Fast"}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="flex items-center p-0.5 rounded-full bg-slate-100 border border-slate-200">
                    {LLM_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          if (isBrowserUser || isCloudUser) {
                            onSaveAiKeys?.({ providerPref: m.id });
                          } else {
                            onChangeLlmMode?.(m.id);
                          }
                        }}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-semibold transition ${
                          ((isBrowserUser || isCloudUser) ? aiProviderPref : llmMode) === m.id
                            ? "bg-[#0F172A] text-white"
                            : "text-slate-600 hover:text-[#0F172A]"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowKeyBox((v) => !v)}
                    title={hasGeminiKey || hasGroqKey ? "Free AI key configured in session" : "Optional: plug in free Gemini or Groq key"}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border text-[11px] font-semibold transition ${
                      hasGeminiKey || hasGroqKey
                        ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                        : "bg-slate-50 border-slate-200 text-slate-600 hover:text-[#0F172A]"
                    }`}
                  >
                    <KeyRound className="h-3 w-3" />
                    {hasGeminiKey || hasGroqKey ? "AI Key Active" : "Free AI Key"}
                  </button>
                </div>
              </div>

              {/* Active Skill Selector Strip */}
              <div className="px-4 py-2 border-b border-stone-100 bg-stone-50/70 flex items-center gap-1.5 overflow-x-auto">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 shrink-0 mr-1">
                  Skill:
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedSkill("")}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 transition ${
                    selectedSkill === "" ? "bg-[#111111] text-white" : "bg-white border border-stone-200 text-stone-600"
                  }`}
                >
                  All Active ({skills.filter((s) => s.is_active).length})
                </button>
                {skills.map((s) => (
                  <button
                    key={s.slug}
                    type="button"
                    onClick={() => setSelectedSkill(s.slug)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 transition ${
                      selectedSkill === s.slug
                        ? "bg-[#111111] text-white"
                        : "bg-white border border-stone-200 text-stone-600 hover:border-stone-400"
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>

              {showKeyBox && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (isBrowserUser || isCloudUser) {
                      onSaveAiKeys?.({
                        ...(geminiKeyInput.trim() ? { geminiKey: geminiKeyInput } : {}),
                        ...(groqKeyInput.trim() ? { groqKey: groqKeyInput } : {}),
                        providerPref: groqKeyInput.trim() ? "groq" : geminiKeyInput.trim() ? "gemini" : aiProviderPref,
                      });
                      setGeminiKeyInput("");
                      setGroqKeyInput("");
                      setShowKeyBox(false);
                      return;
                    }
                    if (!geminiKeyInput.trim()) return;
                    onSaveGeminiKey?.(geminiKeyInput);
                    setGeminiKeyInput("");
                    setShowKeyBox(false);
                  }}
                  className="px-4 py-3 border-b border-slate-100 bg-slate-50 grid grid-cols-1 sm:grid-cols-12 gap-2"
                >
                  <input
                    type="password"
                    value={geminiKeyInput}
                    onChange={(e) => setGeminiKeyInput(e.target.value)}
                    placeholder="Optional free Gemini key (aistudio.google.com)..."
                    className="sm:col-span-5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 focus:border-[#0F172A] focus:outline-none text-xs"
                  />
                  <input
                    type="password"
                    value={groqKeyInput}
                    onChange={(e) => setGroqKeyInput(e.target.value)}
                    placeholder="Optional free Groq key (console.groq.com)..."
                    className="sm:col-span-5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 focus:border-[#0F172A] focus:outline-none text-xs"
                  />
                  <button type="submit" className="sm:col-span-2 px-3 py-1.5 rounded-xl bg-[#0F172A] text-white text-xs font-semibold">
                    Activate
                  </button>
                </form>
              )}

              {/* Messages Stream */}
              <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#f7f7f5]">
                {messages.map((msg) => {
                  const isUser = msg.role === "user";
                  const thoughtText = msg.thinking_trace || msg.metadata?.thinking_trace || "";
                  const hasThought = !isUser && Boolean(thoughtText);
                  const providerLabel = msg.agent_name || msg.metadata?.provider || "Neural Assistant";
                  const isExpanded = !!expandedThoughts[msg.id];
                  return (
                    <div key={msg.id} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[88%] px-4 py-3 text-xs whitespace-pre-wrap leading-relaxed shadow-2xs ${
                          isUser
                            ? "rounded-2xl rounded-tr-sm bg-[#111111] text-white"
                            : "rounded-2xl rounded-tl-sm bg-white border border-stone-200 text-stone-800"
                        }`}
                      >
                        {!isUser && (
                          <div className="flex items-center justify-between gap-2 mb-1.5 text-[10px] text-stone-400 font-semibold">
                            <span>{providerLabel}</span>
                            {msg.skill_used && (
                              <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                                {msg.skill_used}
                              </span>
                            )}
                          </div>
                        )}

                        {hasThought && (
                          <div className="mb-2 rounded-xl bg-stone-50 border border-stone-200/80 overflow-hidden">
                            <button
                              type="button"
                              onClick={() => toggleThought(msg.id)}
                              className="w-full px-2.5 py-1.5 flex items-center justify-between text-[11px] font-semibold text-stone-600 hover:bg-stone-100"
                            >
                              <span className="inline-flex items-center gap-1">
                                <Brain className="h-3 w-3" /> Thought Process
                              </span>
                              {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                            </button>
                            {isExpanded && (
                              <div className="px-2.5 pb-2 pt-1 text-[11px] text-stone-600 border-t border-stone-200/70">
                                {thoughtText}
                              </div>
                            )}
                          </div>
                        )}

                        <div>{msg.content}</div>

                        <div className="flex items-center justify-between gap-3 mt-2 pt-1 text-[10px] text-stone-400">
                          {!isUser ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleLearnKnowledge({
                                    title: msg.content.slice(0, 60),
                                    content: msg.content,
                                    source_type: "chat",
                                    source_ref: msg.agent_name || "chat",
                                    auto_build_skill: false,
                                  })
                                }
                                className="hover:text-[#111111] font-semibold"
                              >
                                + Learn
                              </button>
                              <button
                                type="button"
                                onClick={() => navigator.clipboard?.writeText(msg.content)}
                                className="hover:text-[#111111] font-semibold"
                              >
                                Copy
                              </button>
                            </div>
                          ) : (
                            <span />
                          )}
                          <span className="inline-flex items-center gap-1">
                            {new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            {isUser && <CheckCheck className="h-3 w-3 text-emerald-400" />}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {sending && (
                  <div className="flex justify-start">
                    <div className="px-4 py-3 rounded-2xl bg-white border border-stone-200 flex items-center gap-2 text-xs text-stone-500">
                      <Brain className="h-3.5 w-3.5 animate-pulse" />
                      {thinkingMode === "deep" ? "Thinking deeply..." : "Generating..."}
                    </div>
                  </div>
                )}
              </div>

              {chatNotice && (
                <div className="px-4 py-2 bg-emerald-50 border-t border-emerald-100 text-[11px] text-emerald-800">
                  {chatNotice}
                </div>
              )}

              {/* Input Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="p-3 bg-white border-t border-stone-100 flex items-center gap-2"
              >
                <input
                  ref={chatFileRef}
                  type="file"
                  className="hidden"
                  accept=".pdf,.docx,.txt,.md,.py,.js,.json,.csv"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      if (onUploadAndBuild && /\.(pdf|docx|txt|md)$/i.test(f.name)) {
                        onUploadAndBuild(f, { discoverLiveJobs: true, fromChat: true });
                      } else {
                        handleFileUpload(f, f.name.toLowerCase().includes("resume"), "chat");
                      }
                    }
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => chatFileRef.current?.click()}
                  title="Upload file or resume"
                  className="p-2 rounded-full text-stone-500 hover:bg-stone-100 hover:text-[#111111]"
                >
                  <Paperclip className="h-4 w-4" />
                </button>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask anything, search the web, develop a skill, or write code..."
                  className="flex-1 px-4 py-2.5 rounded-full bg-stone-100 focus:bg-white border border-transparent focus:border-stone-300 text-xs focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="p-2.5 rounded-full bg-[#111111] hover:bg-stone-800 disabled:opacity-40 text-white transition"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </section>

            {/* Right Sidebar: Quick Commercial Prompts & Live OS Pulse */}
            <aside className="lg:col-span-4 space-y-4">
              <div className="surface-card rounded-3xl p-5 space-y-3">
                <h2 className="text-sm font-extrabold flex items-center gap-1.5">
                  <Zap className="h-4 w-4 text-amber-500" /> Quick Actions
                </h2>
                <div className="space-y-2">
                  {STARTER_PROMPTS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handleSend(p)}
                      className="w-full text-left px-3 py-2.5 rounded-xl bg-stone-50 hover:bg-stone-100 border border-stone-200/70 text-xs text-stone-700 transition"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="surface-card rounded-3xl p-5 space-y-3">
                <h2 className="text-sm font-extrabold flex items-center gap-1.5">
                  <Globe className="h-4 w-4 text-emerald-600" /> Inspect Live Job URL
                </h2>
                <p className="text-[11px] text-slate-500">
                  Paste any company career URL to score against your resume &amp; generate tailored Apply + Referral drafts.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!agentUrlInput.trim()) return;
                    handleSend(`Inspect ${agentUrlInput.trim()} against my resume and queue tailored drafts`);
                    setAgentUrlInput("");
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="url"
                    value={agentUrlInput}
                    onChange={(e) => setAgentUrlInput(e.target.value)}
                    placeholder="https://boards.greenhouse.io/..."
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={sending || !agentUrlInput.trim()}
                    className="px-3.5 py-2 rounded-xl bg-[#0F172A] disabled:opacity-40 text-white text-xs font-semibold"
                  >
                    Analyze
                  </button>
                </form>
              </div>

              <div className="surface-card rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold">OS Capabilities</h3>
                  <span className="text-[11px] font-bold text-emerald-700">
                    {diagnostics ? `${diagnostics.health_score}% healthy` : "Live Tools Ready"}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200/70">
                    <div className="text-stone-400 text-[10px] font-bold uppercase">Jobs Queued</div>
                    <div className="text-base font-extrabold mt-0.5">{activeJobs.length}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200/70">
                    <div className="text-stone-400 text-[10px] font-bold uppercase">Resume</div>
                    <div className="text-xs font-extrabold mt-1 truncate">{activeResumeName || "None"}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200/70">
                    <div className="text-stone-400 text-[10px] font-bold uppercase">Files</div>
                    <div className="text-base font-extrabold mt-0.5">{documents.length}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200/70">
                    <div className="text-stone-400 text-[10px] font-bold uppercase">Guardrail</div>
                    <div className="text-xs font-extrabold mt-1 uppercase">{permissions.autonomy_mode || "assistant"}</div>
                  </div>
                </div>
              </div>

              <div className="surface-card rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold">Memory ({memories.length})</h3>
                  <span className="text-[10px] font-semibold text-stone-400">
                    {user?.authProvider === "supabase" ? "Supabase Cloud" : "Local SQLite"}
                  </span>
                </div>
                <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs">
                  {memories.slice(0, 8).map((m) => (
                    <div key={m.id} className="px-2.5 py-2 rounded-xl bg-stone-50 border border-stone-200/70 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold truncate">{m.memory_key || m.key_name}</div>
                        <div className="text-[11px] text-stone-600 truncate">
                          {typeof (m.memory_value ?? m.value) === "string"
                            ? m.memory_value ?? m.value
                            : JSON.stringify(m.memory_value ?? m.value)}
                        </div>
                      </div>
                      {onDeleteMemory && (
                        <button
                          type="button"
                          onClick={() => onDeleteMemory(m.id)}
                          className="text-stone-400 hover:text-rose-600 shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {onAddMemory && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!memForm.key_name.trim() || !memForm.value.trim()) return;
                      await onAddMemory(memForm);
                      setMemForm({ category: "career", key_name: "", value: "" });
                    }}
                    className="space-y-1.5 pt-1 text-xs"
                  >
                    <input
                      type="text"
                      value={memForm.key_name}
                      onChange={(e) => setMemForm({ ...memForm, key_name: e.target.value })}
                      placeholder="Memory key (e.g. Preferred Cities)"
                      className="w-full px-2.5 py-1.5 rounded-xl bg-stone-50 border border-stone-200"
                    />
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={memForm.value}
                        onChange={(e) => setMemForm({ ...memForm, value: e.target.value })}
                        placeholder="Value..."
                        className="flex-1 px-2.5 py-1.5 rounded-xl bg-stone-50 border border-stone-200"
                      />
                      <button type="submit" className="px-3 py-1.5 rounded-xl bg-[#111111] text-white font-semibold">
                        Save
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </aside>
          </div>
        )}

        {/* TAB 2: AI BROWSER (EDGE / CHROME / COMET / ATLAS STYLE) */}
        {tab === "browser" && (
          <div className="space-y-5 fade-up">
            <div className="surface-card rounded-3xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-extrabold tracking-tight">Comet &amp; Atlas AI Browser</h1>
                  <p className="text-xs text-stone-500">
                    Search the live web, read any webpage, chat with Page Copilot, learn into Skills, or auto-fill forms safely.
                  </p>
                </div>
                {browseResult && (
                  <button
                    type="button"
                    onClick={() => setShowFormInspector((v) => !v)}
                    className="px-3.5 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-xs font-semibold"
                  >
                    {showFormInspector ? "Show Page Reader" : `Form Auto-Fill (${browseResult.fields?.length || 0})`}
                  </button>
                )}
              </div>

              <form onSubmit={handleOmnibox} className="flex gap-2">
                <div className="flex-1 flex items-center gap-2 px-4 py-2.5 rounded-full bg-stone-50 border border-stone-200 focus-within:bg-white focus-within:border-[#111111]">
                  <Search className="h-4 w-4 text-stone-400 shrink-0" />
                  <input
                    type="text"
                    value={browserUrl}
                    onChange={(e) => setBrowserUrl(e.target.value)}
                    placeholder="Enter any URL (docs.python.org) or search the web (best AI frameworks 2026)..."
                    className="flex-1 bg-transparent text-xs focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={browsing}
                  className="px-5 py-2.5 rounded-full bg-[#111111] hover:bg-stone-800 text-white text-xs font-semibold"
                >
                  {browsing ? "Loading..." : "Go"}
                </button>
              </form>

              {browserNotice && (
                <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                  {browserNotice}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Search Results OR Live Page Reader / Form Inspector (7 cols) */}
              <div className="lg:col-span-7 space-y-4">
                {searchResults?.results?.length > 0 && (
                  <div className="surface-card rounded-3xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-extrabold">Web Search: &ldquo;{searchResults.query}&rdquo;</h2>
                      <span className="text-[11px] text-stone-400">{searchResults.engine}</span>
                    </div>
                    <div className="space-y-2.5">
                      {searchResults.results.map((r, idx) => (
                        <div key={idx} className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-xs font-bold text-[#111111]">{r.title}</div>
                            <button
                              type="button"
                              onClick={() => handleBrowseWeb(null, r.url)}
                              className="shrink-0 px-2.5 py-1 rounded-full bg-[#111111] text-white text-[10px] font-semibold"
                            >
                              Open in AI Browser
                            </button>
                          </div>
                          <div className="text-[11px] text-emerald-700 truncate">{r.url}</div>
                          <p className="text-xs text-stone-600">{r.snippet}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="surface-card rounded-3xl p-6 space-y-4">
                  {!browseResult ? (
                    <div className="text-center py-10 space-y-3">
                      <Globe className="h-9 w-9 mx-auto text-stone-400" />
                      <p className="text-xs text-stone-500">
                        Enter any public company career portal or job posting URL above to inspect fields, read requirements, or ask Page Copilot.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        {[
                          { label: "Inspect Stripe Careers (Greenhouse)", url: "https://boards.greenhouse.io/stripe" },
                          { label: "Inspect Groww Careers (India ATS)", url: "https://boards.greenhouse.io/groww" },
                          { label: "Inspect Notion Careers (Ashby)", url: "https://jobs.ashbyhq.com/notion" },
                        ].map((site) => (
                          <button
                            key={site.url}
                            type="button"
                            onClick={() => handleBrowseWeb(null, site.url)}
                            className="px-3.5 py-2 rounded-full bg-[#111111] hover:bg-stone-800 text-white text-xs font-semibold cursor-pointer"
                          >
                            {site.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : showFormInspector ? (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold">Form Auto-Fill · {browseResult.page_title}</h3>
                        <button
                          type="button"
                          onClick={handleAutoFillProfile}
                          className="px-3.5 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-xs font-semibold"
                        >
                          Auto-fill from profile
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {(browseResult.fields || []).map((f) => (
                          <div key={f.selector} className="space-y-1">
                            <label className="text-[11px] font-semibold text-stone-600">{f.label}</label>
                            <input
                              type="text"
                              value={formValues[f.selector] || ""}
                              onChange={(e) => setFormValues({ ...formValues, [f.selector]: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                            />
                          </div>
                        ))}
                      </div>
                      <label className="flex items-center gap-2 text-xs text-stone-700 pt-2 border-t border-stone-100">
                        <input type="checkbox" checked={confirmL3} onChange={(e) => setConfirmL3(e.target.checked)} />
                        <ShieldCheck className="h-4 w-4 text-emerald-600" />
                        Level 3 confirmation: allow submitting this form
                      </label>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={filling}
                          onClick={() => handleFillForm(false)}
                          className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-semibold"
                        >
                          Safe preview (L2)
                        </button>
                        <button
                          type="button"
                          disabled={filling || !confirmL3}
                          onClick={() => handleFillForm(true)}
                          className="px-4 py-2 rounded-xl bg-[#111111] disabled:opacity-40 text-white text-xs font-semibold"
                        >
                          Fill &amp; submit (L3)
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                            {browseResult.engine}
                          </span>
                          <h2 className="text-base font-extrabold mt-1">{browseResult.page_title}</h2>
                          <div className="text-[11px] text-emerald-700 break-all">{browseResult.url}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleLearnKnowledge({
                              title: browseResult.page_title || browseResult.url,
                              content: browseResult.summary || "",
                              source_type: "web",
                              source_ref: browseResult.url,
                              auto_build_skill: true,
                            })
                          }
                          className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#111111] text-white text-xs font-semibold"
                        >
                          <Sparkles className="h-3.5 w-3.5" /> Learn &amp; Forge Skill
                        </button>
                      </div>

                      {browseResult.screenshot_url && (
                        <img
                          src={browseResult.screenshot_url}
                          alt={browseResult.page_title}
                          className="w-full rounded-2xl border border-stone-200 object-cover max-h-64"
                        />
                      )}

                      <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200/80 text-xs text-stone-700 leading-relaxed max-h-64 overflow-y-auto">
                        {browseResult.summary}
                      </div>

                      {browseResult.links?.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-bold text-stone-500">Extracted Links</div>
                          <div className="flex flex-wrap gap-1.5">
                            {browseResult.links.slice(0, 8).map((lnk, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => handleBrowseWeb(null, lnk.href)}
                                className="px-2.5 py-1 rounded-full bg-stone-100 hover:bg-stone-200 text-[11px] text-stone-700 truncate max-w-[200px]"
                              >
                                {lnk.text}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Comet Page Copilot Sidebar (5 cols) */}
              <aside className="lg:col-span-5 surface-card rounded-3xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                    <Bot className="h-4 w-4" /> Comet Page Copilot
                  </h3>
                  <span className="text-[10px] font-semibold text-stone-400">
                    {browseResult ? "Page loaded" : "Waiting for page"}
                  </span>
                </div>

                {browseResult && (
                  <div className="flex flex-wrap gap-1.5">
                    {["Summarize key takeaways", "Extract action items & links", "What skills can we learn here?"].map(
                      (q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => handleAskPage(q)}
                          className="px-2.5 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-[11px] font-semibold text-stone-700"
                        >
                          {q}
                        </button>
                      )
                    )}
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAskPage(pageQuestion);
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={pageQuestion}
                    onChange={(e) => setPageQuestion(e.target.value)}
                    disabled={!browseResult}
                    placeholder={browseResult ? "Ask anything about this webpage..." : "Browse a page first..."}
                    className="flex-1 px-3.5 py-2 rounded-full bg-stone-50 border border-stone-200 text-xs focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={!browseResult || askingPage || !pageQuestion.trim()}
                    className="px-4 py-2 rounded-full bg-[#111111] disabled:opacity-40 text-white text-xs font-semibold"
                  >
                    {askingPage ? "..." : "Ask"}
                  </button>
                </form>

                {pageAnswer && (
                  <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 text-xs text-stone-800 whitespace-pre-wrap leading-relaxed space-y-2">
                    <div className="text-[10px] font-bold text-stone-400 uppercase">{pageAnswer.provider}</div>
                    <div>{pageAnswer.answer}</div>
                  </div>
                )}
              </aside>
            </div>
          </div>
        )}

        {/* TAB 3: SKILLS & LEARN (OPUS / CLAUDE SKILLS + KNOWLEDGE BASE) */}
        {tab === "skills" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 fade-up">
            {!isCloudUser && (
            <div className="lg:col-span-7 space-y-4">
              <div className="surface-card rounded-3xl p-6 space-y-4">
                <div>
                  <h2 className="text-lg font-extrabold tracking-tight">Opus &amp; Claude Skills ({skills.length})</h2>
                  <p className="text-xs text-stone-500">
                    Modular specialist skills injected into your AI&apos;s reasoning loop. Toggle active skills or develop new ones.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {skills.map((s) => (
                    <div
                      key={s.id}
                      className="p-4 rounded-2xl bg-stone-50 border border-stone-200 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold">{s.name}</span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-stone-200 text-stone-600">
                            {s.category}
                          </span>
                          <span className="text-[10px] text-stone-400">{s.source}</span>
                        </div>
                        <p className="text-xs text-stone-600">{s.description}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleSkill(s.id)}
                          className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition ${
                            s.is_active
                              ? "bg-[#111111] text-white"
                              : "bg-white border border-stone-200 text-stone-500"
                          }`}
                        >
                          {s.is_active ? "Active" : "Off"}
                        </button>
                        {s.source !== "builtin" && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSkill(s.id)}
                            className="p-1.5 rounded-full text-stone-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Create Custom Skill */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!skillForm.name.trim() || !skillForm.system_prompt.trim()) return;
                  handleCreateSkill(skillForm);
                  setSkillForm({ name: "", category: "Custom", description: "", system_prompt: "" });
                }}
                className="surface-card rounded-3xl p-6 space-y-3"
              >
                <h3 className="text-sm font-extrabold">Develop a New Skill</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <input
                    type="text"
                    required
                    value={skillForm.name}
                    onChange={(e) => setSkillForm({ ...skillForm, name: e.target.value })}
                    placeholder="Skill name (e.g. FastAPI Architect)"
                    className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                  />
                  <input
                    type="text"
                    value={skillForm.category}
                    onChange={(e) => setSkillForm({ ...skillForm, category: e.target.value })}
                    placeholder="Category (Coding, Business, Research)"
                    className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={skillForm.description}
                  onChange={(e) => setSkillForm({ ...skillForm, description: e.target.value })}
                  placeholder="Short description of when to use this skill"
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                />
                <textarea
                  rows={3}
                  required
                  value={skillForm.system_prompt}
                  onChange={(e) => setSkillForm({ ...skillForm, system_prompt: e.target.value })}
                  placeholder="Instructions & standards for this skill..."
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                />
                <button type="submit" className="px-4 py-2 rounded-full bg-[#111111] text-white text-xs font-semibold">
                  Create &amp; Activate Skill
                </button>
              </form>
            </div>
            )}

            {/* Right: Autonomous Knowledge Base (5 cols locally, full width in cloud mode) */}
            <div className={`${isCloudUser ? "lg:col-span-12" : "lg:col-span-5"} space-y-4`}>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!learnForm.title.trim() || !learnForm.content.trim()) return;
                  handleLearnKnowledge(learnForm);
                  setLearnForm({ title: "", content: "", source_type: "note", auto_build_skill: true });
                }}
                className="surface-card rounded-3xl p-6 space-y-3"
              >
                <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                  <BookOpen className="h-4 w-4" /> Teach &amp; Learn
                </h3>
                <input
                  type="text"
                  required
                  value={learnForm.title}
                  onChange={(e) => setLearnForm({ ...learnForm, title: e.target.value })}
                  placeholder="Topic or document title"
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                />
                <textarea
                  rows={4}
                  required
                  value={learnForm.content}
                  onChange={(e) => setLearnForm({ ...learnForm, content: e.target.value })}
                  placeholder="Paste documentation, notes, or domain rules for your AI to learn..."
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                />
                <label className="flex items-center gap-2 text-xs text-stone-700">
                  <input
                    type="checkbox"
                    checked={learnForm.auto_build_skill}
                    onChange={(e) => setLearnForm({ ...learnForm, auto_build_skill: e.target.checked })}
                  />
                  Also forge a reusable Skill from this knowledge
                </label>
                <button type="submit" className="px-4 py-2 rounded-full bg-[#111111] text-white text-xs font-semibold">
                  Save to Knowledge Base
                </button>
              </form>

              <div className="surface-card rounded-3xl p-6 space-y-3">
                <h3 className="text-sm font-extrabold">Learned Knowledge ({knowledge.length})</h3>
                {knowledge.length === 0 ? (
                  <p className="text-xs text-stone-400">
                    Nothing learned yet. Click &ldquo;+ Learn&rdquo; on any AI chat reply or webpage!
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-80 overflow-y-auto">
                    {knowledge.map((k) => (
                      <div key={k.id} className="p-3 rounded-2xl bg-stone-50 border border-stone-200 space-y-1 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold">{k.title}</span>
                          <button onClick={() => handleDeleteKnowledge(k.id)} className="text-stone-400 hover:text-rose-600">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="text-stone-600 line-clamp-3">{k.summary || k.content_text}</p>
                        {k.tags && <div className="text-[10px] text-stone-400">Tags: {k.tags}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: CODE & SELF-EVOLVE STUDIO */}
        {!isCloudUser && tab === "code" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 fade-up">
            {/* Left: Python Workspace Runner (7 cols) */}
            <div className="lg:col-span-7 surface-card rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold tracking-tight">Code &amp; Build Studio</h2>
                  <p className="text-xs text-stone-500">Write, test, and save Python scripts directly in your workspace.</p>
                </div>
                <button
                  type="button"
                  disabled={runningCode}
                  onClick={() => handleRunCode(codeEditor, codeFilename)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111111] hover:bg-stone-800 text-white text-xs font-semibold"
                >
                  <Play className="h-3.5 w-3.5" /> {runningCode ? "Running..." : "Run & Save"}
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <FileCode className="h-4 w-4 text-stone-400" />
                <input
                  type="text"
                  value={codeFilename}
                  onChange={(e) => setCodeFilename(e.target.value)}
                  placeholder="script.py"
                  className="px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200 font-mono text-xs"
                />
              </div>

              <textarea
                rows={11}
                value={codeEditor}
                onChange={(e) => setCodeEditor(e.target.value)}
                className="w-full p-4 rounded-2xl bg-[#111111] text-emerald-300 font-mono text-xs focus:outline-none"
              />

              {codeOutput && (
                <div className="p-4 rounded-2xl bg-stone-900 text-stone-100 font-mono text-xs space-y-1.5">
                  <div className="text-[10px] text-stone-400">
                    Exit Code: {codeOutput.exit_code}{codeOutput.saved_filename ? ` · Saved: ${codeOutput.saved_filename}` : ""}
                  </div>
                  {codeOutput.stdout && <pre className="whitespace-pre-wrap text-emerald-300">{codeOutput.stdout}</pre>}
                  {codeOutput.stderr && <pre className="whitespace-pre-wrap text-rose-400">{codeOutput.stderr}</pre>}
                </div>
              )}

              {codeFiles.length > 0 && (
                <div className="pt-2 border-t border-stone-100">
                  <div className="text-[11px] font-bold text-stone-500 mb-2">Workspace Scripts ({codeFiles.length})</div>
                  <div className="flex flex-wrap gap-1.5">
                    {codeFiles.map((f) => (
                      <span key={f.filename} className="px-2.5 py-1 rounded-full bg-stone-100 text-[11px] font-mono">
                        {f.filename}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right: Self-Evolve & Auto-Heal Diagnostics (5 cols) */}
            <div className="lg:col-span-5 space-y-4">
              <div className="surface-card rounded-3xl p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                    <Cpu className="h-4 w-4 text-emerald-600" /> System Diagnostics
                  </h3>
                  <button
                    type="button"
                    onClick={handleAutoHeal}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-xs font-semibold"
                  >
                    <Wrench className="h-3.5 w-3.5" /> Auto-Heal
                  </button>
                </div>
                <div className="space-y-2">
                  {(diagnostics?.checks || []).map((c, i) => (
                    <div key={i} className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold">{c.name}</div>
                        <div className="text-[11px] text-stone-500">{c.detail}</div>
                      </div>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          c.status === "pass" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!evolvePrompt.trim() || evolving) return;
                  setEvolving(true);
                  try {
                    await handleProposeEvolution(evolvePrompt);
                    setEvolvePrompt("");
                  } finally {
                    setEvolving(false);
                  }
                }}
                className="surface-card rounded-3xl p-6 space-y-3"
              >
                <h3 className="text-sm font-extrabold">Self-Evolve Feature Builder</h3>
                <p className="text-xs text-stone-500">
                  Describe a new backend API capability; the engine verifies AST syntax &amp; creates a Git rollback snapshot.
                </p>
                <textarea
                  rows={3}
                  value={evolvePrompt}
                  onChange={(e) => setEvolvePrompt(e.target.value)}
                  placeholder="e.g. Add an endpoint to summarize daily tasks..."
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                />
                <button
                  type="submit"
                  disabled={evolving || !evolvePrompt.trim()}
                  className="px-4 py-2 rounded-full bg-[#111111] disabled:opacity-40 text-white text-xs font-semibold"
                >
                  {evolving ? "Generating..." : "Propose Evolution"}
                </button>

                {evolutions.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-stone-100 max-h-48 overflow-y-auto">
                    {evolutions.slice(0, 4).map((ev) => (
                      <div key={ev.id} className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs flex items-center justify-between gap-2">
                        <span className="truncate font-medium">{ev.summary || ev.prompt}</span>
                        {ev.status === "proposed" ? (
                          <button
                            type="button"
                            onClick={() => handleApplyEvolution(ev.id)}
                            className="shrink-0 px-2.5 py-1 rounded-full bg-[#111111] text-white text-[10px] font-semibold"
                          >
                            Apply
                          </button>
                        ) : (
                          <span className="text-[10px] font-bold text-emerald-700 uppercase">{ev.status}</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </form>
            </div>
          </div>
        )}

        {/* TAB 5: JOB HUNTER & AUTOMATED REFERRALS (HOPIN-INSPIRED INDIA + GLOBAL) */}
        {tab === "jobs" && (
          <JobHunterWorkspace
            user={user}
            jobData={jobData}
            hiddenRadar={hiddenRadar}
            referrals={referrals}
            documents={documents}
            profileForm={profileForm}
            setProfileForm={setProfileForm}
            handleSaveProfile={handleSaveProfile}
            jobForm={jobForm}
            setJobForm={setJobForm}
            handleAddJob={handleAddJob}
            handleJobStatus={handleJobStatus}
            handleReferralStatus={handleReferralStatus}
            openMailtoDraft={openMailtoDraft}
            openRadarQuery={openRadarQuery}
            jobNotice={jobNotice}
            fileNotice={fileNotice}
            handleFileUpload={handleFileUpload}
            handleDeleteDoc={handleDeleteDoc}
            agentRuns={agentRuns}
            activeRunSnapshot={activeRunSnapshot}
            onRunGlobalJobHunter={onRunGlobalJobHunter}
            onCancelRun={onCancelRun}
            onRecoverRun={onRecoverRun}
            onImportRun={onImportRun}
            onBuildDraftPair={onBuildDraftPair}
            onReadySendEmail={onReadySendEmail}
            onStartJobInterview={handleStartJobInterview}
            onStartJobDeck={handleStartJobDeck}
            onOpenAutofillVault={handleOpenAutofillVault}
            onTailorJob={onTailorJob}
          />
        )}
      </main>

      <UnifiedActionHubModal
        open={allActionsOpen}
        onClose={() => setAllActionsOpen(false)}
        onSelectAction={handleSelectUnifiedAction}
        profile={profileForm}
      />

      <FloatingBotDock
        open={botDockOpen}
        onToggleOpen={setBotDockOpen}
        botMode={dockBotMode}
        onChangeBotMode={setDockBotMode}
        messages={messages}
        sending={sending}
        onSendMessage={(text, pMode) => handleSend(text, { portalMode: pMode })}
        onUploadResumeInChat={(file) => onUploadAndBuild?.(file, { discoverLiveJobs: true, fromChat: true })}
        onOpenAllActions={() => setAllActionsOpen(true)}
        onOpenFullChat={() => setTab("chat")}
        providerLabel={
          hasGeminiKey || hasGroqKey
            ? `${aiProviderPref === "groq" ? "Groq" : "Gemini"} + Live Bots`
            : "Hopin · Workday · Naukri · LinkedIn"
        }
      />
    </div>
  );
}
