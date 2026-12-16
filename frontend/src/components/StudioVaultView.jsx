import React from "react";
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Code2,
  FolderOpen,
  Lock,
  Play,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
} from "lucide-react";

export default function StudioVaultView({
  diagnostics,
  healing,
  handleAutoHeal,
  evolvePrompt,
  setEvolvePrompt,
  proposing,
  handleProposeEvolution,
  evolutions,
  applyingId,
  handleApplyEvolution,
  evolveNotice,
  isResumeUpload,
  setIsResumeUpload,
  handleFileUpload,
  fileNotice,
  pasteForm,
  setPasteForm,
  handlePasteContext,
  documents,
  handleDeleteDoc,
  folderInput,
  setFolderInput,
  handleAuthorizeFolder,
  authFolders,
  handleBrowseDir,
  handleRevokeFolder,
  browsedDir,
  handleReadFile,
  readPreview,
  memory,
  memForm,
  setMemForm,
  handleAddMemory,
  handleDeleteMemory,
  permissions,
  handleModeToggle,
}) {
  return (
    <div className="space-y-6 pb-24 animate-spring">
      {/* Row 1: Resume Vault + Self-Evolve Bento */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Resume & Context Vault */}
        <div className="lg:col-span-6 glass-panel rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Upload className="h-4 w-4 text-cyan-400" />
              Resume & Context Vault ({documents.length})
            </h3>
            <label className="flex items-center gap-1.5 text-[11px] opacity-80">
              <input type="checkbox" checked={isResumeUpload} onChange={(e) => setIsResumeUpload(e.target.checked)} />
              Primary Resume
            </label>
          </div>

          {fileNotice && (
            <div className="p-2.5 rounded-xl bg-cyan-400/15 border border-cyan-400/30 text-cyan-300 text-xs">
              {fileNotice}
            </div>
          )}

          <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-white/15 hover:border-cyan-400/60 rounded-2xl cursor-pointer transition bg-slate-950/40">
            <Upload className="h-6 w-6 text-cyan-400 mb-1.5" />
            <span className="text-xs font-semibold">Drop PDF, DOCX, TXT, MD, or Code</span>
            <input
              type="file"
              className="hidden"
              accept=".pdf,.docx,.txt,.md,.csv,.json,.py,.js,.jsx"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileUpload(f, isResumeUpload, "files");
                e.target.value = "";
              }}
            />
          </label>

          <form onSubmit={handlePasteContext} className="space-y-2">
            <input
              type="text"
              required
              value={pasteForm.title}
              onChange={(e) => setPasteForm({ ...pasteForm, title: e.target.value })}
              placeholder="Or paste context title (e.g., My Bio / Resume Summary)"
              className="w-full px-3 py-2 rounded-xl bg-slate-950/60 border border-white/10 text-xs"
            />
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={pasteForm.content}
                onChange={(e) => setPasteForm({ ...pasteForm, content: e.target.value })}
                placeholder="Paste key achievements, skills, or portfolio text..."
                className="flex-1 px-3 py-2 rounded-xl bg-slate-950/60 border border-white/10 text-xs"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-cyan-400 text-slate-950 font-bold text-xs">
                Save
              </button>
            </div>
          </form>

          {documents.length > 0 && (
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {documents.map((d) => (
                <div key={d.id} className="px-3 py-2 rounded-xl bg-slate-950/55 border border-white/10 flex items-center justify-between text-xs">
                  <span className="truncate font-medium">
                    {d.filename} <span className="opacity-50">({d.char_count} chars)</span>
                  </span>
                  <button onClick={() => handleDeleteDoc(d.id)} className="opacity-60 hover:text-rose-400">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Self-Evolve & Live Diagnostics */}
        <div className="lg:col-span-6 glass-panel rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Code2 className="h-4 w-4 text-indigo-400" />
                Self-Evolve & Auto-Heal Studio
              </h3>
              <p className="text-[11px] opacity-65">Health {diagnostics ? `${diagnostics.health_score}%` : "..."}</p>
            </div>
            <button
              onClick={handleAutoHeal}
              disabled={healing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-400 text-slate-950 font-bold text-xs"
            >
              <Wrench className="h-3.5 w-3.5" />
              {healing ? "Healing..." : "Scan & Heal"}
            </button>
          </div>

          {evolveNotice && (
            <div className="p-2.5 rounded-xl bg-cyan-400/15 border border-cyan-400/30 text-cyan-300 text-xs">
              {evolveNotice}
            </div>
          )}

          <div className="space-y-2">
            {(diagnostics?.checks || []).slice(0, 4).map((c) => (
              <div key={c.name} className="p-2.5 rounded-xl bg-slate-950/50 border border-white/10 flex items-start gap-2.5 text-xs">
                {c.status === "pass" ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="font-semibold">{c.name}</div>
                  <div className="text-[11px] opacity-70 truncate">{c.detail}</div>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleProposeEvolution} className="flex gap-2">
            <input
              type="text"
              required
              value={evolvePrompt}
              onChange={(e) => setEvolvePrompt(e.target.value)}
              placeholder="Prompt a new live backend feature..."
              className="flex-1 px-3 py-2 rounded-xl bg-slate-950/60 border border-white/10 text-xs"
            />
            <button
              type="submit"
              disabled={proposing || !evolvePrompt.trim()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 text-slate-950 font-bold text-xs disabled:opacity-40"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {proposing ? "..." : "Evolve"}
            </button>
          </form>

          {evolutions.slice(0, 2).map((ev) => (
            <div key={ev.id} className="p-3 rounded-xl bg-slate-950/60 border border-white/10 flex items-center justify-between gap-2 text-xs">
              <span className="truncate">#{ev.id}: {ev.prompt}</span>
              {ev.status === "proposed" ? (
                <button
                  onClick={() => handleApplyEvolution(ev.id)}
                  disabled={applyingId === ev.id}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-400 text-slate-950 font-bold text-[11px] shrink-0"
                >
                  <Play className="h-3 w-3" /> Apply
                </button>
              ) : (
                <span className="text-[10px] uppercase font-bold text-emerald-400">{ev.status}</span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Row 2: Memory & 4-Level Guardrails + Local Folders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 glass-panel rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Lock className="h-4 w-4 text-cyan-400" />
              4-Level Safety Guardrails
            </h3>
            <div className="flex gap-1">
              {["assistant", "autonomous"].map((mode) => (
                <button
                  key={mode}
                  onClick={() => handleModeToggle(mode)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase ${
                    permissions.autonomy_mode === mode
                      ? "bg-cyan-400 text-slate-950"
                      : "bg-slate-900/70 border border-white/10 opacity-75"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {(permissions.levels || []).map((lvl) => (
              <div key={lvl.level} className="p-3 rounded-2xl bg-slate-950/50 border border-white/10">
                <div className="font-bold text-cyan-400">L{lvl.level} · {lvl.name}</div>
                <div className="text-[11px] opacity-70 mt-1">{lvl.policy}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 glass-panel rounded-3xl p-5 space-y-3">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Brain className="h-4 w-4 text-indigo-400" />
            Persistent Memory ({memory.length})
          </h3>
          <form onSubmit={handleAddMemory} className="flex gap-2">
            <input
              type="text"
              required
              value={memForm.key_name}
              onChange={(e) => setMemForm({ ...memForm, key_name: e.target.value })}
              placeholder="Key"
              className="w-1/3 px-3 py-2 rounded-xl bg-slate-950/60 border border-white/10 text-xs"
            />
            <input
              type="text"
              required
              value={memForm.value}
              onChange={(e) => setMemForm({ ...memForm, value: e.target.value })}
              placeholder="Remembered detail"
              className="flex-1 px-3 py-2 rounded-xl bg-slate-950/60 border border-white/10 text-xs"
            />
            <button type="submit" className="px-3.5 py-2 rounded-xl bg-cyan-400 text-slate-950 font-bold text-xs">
              Add
            </button>
          </form>
          <div className="space-y-1.5 max-h-40 overflow-y-auto">
            {memory.map((m) => (
              <div key={m.id} className="px-3 py-2 rounded-xl bg-slate-950/50 border border-white/10 flex items-center justify-between text-xs">
                <span className="truncate"><strong>{m.key_name}:</strong> {m.value}</span>
                <button onClick={() => handleDeleteMemory(m.id)} className="opacity-60 hover:text-rose-400">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Authorized Local Folders (when running locally) */}
      <div className="glass-panel rounded-3xl p-5 space-y-3">
        <h3 className="text-sm font-bold flex items-center gap-2">
          <FolderOpen className="h-4 w-4 text-cyan-400" />
          Authorized Local Folders
        </h3>
        <form onSubmit={handleAuthorizeFolder} className="grid grid-cols-1 md:grid-cols-4 gap-2 text-xs">
          <input
            type="text"
            required
            value={folderInput.folder_path}
            onChange={(e) => setFolderInput({ ...folderInput, folder_path: e.target.value })}
            placeholder="/path/to/local/folder"
            className="md:col-span-2 px-3 py-2 rounded-xl bg-slate-950/60 border border-white/10"
          />
          <input
            type="text"
            value={folderInput.label}
            onChange={(e) => setFolderInput({ ...folderInput, label: e.target.value })}
            placeholder="Label"
            className="px-3 py-2 rounded-xl bg-slate-950/60 border border-white/10"
          />
          <button type="submit" className="px-3 py-2 rounded-xl bg-cyan-400 text-slate-950 font-bold">
            Authorize
          </button>
        </form>
        {authFolders.map((f) => (
          <div key={f.id} className="px-3 py-2 rounded-xl bg-slate-950/50 border border-white/10 flex items-center justify-between text-xs">
            <span className="truncate font-mono">{f.label} · {f.folder_path}</span>
            <div className="flex gap-2">
              <button onClick={() => handleBrowseDir(f.folder_path)} className="px-2.5 py-1 rounded-lg bg-slate-800 text-cyan-300">
                Browse
              </button>
              <button onClick={() => handleRevokeFolder(f.id)} className="opacity-60 hover:text-rose-400">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
        {browsedDir && (
          <div className="p-3 rounded-2xl bg-slate-950/65 border border-cyan-400/25 max-h-44 overflow-y-auto divide-y divide-white/5 text-xs">
            {browsedDir.entries.map((ent) => (
              <div key={ent.path} className="py-1.5 flex items-center justify-between">
                <span>{ent.is_dir ? `📁 ${ent.name}` : `📄 ${ent.name}`}</span>
                {ent.is_dir ? (
                  <button onClick={() => handleBrowseDir(ent.path)} className="text-cyan-300">Open</button>
                ) : (
                  <button onClick={() => handleReadFile(ent.path, true)} className="text-cyan-300">Ingest</button>
                )}
              </div>
            ))}
          </div>
        )}
        {readPreview && (
          <pre className="p-3 rounded-2xl bg-slate-950/75 border border-emerald-400/25 text-[11px] max-h-36 overflow-y-auto font-mono">
            {readPreview.content.slice(0, 1500)}
          </pre>
        )}
      </div>
    </div>
  );
}
