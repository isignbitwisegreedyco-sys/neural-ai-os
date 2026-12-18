import React, { useMemo, useState } from "react";
import {
  Activity,
  BookmarkPlus,
  Bot,
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  KeyRound,
  Mail,
  Plug,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Webhook,
} from "lucide-react";
import { buildAutofillBookmarklet } from "../lib/portalAutofill";

export default function PluginsConnectorHub({
  profile = {},
  applicationVault = {},
  hasGeminiKey = false,
  hasGroqKey = false,
  aiProviderPref = "auto",
  onSaveAiKeys,
  companyBoards = [],
  onToggleBoard,
  connectedPlugins = {},
  onUpdatePlugins,
  onTestBackendPlugins,
  onOpenAutofillVault,
  onOpenAuthModal,
}) {
  const [geminiInput, setGeminiInput] = useState("");
  const [groqInput, setGroqInput] = useState("");
  const [pluginPingStatus, setPluginPingStatus] = useState(null);
  const [webhookStatus, setWebhookStatus] = useState("");
  const [copiedId, setCopiedId] = useState("");

  const bookmarkletHref = useMemo(
    () => buildAutofillBookmarklet(applicationVault, profile),
    [applicationVault, profile]
  );

  const enabledBoardsCount = companyBoards.filter((b) => b.enabled).length;

  const copyVal = (id, text) => {
    navigator.clipboard?.writeText(text || "");
    setCopiedId(id);
    setTimeout(() => setCopiedId(""), 1600);
  };

  const handleTestBackendPlugins = async () => {
    try {
      const res = await onTestBackendPlugins?.();
      setPluginPingStatus(res || { status: "active", message: "Backend plugin router reachable." });
    } catch (err) {
      setPluginPingStatus({ status: "error", message: err?.message || "Could not reach backend plugin router." });
    }
  };

  const handleDownloadManifest = () => {
    const manifest = {
      name: "NeuralJobs Career & Hiring OS",
      version: "1.0.0",
      connectors: {
        autofill_bookmarklet: Boolean(connectedPlugins.bookmarklet ?? true),
        ats_feeds_enabled: enabledBoardsCount,
        ai_provider: aiProviderPref,
        email_channel: connectedPlugins.emailChannel || "gmail_compose",
        webhook_event: connectedPlugins.webhookEvent || "job_match",
      },
      webhook_sample_payload: {
        event: connectedPlugins.webhookEvent || "job_match",
        candidate: profile.candidate_name || "Candidate",
        role: profile.target_role || "Software Engineer",
        timestamp: new Date().toISOString(),
      },
    };
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "neuraljobs-plugins-manifest.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleTestWebhook = async () => {
    const raw = (connectedPlugins.webhookUrl || "").trim();
    if (!/^https:\/\//i.test(raw)) {
      setWebhookStatus("Enter a valid public https:// webhook URL (e.g. Zapier, n8n, Slack, Discord).");
      return;
    }
    try {
      setWebhookStatus("Sending test event from browser...");
      await fetch(raw, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: connectedPlugins.webhookEvent || "job_match",
          source: "NeuralJobs Plugins Connector",
          role: profile.target_role || "Software Engineer",
          timestamp: new Date().toISOString(),
        }),
      });
      setWebhookStatus("Dispatched webhook test payload cleanly! Check your automation inbox.");
    } catch (err) {
      setWebhookStatus(err?.message || "Webhook dispatch blocked by network/CORS.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="surface-card rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-indigo-700">
            <Plug className="h-3.5 w-3.5" /> Plugins &amp; Integrations Connector
          </div>
          <h3 className="text-xl font-extrabold tracking-tight text-[#0F172A]">
            Connect AI Brains, Browser Auto-Fill, ATS Feeds, Email &amp; Webhooks in one hub
          </h3>
          <p className="text-xs text-slate-500 max-w-2xl">
            Manage every live connector powering NeuralJobs — browser form injector, free Gemini/Groq keys, Greenhouse/Lever/Ashby feeds, email delivery channels, and custom webhooks.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleTestBackendPlugins}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#0F172A]"
          >
            <Activity className="h-3.5 w-3.5 text-emerald-600" /> Ping Plugin API
          </button>
          <button
            type="button"
            onClick={handleDownloadManifest}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold"
          >
            <Download className="h-3.5 w-3.5" /> Export Manifest
          </button>
        </div>
      </div>

      {pluginPingStatus && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs flex items-center justify-between gap-2">
          <span>
            <strong>Plugin Router ({pluginPingStatus.status}):</strong> {pluginPingStatus.message}
          </span>
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
        </div>
      )}

      {/* Connector Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* 1. AI Brain Connectors */}
        <div className="surface-card rounded-3xl p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="h-9 w-9 rounded-2xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
                <Cpu className="h-4 w-4" />
              </span>
              <div>
                <div className="text-sm font-extrabold text-[#0F172A]">AI Model Connectors</div>
                <div className="text-[11px] text-slate-500">Auto Tools (Free) · Gemini · Groq</div>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              {hasGeminiKey || hasGroqKey ? "Custom Key Connected" : "Free No-Key Live"}
            </span>
          </div>

          <div className="flex gap-1.5 text-xs">
            {[
              { id: "auto", label: "Auto Tools" },
              { id: "gemini", label: "Gemini 2.5 Flash" },
              { id: "groq", label: "Groq Llama 3.3" },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onSaveAiKeys?.({ providerPref: m.id })}
                className={`px-3 py-1.5 rounded-full font-bold transition ${
                  aiProviderPref === m.id ? "bg-[#0F172A] text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSaveAiKeys?.({
                ...(geminiInput.trim() ? { geminiKey: geminiInput } : {}),
                ...(groqInput.trim() ? { groqKey: groqInput } : {}),
              });
              setGeminiInput("");
              setGroqInput("");
            }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs"
          >
            <input
              type="password"
              value={geminiInput}
              onChange={(e) => setGeminiInput(e.target.value)}
              placeholder={hasGeminiKey ? "Gemini key active ✓" : "Gemini API key (optional)..."}
              className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
            />
            <input
              type="password"
              value={groqInput}
              onChange={(e) => setGroqInput(e.target.value)}
              placeholder={hasGroqKey ? "Groq key active ✓" : "Groq API key (optional)..."}
              className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
            />
            <button
              type="submit"
              className="sm:col-span-2 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white font-bold"
            >
              Connect Session AI Keys (Browser Memory Only)
            </button>
          </form>
        </div>

        {/* 2. Browser Auto-Fill Extension / Bookmarklet Connector */}
        <div className="surface-card rounded-3xl p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="h-9 w-9 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <BookmarkPlus className="h-4 w-4" />
              </span>
              <div>
                <div className="text-sm font-extrabold text-[#0F172A]">Browser Form Auto-Fill Plugin</div>
                <div className="text-[11px] text-slate-500">Workday data-automation-id · Greenhouse · Lever · Naukri</div>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Armed
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Zero-password client script that maps Name, Email, Phone, LinkedIn, GitHub, Degree, CTC, Notice Period, and Cover Pitch on external job portals in 1 click.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => copyVal("plg-bookmarklet", bookmarkletHref)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0F172A] text-white text-xs font-bold"
            >
              {copiedId === "plg-bookmarklet" ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedId === "plg-bookmarklet" ? "Copied Plugin!" : "Copy 1-Click Bookmarklet"}
            </button>
            {onOpenAutofillVault && (
              <button
                type="button"
                onClick={onOpenAutofillVault}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-semibold"
              >
                <KeyRound className="h-3.5 w-3.5" /> Configure Mapped Fields
              </button>
            )}
          </div>
        </div>

        {/* 3. Email & Outreach Delivery Connector */}
        <div className="surface-card rounded-3xl p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="h-9 w-9 rounded-2xl bg-sky-50 text-sky-700 flex items-center justify-center">
                <Mail className="h-4 w-4" />
              </span>
              <div>
                <div className="text-sm font-extrabold text-[#0F172A]">Email &amp; Outreach Connectors</div>
                <div className="text-[11px] text-slate-500">Gmail 1-Click Compose · Gmail OAuth · SMTP</div>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Level-3 Safe
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-xs">
            {[
              { id: "gmail_compose", label: "Gmail Compose" },
              { id: "gmail_oauth", label: "Gmail OAuth" },
              { id: "smtp", label: "SMTP Password" },
            ].map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => onUpdatePlugins?.({ emailChannel: ch.id })}
                className={`py-2 px-2 rounded-xl border font-bold text-[11px] transition ${
                  (connectedPlugins.emailChannel || "gmail_compose") === ch.id
                    ? "bg-[#0F172A] text-white border-[#0F172A]"
                    : "bg-slate-50 border-slate-200 text-slate-600"
                }`}
              >
                {ch.label}
              </button>
            ))}
          </div>
          {onOpenAuthModal && (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#0F172A]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Manage Identity Accounts &amp; Sync
            </button>
          )}
        </div>

        {/* 4. ATS Feeds & Webhook Automation Connector */}
        <div className="surface-card rounded-3xl p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="h-9 w-9 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center">
                <Webhook className="h-4 w-4" />
              </span>
              <div>
                <div className="text-sm font-extrabold text-[#0F172A]">Webhook &amp; ATS Feed Connector</div>
                <div className="text-[11px] text-slate-500">Zapier · n8n · Slack · Discord + {enabledBoardsCount} Live ATS Feeds</div>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
              {enabledBoardsCount} Feeds On
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {companyBoards.slice(0, 6).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => onToggleBoard?.(b.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                  b.enabled
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-slate-50 border-slate-200 text-slate-400"
                }`}
              >
                {b.enabled ? "✓ " : ""}{b.company}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2 text-xs">
            <input
              type="url"
              value={connectedPlugins.webhookUrl || ""}
              onChange={(e) => onUpdatePlugins?.({ webhookUrl: e.target.value })}
              placeholder="Optional https://hooks... (Zapier / n8n / Slack)"
              className="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
            />
            <button
              type="button"
              onClick={handleTestWebhook}
              className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-xl bg-[#0F172A] text-white font-bold shrink-0"
            >
              <Send className="h-3 w-3" /> Test Webhook
            </button>
          </div>
          {webhookStatus && <p className="text-[11px] font-medium text-indigo-800">{webhookStatus}</p>}
        </div>
      </div>
    </div>
  );
}
