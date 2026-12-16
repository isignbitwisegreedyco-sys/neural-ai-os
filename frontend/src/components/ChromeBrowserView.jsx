import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Globe,
  Lock,
  Radar,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

export default function ChromeBrowserView({
  hiddenRadar,
  openRadarQuery,
  browserUrl,
  setBrowserUrl,
  browsing,
  browseResult,
  handleBrowseWeb,
  formValues,
  setFormValues,
  handleAutoFillProfile,
  confirmL3,
  setConfirmL3,
  filling,
  handleFillForm,
  fillResult,
  browserNotice,
  browserSessions,
}) {
  const [browserTab, setBrowserTab] = useState("radar");
  const activeScreenshot = fillResult?.screenshot_url || browseResult?.screenshot_url || "";

  const handleOmniboxSubmit = (e) => {
    e.preventDefault();
    const val = browserUrl.trim();
    if (!val) return;
    if (val.includes(".") && !val.includes(" ")) {
      setBrowserTab("inspector");
      handleBrowseWeb(e);
    } else {
      openRadarQuery(val);
    }
  };

  return (
    <div className="glass-panel rounded-[28px] overflow-hidden pb-4 mb-24 animate-spring">
      {/* Chrome-Style Top Window Bar + Tabs */}
      <div className="px-4 pt-3 bg-slate-950/65 border-b border-white/10">
        <div className="flex items-center gap-3 overflow-x-auto">
          <div className="flex items-center gap-1.5 mr-2 shrink-0">
            <span className="h-3 w-3 rounded-full bg-rose-500/80" />
            <span className="h-3 w-3 rounded-full bg-amber-400/80" />
            <span className="h-3 w-3 rounded-full bg-emerald-400/80" />
          </div>

          {[
            { id: "radar", label: "Hidden Jobs Radar", icon: Radar },
            { id: "inspector", label: "Form Auto-Fill Inspector", icon: Globe },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = browserTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setBrowserTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-t-2xl text-xs font-semibold transition shrink-0 ${
                  active
                    ? "bg-slate-900/90 border-t border-x border-white/15 text-cyan-300"
                    : "opacity-65 hover:opacity-100"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Chrome Omnibox Bar */}
        <form onSubmit={handleOmniboxSubmit} className="py-2.5 flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-1 opacity-55">
            <span className="p-1.5 rounded-lg"><ArrowLeft className="h-3.5 w-3.5" /></span>
            <span className="p-1.5 rounded-lg"><ArrowRight className="h-3.5 w-3.5" /></span>
            <span className="p-1.5 rounded-lg"><RefreshCw className="h-3.5 w-3.5" /></span>
          </div>
          <div className="flex-1 flex items-center gap-2 px-3.5 py-2 rounded-full bg-slate-900/85 border border-white/10 focus-within:border-cyan-400/60">
            <Lock className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            <input
              type="text"
              value={browserUrl}
              onChange={(e) => setBrowserUrl(e.target.value)}
              placeholder="Paste any job application URL to inspect forms, or type a live global job search..."
              className="flex-1 bg-transparent text-xs focus:outline-none"
            />
            <Search className="h-3.5 w-3.5 opacity-50 shrink-0" />
          </div>
          <button
            type="submit"
            disabled={browsing}
            className="px-4 py-2 rounded-full bg-gradient-to-r from-cyan-400 to-indigo-500 text-slate-950 font-bold text-xs shrink-0 hover:opacity-95 transition"
          >
            {browsing ? "Scanning..." : "Go"}
          </button>
        </form>
      </div>

      {/* Tab 1: Hidden Jobs Radar (LinkedIn / X / Direct ATS X-Ray) */}
      {browserTab === "radar" && (
        <div className="p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-cyan-400" />
                Live Hidden Jobs Radar · {hiddenRadar.target_role || "Any Role"} ({hiddenRadar.target_location || "Worldwide / Remote"})
              </h3>
              <p className="text-xs opacity-70 mt-0.5">
                Skip crowded job boards—launch fresh 7-day X-Ray searches straight to hiring managers, founders, and official ATS portals.
              </p>
            </div>
            <span className="text-[11px] px-3 py-1 rounded-full bg-emerald-400/15 text-emerald-300 border border-emerald-400/30">
              Active Resume: {hiddenRadar.active_resume || "Ready"}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(hiddenRadar.presets || []).map((preset) => (
              <div
                key={preset.id}
                className="p-5 rounded-3xl bg-slate-950/55 border border-white/10 hover:border-cyan-400/40 transition flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30">
                      {preset.badge}
                    </span>
                    <span className="text-[11px] opacity-65">{preset.platform}</span>
                  </div>
                  <h4 className="text-sm font-bold">{preset.label}</h4>
                  <p className="text-xs opacity-75 leading-relaxed">{preset.why}</p>
                  <div className="p-2.5 rounded-xl bg-slate-900/90 border border-white/10 font-mono text-[11px] text-cyan-300 break-all">
                    {preset.query}
                  </div>
                </div>
                <button
                  onClick={() => openRadarQuery(preset.query)}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950 font-bold text-xs hover:opacity-95 transition"
                >
                  Launch Live Search (Past 7 Days) <ExternalLink className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Form Auto-Fill Inspector */}
      {browserTab === "inspector" && (
        <div className="p-5 space-y-5">
          {browserNotice && (
            <div className="p-3 rounded-2xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-xs">
              {browserNotice}
            </div>
          )}

          {!browseResult ? (
            <div className="p-10 rounded-3xl bg-slate-950/45 border border-white/10 text-center space-y-3">
              <Globe className="h-8 w-8 mx-auto text-cyan-400" />
              <h4 className="text-sm font-bold">Smart Application Form Inspector</h4>
              <p className="text-xs opacity-70 max-w-md mx-auto">
                Enter any application form URL in the Chrome Omnibox above (like <code className="text-cyan-300">httpbin.org/forms/post</code>) and click <strong>Go</strong> to detect fields and auto-fill safely from your Global Profile.
              </p>
              <button
                onClick={handleBrowseWeb}
                className="px-4 py-2 rounded-2xl bg-cyan-400 text-slate-950 font-bold text-xs"
              >
                Inspect Demo Form Now
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="p-5 rounded-3xl bg-slate-950/55 border border-white/10 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold truncate">{browseResult.page_title}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-cyan-400/15 text-cyan-300">
                    {browseResult.engine || "Inspector"}
                  </span>
                </div>
                {activeScreenshot ? (
                  <img src={activeScreenshot} alt="Live page preview" className="w-full rounded-2xl border border-white/10" />
                ) : (
                  <div className="p-4 rounded-2xl bg-slate-900/80 border border-cyan-400/20 text-xs opacity-80">
                    Live form detection & safe Level 2 preview active.
                  </div>
                )}
                <p className="text-xs opacity-75 leading-relaxed">{browseResult.summary}</p>
              </div>

              <div className="p-5 rounded-3xl bg-slate-950/55 border border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold">Detected Fields ({(browseResult.fields || []).length})</h4>
                  <button
                    type="button"
                    onClick={handleAutoFillProfile}
                    className="px-3 py-1.5 rounded-xl bg-cyan-400/15 hover:bg-cyan-400/25 border border-cyan-400/35 text-cyan-300 text-xs font-semibold"
                  >
                    Auto-Fill from Profile
                  </button>
                </div>

                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {(browseResult.fields || []).map((f) => (
                    <div key={f.selector} className="space-y-1">
                      <label className="text-[11px] font-medium opacity-80">
                        {f.label} <span className="opacity-50 font-mono">({f.type})</span>
                      </label>
                      <input
                        type="text"
                        value={formValues[f.selector] || ""}
                        onChange={(e) => setFormValues({ ...formValues, [f.selector]: e.target.value })}
                        placeholder={`Value for ${f.label}`}
                        className="w-full px-3 py-2 rounded-xl bg-slate-900/90 border border-white/10 text-xs focus:border-cyan-400 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-white/10 space-y-3">
                  <label className="flex items-center gap-2 text-xs text-amber-300">
                    <input type="checkbox" checked={confirmL3} onChange={(e) => setConfirmL3(e.target.checked)} />
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    Level 3 Approval: Allow agent to submit this form
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={filling}
                      onClick={() => handleFillForm(false)}
                      className="flex-1 py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-cyan-300 font-bold text-xs"
                    >
                      {filling ? "Filling..." : "Level 2 Safe Preview"}
                    </button>
                    <button
                      type="button"
                      disabled={filling || !confirmL3}
                      onClick={() => handleFillForm(true)}
                      className="flex-1 py-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs"
                    >
                      Fill & Submit (L3)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {browserSessions.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider opacity-60">Recent Browser History</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {browserSessions.slice(0, 4).map((s) => (
                  <div key={s.id} className="px-3 py-2 rounded-xl bg-slate-950/50 border border-white/10 flex items-center justify-between text-xs">
                    <span className="truncate">{s.url}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-400/15 text-cyan-300">{s.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
