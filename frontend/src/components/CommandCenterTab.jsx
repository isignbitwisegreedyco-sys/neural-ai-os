import React, { useEffect, useState } from "react";
import PortalAutofillPanel from "./PortalAutofillPanel";
import PortalBotsHub from "./PortalBotsHub";
import OrgConnectAutomateHub from "./OrgConnectAutomateHub";
import ResumeProfileBuilderHub from "./ResumeProfileBuilderHub";
import AtsResumeStudio from "./AtsResumeStudio";
import PluginsConnectorHub from "./PluginsConnectorHub";
import {
  Bot,
  Briefcase,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Command,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  KeyRound,
  Mail,
  Maximize2,
  Mic,
  Plug,
  Plus,
  Presentation,
  Radar,
  Send,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Wand2,
  X,
} from "lucide-react";
import {
  AGENT_FLEET,
  evaluateInterviewAnswer,
  executeWishCommand,
  generateInterviewSession,
  generatePitchDeck,
  parsePastedJobPost,
} from "../lib/wishCommander";

const QUICK_WISHES = [
  "Portal sign in & auto fill",
  "Hunt jobs and prep apply & referral drafts",
  "Open radar for LinkedIn, Naukri & Instagram",
  "Start mock interview for Stripe",
  "Build pitch deck for Razorpay",
  "Add board Swiggy",
  "Export workspace backup",
];

export default function CommandCenterTab({
  profile,
  jobs = [],
  companyBoards = [],
  publicApis = [],
  radarPortals = [],
  interviewSession,
  pitchDeck,
  agentLogs = [],
  isBrowserMode = false,
  panel: controlledPanel,
  onChangePanel,
  activeResumeName = "",
  autoFillNotice = "",
  onUploadResume,
  onRunAiAgentWish,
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
  onOpenRadarQuery,
  onOpenMailto,
  onNavigateTab,
  onTriggerJobHunt,
  onOpenAllActions,
  onOpenBotDock,
  activePortalBot = "hopin",
  onChangePortalBot,
  onOpenUrlInBrowser,
  connectedOrganizations = [],
  user = null,
  onConnectOrganization,
  onRemoveOrganization,
  onOpenAuthModal,
  hasGeminiKey = false,
  hasGroqKey = false,
  aiProviderPref = "auto",
  onSaveAiKeys,
  connectedPlugins = {},
  atsBuilderDraft = null,
  onScoreResume,
  onSaveAtsDraft,
  onApplyBuiltResume,
  onUpdatePlugins,
  onTestBackendPlugins,
  messages = [],
  sendingChat = false,
  onBuildProfileFromResume,
  onUploadAndBuild,
  onSendChatCommand,
}) {
  const [wish, setWish] = useState("");
  const [runningWish, setRunningWish] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [localPanel, setLocalPanel] = useState("upload");
  const panel = controlledPanel || localPanel;
  const setPanel = (p) => {
    setLocalPanel(p);
    onChangePanel?.(p);
  };
  const [syncingBoards, setSyncingBoards] = useState(false);
  const [selectedAtsJob, setSelectedAtsJob] = useState(null);

  // Paste Post Parser state
  const [pastedText, setPastedText] = useState("");
  const [parsedPreview, setParsedPreview] = useState(null);

  // Add Board form
  const [newBoardCompany, setNewBoardCompany] = useState("");
  const [newBoardProvider, setNewBoardProvider] = useState("greenhouse");

  // Interview Partner state
  const [interviewCompany, setInterviewCompany] = useState("Stripe");
  const [activeQIdx, setActiveQIdx] = useState(0);

  // Pitch Deck state
  const [deckCompany, setDeckCompany] = useState("Razorpay");
  const [presentMode, setPresentMode] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);
  const [copiedId, setCopiedId] = useState("");

  useEffect(() => {
    if (interviewSession?.company) {
      setInterviewCompany(interviewSession.company);
    }
  }, [interviewSession?.company]);

  useEffect(() => {
    if (pitchDeck?.title && pitchDeck.title.includes(" × ")) {
      const comp = pitchDeck.title.split(" × ")[1];
      if (comp) setDeckCompany(comp);
    }
  }, [pitchDeck?.title]);

  const copyText = (id, text) => {
    navigator.clipboard?.writeText(text || "");
    setCopiedId(id);
    setTimeout(() => setCopiedId(""), 1500);
  };

  const handleRunWish = async (override) => {
    const cmd = (override ?? wish).trim();
    if (!cmd || runningWish) return;
    setRunningWish(true);
    setWish("");
    try {
      const res = await executeWishCommand(cmd, {
        profile,
        companyBoards,
        publicApis,
      });
      setLastResult(res);
      onAppendAgentLog?.({
        id: `log-${Date.now()}`,
        wish: cmd,
        summary: res.summary,
        trace: res.trace,
        created_at: new Date().toISOString(),
      });
      if (res.actions?.addBoard) onAddBoard?.(res.actions.addBoard);
      if (res.actions?.updateProfile) onUpdateProfileFields?.(res.actions.updateProfile);
      if (res.actions?.setInterviewSession) {
        onSetInterviewSession?.(res.actions.setInterviewSession);
        setActiveQIdx(0);
      }
      if (res.actions?.setPitchDeck) {
        onSetPitchDeck?.(res.actions.setPitchDeck);
        setSlideIdx(0);
      }
      if (res.actions?.exportBackup) onExportBackup?.();
      if (res.actions?.openAllActions) onOpenAllActions?.();
      if (res.actions?.portalMode) onChangePortalBot?.(res.actions.portalMode);
      if (res.actions?.focusPanel) setPanel(res.actions.focusPanel);
      if (res.actions?.navigateTab) onNavigateTab?.(res.actions.navigateTab);
      if (res.actions?.triggerJobHunt) {
        await onTriggerJobHunt?.();
      } else if (res.actions?.delegateToAi && onRunAiAgentWish) {
        try {
          const aiRes = await onRunAiAgentWish(cmd, res.actions?.portalMode || "");
          if (aiRes) {
            setLastResult({
              summary: aiRes.reply || res.summary,
              provider: aiRes.provider || "",
              trace: (aiRes.tool_trace || []).map((t) => ({
                agent: t.agent,
                status: t.status,
                detail: t.summary || t.detail || "",
              })),
              actions: aiRes.actions || {},
            });
          }
        } catch {
          // Keep router summary cleanly if agent request is unavailable
        }
      }
    } finally {
      setRunningWish(false);
    }
  };

  const handleParsePost = () => {
    const parsed = parsePastedJobPost(pastedText, profile);
    if (!parsed) return;
    setParsedPreview(parsed);
    onAddParsedJob?.(parsed);
    setPastedText("");
  };

  const handleAnswerChange = (qId, value) => {
    if (!interviewSession) return;
    const next = {
      ...interviewSession,
      questions: interviewSession.questions.map((q) => (q.id === qId ? { ...q, answer: value } : q)),
    };
    onSetInterviewSession?.(next);
  };

  const handleScoreAnswer = (q) => {
    if (!interviewSession || !q.answer?.trim()) return;
    const feedback = evaluateInterviewAnswer(q.prompt, q.answer);
    const next = {
      ...interviewSession,
      questions: interviewSession.questions.map((item) => (item.id === q.id ? { ...item, feedback } : item)),
    };
    onSetInterviewSession?.(next);
  };

  const enabledBoardsCount = companyBoards.filter((b) => b.enabled).length;

  const handleLaunchFleetAgent = async (agent) => {
    if (agent.actionType === "all_actions") {
      onOpenAllActions?.();
      return;
    }
    if (agent.actionType === "hunt") {
      setPanel("portals");
      onChangePortalBot?.("hopin");
      await onTriggerJobHunt?.();
      return;
    }
    if (agent.portalMode) {
      onChangePortalBot?.(agent.portalMode);
    }
    if (agent.panel) {
      setPanel(agent.panel);
    }
    if (agent.botPrompt && onOpenBotDock) {
      onOpenBotDock(agent.portalMode || "", agent.botPrompt);
    }
  };

  return (
    <div className="space-y-6 fade-up">
      {/* Full-Screen Pitch Deck Presentation Modal */}
      {presentMode && pitchDeck?.slides?.length > 0 && (
        <div className="fixed inset-0 z-50 bg-[#0d0d0d] text-white flex flex-col justify-between p-6 sm:p-12">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold uppercase tracking-widest text-emerald-400">
              {pitchDeck.title} · Slide {slideIdx + 1} / {pitchDeck.slides.length}
            </div>
            <button
              type="button"
              onClick={() => setPresentMode(false)}
              className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <X className="h-3.5 w-3.5" /> Exit Present
            </button>
          </div>

          <div className="max-w-4xl mx-auto w-full space-y-6">
            <div className="text-xs font-bold tracking-widest uppercase text-stone-400">
              {pitchDeck.slides[slideIdx].num} · {pitchDeck.slides[slideIdx].kicker}
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              {pitchDeck.slides[slideIdx].headline}
            </h1>
            <ul className="space-y-4 pt-2">
              {pitchDeck.slides[slideIdx].bullets.map((b, i) => (
                <li key={i} className="text-base sm:text-xl text-stone-200 flex items-start gap-3">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 mt-2.5 shrink-0" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              disabled={slideIdx === 0}
              onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
              className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30 text-xs font-semibold inline-flex items-center gap-1"
            >
              <ChevronLeft className="h-4 w-4" /> Previous
            </button>
            <div className="flex gap-1.5">
              {pitchDeck.slides.map((s, i) => (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => setSlideIdx(i)}
                  className={`h-2 rounded-full transition-all ${
                    i === slideIdx ? "w-8 bg-emerald-400" : "w-2 bg-white/25"
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              disabled={slideIdx === pitchDeck.slides.length - 1}
              onClick={() => setSlideIdx((i) => Math.min(pitchDeck.slides.length - 1, i + 1))}
              className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30 text-xs font-semibold inline-flex items-center gap-1"
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Hero One-Wish Command Bar */}
      <section className="pass-foil relative overflow-hidden rounded-3xl text-white p-6 sm:p-7 shadow-xl border border-indigo-900/40 space-y-4">
        <div className="pass-scanline pointer-events-none absolute inset-y-0 left-0 w-1/3 opacity-35" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-emerald-400">
              <Wand2 className="h-3.5 w-3.5" /> One-Wish Multi-Agent Commander · Zero-Cost Open Source
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              One command to run all 8 career &amp; website agents.
            </h1>
          </div>
          <div className="relative z-10 flex flex-wrap items-center gap-2">
              {onOpenAllActions && (
              <button
                type="button"
                onClick={onOpenAllActions}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-[#0F172A] text-xs font-extrabold transition"
              >
                <Command className="h-3.5 w-3.5" /> All Actions · ⌘K
              </button>
            )}
            <button
              type="button"
              onClick={() => setPanel("upload")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold transition"
            >
              <Upload className="h-3.5 w-3.5 text-emerald-300" /> Upload &amp; Build Profile
            </button>
            <button
              type="button"
              onClick={() => setPanel("portals")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold transition"
            >
              <Bot className="h-3.5 w-3.5 text-emerald-300" /> Hopin · Workday · Naukri · LinkedIn
            </button>
            {onOpenBotDock && (
              <button
                type="button"
                onClick={() => onOpenBotDock("")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold transition"
              >
                <Sparkles className="h-3.5 w-3.5 text-cyan-300" /> Chatbot Dock
              </button>
            )}
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold transition"
            >
              <Download className="h-3.5 w-3.5" /> Export Backup
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleRunWish();
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <input
            type="text"
            value={wish}
            onChange={(e) => setWish(e.target.value)}
            placeholder='Type any wish: "Hunt React jobs", "Add board Razorpay", "Start mock interview for Stripe", "Build pitch deck"...'
            className="flex-1 px-4 py-3.5 rounded-2xl bg-white/10 border border-white/15 focus:bg-white/15 focus:border-emerald-400 focus:outline-none text-sm text-white placeholder:text-stone-400"
          />
          <button
            type="submit"
            disabled={runningWish || !wish.trim()}
            className="px-6 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-[#111111] font-bold text-sm inline-flex items-center justify-center gap-2 transition"
          >
            <Send className="h-4 w-4" /> {runningWish ? "Routing..." : "Run Wish"}
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_WISHES.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => handleRunWish(q)}
              className="px-3 py-1.5 rounded-full bg-white/8 hover:bg-white/15 border border-white/10 text-[11px] font-medium text-stone-200 transition"
            >
              {q}
            </button>
          ))}
        </div>

        {lastResult && (
          <div className="rounded-2xl bg-white/8 border border-white/12 p-4 space-y-2.5 text-xs">
            <div className="text-stone-100 whitespace-pre-wrap leading-relaxed">{lastResult.summary}</div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap gap-1.5">
                {(lastResult.trace || []).map((t, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-[10px] font-semibold"
                  >
                    <Check className="h-3 w-3" /> {t.agent}: {t.detail}
                  </span>
                ))}
              </div>
              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab("chat")}
                  className="shrink-0 px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white text-[10px] font-bold transition"
                >
                  Open AI Agents Chat →
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 7-Agent Fleet Overview */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold tracking-tight flex items-center gap-1.5">
            <Bot className="h-4 w-4" /> Active Website &amp; Career Agent Fleet ({AGENT_FLEET.length})
          </h2>
          <span className="text-[11px] text-stone-500">
            {enabledBoardsCount} boards active · {jobs.length} roles tracked · {agentLogs.length} runs logged
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {AGENT_FLEET.map((agent) => (
            <button
              key={agent.id}
              type="button"
              onClick={() => handleLaunchFleetAgent(agent)}
              className="surface-card rounded-2xl p-4 space-y-2 flex flex-col justify-between text-left hover:border-indigo-300 hover:shadow-md transition group cursor-pointer"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${agent.color}`}>
                    {agent.name}
                  </span>
                  <span className="h-2 w-2 rounded-full bg-emerald-500" title="Ready" />
                </div>
                <div className="text-xs font-bold text-stone-800">{agent.role}</div>
                <p className="text-[11px] text-stone-500 leading-relaxed">{agent.scope}</p>
              </div>
              <div className="pt-1 text-[11px] font-bold text-indigo-700 group-hover:text-emerald-700 transition">
                {agent.ctaLabel || "Launch Agent"} →
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Need-Based Explore Everything From One Point Strip */}
      <section className="surface-card rounded-3xl p-4 sm:p-5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold tracking-tight text-[#0F172A] flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-emerald-600" /> Explore Everything From One Spot — Pick Your Goal:
          </span>
          {onOpenAllActions && (
            <button
              type="button"
              onClick={onOpenAllActions}
              className="text-[11px] font-bold text-indigo-700 hover:underline"
            >
              Search All 23 Actions (⌘K) →
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-left text-xs">
          {[
            { label: "Upload & Build Profile", sub: "Resume → ATS → Jobs", action: () => setPanel("upload") },
            { label: "ATS Score & Builder", sub: "0-100 Audit + PDF", action: () => setPanel("ats") },
            { label: "Connect Orgs", sub: "1-Click Automate", action: () => setPanel("connect") },
            { label: "Plugins Connector", sub: "Models · Hooks · ATS", action: () => setPanel("plugins") },
            { label: "Portal Bots", sub: "Hopin·Workday·Naukri·IN", action: () => setPanel("portals") },
            { label: "Ready Drafts", sub: `${jobs.length} Roles Queued`, action: () => onNavigateTab?.("jobs") },
            { label: "Auto-Fill Vault", sub: "Workday+ATS Bookmarklet", action: () => setPanel("autofill") },
            { label: "Accounts & Sync", sub: user?.name || "Remember Me", action: () => onOpenAuthModal?.() },
          ].map((tile) => (
            <button
              key={tile.label}
              type="button"
              onClick={tile.action}
              className="p-2.5 rounded-2xl bg-slate-50 hover:bg-[#0F172A] hover:text-white border border-slate-200 transition group cursor-pointer"
            >
              <div className="font-extrabold text-[11px] truncate">{tile.label}</div>
              <div className="text-[10px] text-slate-500 group-hover:text-emerald-300 truncate">{tile.sub}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Sub-Panel Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 pb-3">
        {[
          { id: "upload", label: "Upload Resume & Build Profile", icon: Upload },
          { id: "ats", label: "ATS Score & Resume Builder", icon: FileCheck2 },
          { id: "connect", label: `Connect Orgs & Autopilot (${connectedOrganizations.length})`, icon: Building2 },
          { id: "plugins", label: "Plugins Connector", icon: Plug },
          { id: "portals", label: "Hopin · Workday · Naukri · LinkedIn", icon: Bot },
          { id: "radar", label: "Radar & Paste-Post Parser", icon: Radar },
          { id: "sources", label: `Multi-Portal Boards (${enabledBoardsCount}/${companyBoards.length})`, icon: Briefcase },
          { id: "interview", label: "AI Interview Partner", icon: Mic },
          { id: "autofill", label: "Portal Sign-In & Auto-Fill", icon: KeyRound },
          { id: "deck", label: "5-Slide Pitch Deck", icon: Presentation },
        ].map((item) => {
          const Icon = item.icon;
          const active = panel === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPanel(item.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition ${
                active
                  ? "bg-[#111111] text-white shadow-xs"
                  : "bg-white border border-stone-200 text-stone-600 hover:text-[#111111]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* PANEL -2: UPLOAD RESUME -> AI PROFILE & ATS HEADINGS -> JOB MATCH & LIVE CHAT */}
      {panel === "upload" && (
        <ResumeProfileBuilderHub
          profile={profile}
          applicationVault={applicationVault}
          jobs={jobs}
          atsBuilderDraft={atsBuilderDraft}
          activeResumeName={activeResumeName}
          messages={messages}
          sendingChat={sendingChat}
          onUploadAndBuild={onUploadAndBuild}
          onBuildProfileFromResume={onBuildProfileFromResume}
          onSendChatCommand={onSendChatCommand}
          onOpenAtsStudio={(job) => {
            setSelectedAtsJob(job || null);
            setPanel("ats");
          }}
          onOpenPipeline={() => onNavigateTab?.("jobs")}
          onOpenAutofillVault={() => setPanel("autofill")}
          onOpenBotDock={onOpenBotDock}
        />
      )}

      {/* PANEL -1: SINGLE-CLICK ORGANIZATION & PORTAL AUTOPILOT */}
      {panel === "connect" && (
        <OrgConnectAutomateHub
          profile={profile}
          applicationVault={applicationVault}
          portalSessions={portalSessions}
          connectedOrganizations={connectedOrganizations}
          user={user}
          onConnectOrganization={onConnectOrganization}
          onRemoveOrganization={onRemoveOrganization}
          onTogglePortalSession={onTogglePortalSession}
          onOpenPipeline={() => onNavigateTab?.("jobs")}
          onOpenAutofillVault={() => setPanel("autofill")}
          onLaunchInterviewAndDeck={(comp) => {
            const sess = generateInterviewSession(profile?.target_role, comp, profile);
            const deck = generatePitchDeck(profile?.target_role, comp, profile);
            onSetInterviewSession?.(sess);
            onSetPitchDeck?.(deck);
            setPanel("interview");
          }}
          onOpenUrlInBrowser={onOpenUrlInBrowser}
          onOpenAuthModal={onOpenAuthModal}
          onOpenBotDock={onOpenBotDock}
        />
      )}

      {/* ATS SCORE & SINGLE-COLUMN RESUME BUILDER */}
      {panel === "ats" && (
        <AtsResumeStudio
          profile={profile}
          applicationVault={applicationVault}
          jobs={jobs}
          savedDraft={atsBuilderDraft}
          preselectedJob={selectedAtsJob}
          onSaveDraft={onSaveAtsDraft}
          onScoreResume={onScoreResume}
          onApplyBuiltResume={onApplyBuiltResume}
          onUploadResume={onUploadResume}
        />
      )}

      {/* PLUGINS & INTEGRATIONS CONNECTOR HUB */}
      {panel === "plugins" && (
        <PluginsConnectorHub
          profile={profile}
          applicationVault={applicationVault}
          hasGeminiKey={hasGeminiKey}
          hasGroqKey={hasGroqKey}
          aiProviderPref={aiProviderPref}
          onSaveAiKeys={onSaveAiKeys}
          companyBoards={companyBoards}
          onToggleBoard={onToggleBoard}
          connectedPlugins={connectedPlugins}
          onUpdatePlugins={onUpdatePlugins}
          onTestBackendPlugins={onTestBackendPlugins}
          onOpenAutofillVault={() => setPanel("autofill")}
          onOpenAuthModal={onOpenAuthModal}
        />
      )}

      {/* FEATURED PORTAL BOTS HUB (HOPIN · WORKDAY · NAUKRI · LINKEDIN) */}
      {panel === "portals" && (
        <PortalBotsHub
          profile={profile}
          applicationVault={applicationVault}
          activePortal={activePortalBot}
          onChangePortal={onChangePortalBot}
          onTriggerJobHunt={onTriggerJobHunt}
          onOpenAutofillVault={() => setPanel("autofill")}
          onAskPortalBot={(promptText, portalId) => onOpenBotDock?.(portalId, promptText)}
          onOpenUrlInBrowser={onOpenUrlInBrowser}
        />
      )}

      {/* PANEL 0: PORTAL SIGN-IN & ONE-CLICK AUTO-FILL AGENT */}
      {panel === "autofill" && (
        <PortalAutofillPanel
          profile={profile}
          applicationVault={applicationVault}
          portalSessions={portalSessions}
          activeResumeName={activeResumeName}
          autoFillNotice={autoFillNotice}
          onUploadResume={onUploadResume}
          onUpdateVault={onUpdateVault}
          onTogglePortalSession={onTogglePortalSession}
          onUpdateProfileFields={onUpdateProfileFields}
          onOpenRadarQuery={onOpenRadarQuery}
          onOpenPortalBots={() => setPanel("portals")}
        />
      )}

      {/* PANEL A: RADAR & INSTANT POST PARSER (LinkedIn, Naukri, X, Instagram, Wellfound, Internshala) */}
      {panel === "radar" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 surface-card rounded-3xl p-6 space-y-4">
            <div>
              <h3 className="text-base font-extrabold">1-Click Radar Searches (Zero Unauthorized Scraping)</h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Opens live search across LinkedIn Posts, Naukri, X, Instagram, Wellfound, Internshala, and ATS boards tailored to{" "}
                <strong>{profile?.target_role || "your role"}</strong> ({profile?.target_location || "India / Remote"}).
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {radarPortals.map((rp) => {
                const query = rp.template
                  .replace("{role}", profile?.target_role || "Software Engineer")
                  .replace("{location}", profile?.target_location || "India");
                return (
                  <button
                    key={rp.id}
                    type="button"
                    onClick={() => onOpenRadarQuery?.(query)}
                    className="p-3.5 rounded-2xl bg-stone-50 hover:bg-stone-100 border border-stone-200 text-left space-y-1 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#111111]">{rp.name}</span>
                      <ExternalLink className="h-3.5 w-3.5 text-stone-400 shrink-0" />
                    </div>
                    <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-stone-200 text-stone-600">
                      {rp.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-6 surface-card rounded-3xl p-6 space-y-4">
            <div>
              <h3 className="text-base font-extrabold flex items-center gap-1.5">
                <ClipboardPaste className="h-4 w-4" /> Paste Any LinkedIn / Naukri / Instagram / X Post
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Paste a hiring post you found. The Radar &amp; Post Parser extracts the role, company, email, match score, and builds Ready-to-Send Apply + Referral drafts immediately.
              </p>
            </div>
            <textarea
              rows={5}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="Paste any LinkedIn, Naukri, Instagram, or X hiring post here (e.g. 'We are hiring a Frontend Engineer at Razorpay in Bengaluru — send your resume to hiring@company.com')..."
              className="w-full p-3.5 rounded-2xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#111111] focus:outline-none text-xs"
            />
            <button
              type="button"
              disabled={!pastedText.trim()}
              onClick={handleParsePost}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#111111] hover:bg-stone-800 disabled:opacity-40 text-white text-xs font-semibold"
            >
              <Sparkles className="h-3.5 w-3.5" /> Extract Job + Draft Apply &amp; Referral
            </button>

            {parsedPreview && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-emerald-950">{parsedPreview.title}</div>
                    <div className="text-emerald-800">
                      {parsedPreview.company} · {parsedPreview.location}
                      {parsedPreview.contact_email ? ` · ${parsedPreview.contact_email}` : ""}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white text-emerald-800 font-bold text-[11px]">
                    {parsedPreview.match_score}% Match
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenMailto?.(
                        parsedPreview.details?.application_email?.recipient_email ||
                          parsedPreview.details?.application_email?.to_email ||
                          "",
                        parsedPreview.details?.application_email?.subject || "",
                        parsedPreview.details?.application_email?.body || ""
                      )
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#111111] text-white text-[11px] font-semibold"
                  >
                    <Mail className="h-3 w-3" /> Open Apply Email
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      copyText("ref-parsed", parsedPreview.details?.referral_draft?.body || "")
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-emerald-300 text-emerald-900 text-[11px] font-semibold"
                  >
                    <UserPlus className="h-3 w-3" />
                    {copiedId === "ref-parsed" ? "Copied Referral!" : "Copy Referral Note"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenRadarQuery?.(parsedPreview.details?.referral_draft?.linkedin_query || "")}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-emerald-300 text-emerald-900 text-[11px] font-semibold"
                  >
                    <ExternalLink className="h-3 w-3" /> Find Insiders
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PANEL B: MULTI-PORTAL SOURCES MANAGER (24+ Company Career Boards) */}
      {panel === "sources" && (
        <div className="surface-card rounded-3xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold">Expandable Multi-Portal Company Boards ({companyBoards.length})</h3>
              <p className="text-xs text-stone-500">
                Includes India &amp; Global tech boards (Groww, Meesho, CRED, Razorpay, Swiggy, PhonePe, Stripe, Figma, Databricks, Anthropic, Vercel, etc.). Add any Greenhouse or Lever company below.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={syncingBoards || enabledBoardsCount === 0}
                onClick={async () => {
                  if (!onTriggerJobHunt) return;
                  setSyncingBoards(true);
                  try {
                    await onTriggerJobHunt();
                    onNavigateTab?.("jobs");
                  } finally {
                    setSyncingBoards(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold"
              >
                {syncingBoards ? "Scanning Boards..." : "Run Live ATS Hunt Now"}
              </button>
              <form
                onSubmit={(e) => {
                e.preventDefault();
                if (!newBoardCompany.trim()) return;
                const slug = newBoardCompany.trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
                onAddBoard?.({
                  id: `${newBoardProvider}-${slug}-${Date.now()}`,
                  company: newBoardCompany.trim(),
                  provider: newBoardProvider,
                  slug,
                  region: "Custom",
                  enabled: true,
                });
                setNewBoardCompany("");
              }}
              className="flex flex-wrap items-center gap-2 text-xs"
            >
              <select
                value={newBoardProvider}
                onChange={(e) => setNewBoardProvider(e.target.value)}
                className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 font-semibold"
              >
                <option value="greenhouse">Greenhouse</option>
                <option value="lever">Lever</option>
              </select>
              <input
                type="text"
                value={newBoardCompany}
                onChange={(e) => setNewBoardCompany(e.target.value)}
                placeholder="Company name (e.g. Zomato)"
                className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#111111] text-white font-semibold"
              >
                <Plus className="h-3.5 w-3.5" /> Add Board
              </button>
            </form>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {companyBoards.map((b) => (
              <div
                key={b.id}
                className={`p-3 rounded-2xl border flex items-center justify-between gap-2 text-xs transition ${
                  b.enabled ? "bg-emerald-50/60 border-emerald-200" : "bg-stone-50 border-stone-200 opacity-70"
                }`}
              >
                <div className="min-w-0">
                  <div className="font-bold truncate">{b.company}</div>
                  <div className="text-[10px] text-stone-500">
                    {b.provider} · {b.region}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleBoard?.(b.id)}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                      b.enabled ? "bg-[#111111] text-white" : "bg-white border border-stone-300 text-stone-600"
                    }`}
                  >
                    {b.enabled ? "On" : "Off"}
                  </button>
                  {b.region === "Custom" && (
                    <button
                      type="button"
                      onClick={() => onRemoveBoard?.(b.id)}
                      className="p-1 text-stone-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PANEL C: AI INTERVIEW PARTNER (Interactive Mock Interviews + STAR Scoring) */}
      {panel === "interview" && (
        <div className="surface-card rounded-3xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold">AI Mock Interview Partner</h3>
              <p className="text-xs text-stone-500">
                Practice Technical, Behavioral (STAR), and Hiring Manager rounds with instant structured feedback and follow-ups.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <input
                type="text"
                value={interviewCompany}
                onChange={(e) => setInterviewCompany(e.target.value)}
                placeholder="Target company"
                className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
              />
              <button
                type="button"
                onClick={() => {
                  const sess = generateInterviewSession(profile?.target_role, interviewCompany, profile);
                  onSetInterviewSession?.(sess);
                  setActiveQIdx(0);
                }}
                className="px-4 py-2 rounded-full bg-[#111111] text-white font-semibold"
              >
                New Mock Session
              </button>
            </div>
          </div>

          {!interviewSession ? (
            <div className="py-10 text-center space-y-3">
              <Mic className="h-8 w-8 mx-auto text-stone-400" />
              <p className="text-xs text-stone-500">Click &ldquo;New Mock Session&rdquo; or wish &ldquo;Start mock interview&rdquo; above.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {interviewSession.questions.map((q, idx) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setActiveQIdx(idx)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                      activeQIdx === idx
                        ? "bg-[#111111] text-white"
                        : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                    }`}
                  >
                    Q{idx + 1} · {q.round} {q.feedback ? `(${q.feedback.score}%)` : ""}
                  </button>
                ))}
              </div>

              {(() => {
                const q = interviewSession.questions[activeQIdx];
                if (!q) return null;
                return (
                  <div className="p-5 rounded-2xl bg-stone-50 border border-stone-200 space-y-3">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
                      {q.round} · {interviewSession.role} @ {interviewSession.company}
                    </div>
                    <div className="text-sm font-bold text-[#111111]">{q.prompt}</div>
                    <div className="text-xs text-stone-500 bg-white px-3 py-2 rounded-xl border border-stone-200">
                      <strong>Coach Tip:</strong> {q.tip}
                    </div>
                    <textarea
                      rows={5}
                      value={q.answer || ""}
                      onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                      placeholder="Type your answer here (include situation, what you built/owned, numbers/metrics, and trade-offs)..."
                      className="w-full p-3.5 rounded-2xl bg-white border border-stone-200 focus:border-[#111111] focus:outline-none text-xs"
                    />
                    <button
                      type="button"
                      disabled={!q.answer?.trim()}
                      onClick={() => handleScoreAnswer(q)}
                      className="px-5 py-2 rounded-full bg-[#111111] disabled:opacity-40 text-white text-xs font-semibold"
                    >
                      Score My Answer
                    </button>

                    {q.feedback && (
                      <div className="p-4 rounded-2xl bg-white border border-stone-200 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold">Readiness Score</span>
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                            {q.feedback.score} / 100
                          </span>
                        </div>
                        {q.feedback.strengths.length > 0 && (
                          <div>
                            <div className="font-bold text-emerald-700">Strengths</div>
                            <ul className="list-disc pl-4 text-stone-600">
                              {q.feedback.strengths.map((s, i) => <li key={i}>{s}</li>)}
                            </ul>
                          </div>
                        )}
                        {q.feedback.improvements.length > 0 && (
                          <div>
                            <div className="font-bold text-amber-700">To Make It Stronger</div>
                            <ul className="list-disc pl-4 text-stone-600">
                              {q.feedback.improvements.map((s, i) => <li key={i}>{s}</li>)}
                            </ul>
                          </div>
                        )}
                        <div className="pt-1 text-stone-700 italic">{q.feedback.follow_up}</div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {/* PANEL D: 5-SLIDE CANDIDATE PITCH DECK STUDIO */}
      {panel === "deck" && (
        <div className="surface-card rounded-3xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold">5-Slide Candidate Pitch Deck Studio</h3>
              <p className="text-xs text-stone-500">
                Stand out from plain resumes with a crisp 5-slide value pitch and full-screen presentation mode.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="text"
                value={deckCompany}
                onChange={(e) => setDeckCompany(e.target.value)}
                placeholder="Target company"
                className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
              />
              <button
                type="button"
                onClick={() => {
                  const d = generatePitchDeck(profile?.target_role, deckCompany, profile);
                  onSetPitchDeck?.(d);
                  setSlideIdx(0);
                }}
                className="px-4 py-2 rounded-full bg-[#111111] text-white font-semibold"
              >
                Generate 5 Slides
              </button>
              {pitchDeck && (
                <>
                  <button
                    type="button"
                    onClick={() => setPresentMode(true)}
                    className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                  >
                    <Maximize2 className="h-3.5 w-3.5" /> Present Full-Screen
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        "deck-md",
                        pitchDeck.slides
                          .map((s) => `## ${s.num} ${s.kicker}: ${s.headline}\n${s.bullets.map((b) => `- ${b}`).join("\n")}`)
                          .join("\n\n")
                      )
                    }
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-stone-100 hover:bg-stone-200 font-semibold"
                  >
                    <Copy className="h-3.5 w-3.5" /> {copiedId === "deck-md" ? "Copied!" : "Copy Markdown"}
                  </button>
                </>
              )}
            </div>
          </div>

          {!pitchDeck ? (
            <div className="py-10 text-center space-y-3">
              <Presentation className="h-8 w-8 mx-auto text-stone-400" />
              <p className="text-xs text-stone-500">Click &ldquo;Generate 5 Slides&rdquo; or wish &ldquo;Build pitch deck for Stripe&rdquo; above.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {pitchDeck.slides.map((s, idx) => (
                <div
                  key={s.num}
                  onClick={() => {
                    setSlideIdx(idx);
                    setPresentMode(true);
                  }}
                  className="cursor-pointer rounded-2xl bg-[#111111] text-white p-5 space-y-3 hover:ring-2 hover:ring-emerald-400 transition"
                >
                  <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                    {s.num} · {s.kicker}
                  </div>
                  <div className="text-sm font-extrabold leading-snug">{s.headline}</div>
                  <ul className="space-y-1.5 text-[11px] text-stone-300">
                    {s.bullets.map((b, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
