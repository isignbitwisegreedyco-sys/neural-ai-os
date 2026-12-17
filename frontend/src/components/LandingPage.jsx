import React, { useState } from "react";
import BrandLogo from "./BrandLogo";
import FloatingBotDock from "./FloatingBotDock";
import { buildPortalBotKit } from "../lib/portalAutofill";
import {
  ArrowRight,
  Bot,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileCheck2,
  Globe,
  KeyRound,
  Layers,
  Linkedin,
  Mic,
  Presentation,
  Radar,
  Send,
  ShieldCheck,
  Sparkles,
  UserPlus,
  X,
  Zap,
} from "lucide-react";

const FEATURED_LANDING_BOTS = [
  {
    id: "hopin",
    name: "Hopin Express Bot",
    badge: "ATS + Referrals",
    desc: "Scans live company ATS boards (Groww, Razorpay, Stripe, Figma) and writes paired Apply + Insider notes.",
    samplePrompt: "Find fresh Backend roles at Razorpay or Stripe and draft outreach",
    icon: Sparkles,
    accent: "from-emerald-600 to-teal-700",
  },
  {
    id: "workday",
    name: "Workday ATS Bot",
    badge: "Enterprise Forms",
    desc: "Fills Workday data-automation-id inputs in 1 click and drafts grounded screening & work-auth answers.",
    samplePrompt: "Generate Workday screening answers and myworkdayjobs search links",
    icon: Briefcase,
    accent: "from-indigo-600 to-slate-800",
  },
  {
    id: "naukri",
    name: "Naukri India Bot",
    badge: "India #1 Portal",
    desc: "Builds a 250-char ATS Headline, Key Skills list, India tech-hub search links & Recruiter outreach DMs.",
    samplePrompt: "Optimize my Naukri headline, key skills & Bengaluru recruiter DM",
    icon: Globe,
    accent: "from-amber-600 to-orange-700",
  },
  {
    id: "linkedin",
    name: "LinkedIn Referral Bot",
    badge: "Insiders & <300c Note",
    desc: "Finds alumni/engineers at target companies and drafts crisp <300-char connection notes + referral DMs.",
    samplePrompt: "Write a <300-char LinkedIn connection note and referral DM for Stripe",
    icon: Linkedin,
    accent: "from-sky-600 to-blue-800",
  },
];

const CORE_PILLARS = [
  {
    num: "01",
    tag: "Fresh ATS & Hidden Roles",
    accent: "from-emerald-500/15 to-teal-500/5 text-emerald-700 border-emerald-200",
    title: "Apply First Before 1,000+ Crowds Form",
    desc: "Pulls live openings directly from Greenhouse, Lever, Remotive, and Arbeitnow sorted newest-first with real freshness tags (3h ago, 2d ago) so you reach hiring teams early.",
    icon: Radar,
  },
  {
    num: "02",
    tag: "Resume-to-Vault Autofill",
    accent: "from-indigo-500/15 to-sky-500/5 text-indigo-700 border-indigo-200",
    title: "Upload Once. Stop Re-Typing Across Portals.",
    desc: "Extracts your name, email, phone, LinkedIn, GitHub, college, degree, graduation year, experience, and skills straight into your 1-Click Auto-Fill Vault and portable bookmarklet.",
    icon: KeyRound,
  },
  {
    num: "03",
    tag: "Paired Referral Engine",
    accent: "from-cyan-500/15 to-emerald-500/5 text-cyan-700 border-cyan-200",
    title: "Pre-Written Apply + Warm Insider Outreach",
    desc: "Every discovered role pairs a tailored application email grounded strictly in your resume highlights with company insider outreach links and 3-line referral drafts.",
    icon: UserPlus,
  },
  {
    num: "04",
    tag: "Command OS & Interview Studio",
    accent: "from-violet-500/15 to-indigo-500/5 text-violet-700 border-violet-200",
    title: "Mock Interviews & 5-Slide Pitch Decks",
    desc: "Jump from any job card into a 4-round STAR interview coach with readiness scoring or generate a full-screen 5-slide candidate pitch deck in one click.",
    icon: Presentation,
  },
];

const WORKFLOW_STEPS = [
  {
    step: "1",
    title: "Upload resume once",
    metric: "18+ ATS fields mapped",
    desc: "Upload PDF, DOCX, or TXT once. Every profile field, link, degree, and auto-fill chip populates automatically—zero passwords stored.",
    icon: Zap,
  },
  {
    step: "2",
    title: "Catch fresh drops early",
    metric: "Sorted newest-first",
    desc: "Scan official company ATS boards and public feeds, filter to Fresh <=7d roles, and skip stale 1,000+ applicant listings.",
    icon: Briefcase,
  },
  {
    step: "3",
    title: "Review & send apply + referral",
    metric: "Human-approved send",
    desc: "Edit pre-written recruiter emails and company insider referral notes side-by-side, then open Gmail/LinkedIn or send with Level-3 confirmation.",
    icon: UserPlus,
  },
  {
    step: "4",
    title: "Walk in interview-ready",
    metric: "STAR + 5-slide deck",
    desc: "Launch a tailored 4-round mock interview or full-screen 5-slide value pitch directly from any shortlisted job card.",
    icon: Mic,
  },
];

const FAQS = [
  {
    q: "Is NeuralJobs really free to use without a sign-up wall?",
    a: "Yes. Click Launch free workspace to run live ATS job hunts, parse your resume into the Auto-Fill Vault, generate referrals, practice mock interviews, and build pitch decks immediately with zero credit card or paywall.",
  },
  {
    q: "Does it ever send emails or submit forms without my approval?",
    a: "Never. Every email draft, referral message, and portal auto-fill stays under your review until you explicitly click to send or apply.",
  },
  {
    q: "Where is my resume data and portal info saved?",
    a: "In Free Workspace mode, everything stays privately in your browser's local storage (you can export a full JSON backup anytime). No third-party portal passwords are ever requested or stored.",
  },
  {
    q: "Does it support both India-priority hiring and global remote roles?",
    a: "Yes. Toggle India + Worldwide priority cleanly across company boards (Razorpay, Groww, CRED, Meesho, Swiggy, PhonePe) alongside global remote feeds (Stripe, Figma, Databricks, Vercel, Remotive, Arbeitnow).",
  },
];

const COMPANIES = [
  "Razorpay",
  "Stripe",
  "Figma",
  "Groww",
  "CRED",
  "Meesho",
  "Vercel",
  "Databricks",
  "Swiggy",
  "PhonePe",
  "Anthropic",
  "Notion",
  "Linear",
  "Atlassian",
];

const VAULT_PREVIEW_ROWS = [
  { label: "Full Name & Email", val: "Synced from Resume PDF ✓" },
  { label: "LinkedIn & GitHub", val: "Auto-extracted links ✓" },
  { label: "Degree & Grad Year", val: "B.Tech · 2024 ✓" },
  { label: "1-Click Bookmarklet", val: "Armed for Greenhouse / Workday ✓" },
];

export default function LandingPage({ onOpenAuth, onTryDemo, onTryDemoWithBot }) {
  const [openFaq, setOpenFaq] = useState(0);
  const [heroTab, setHeroTab] = useState("ats");
  const [demoPrepared, setDemoPrepared] = useState(false);
  const [activeWorkflow, setActiveWorkflow] = useState(0);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [botDockOpen, setBotDockOpen] = useState(false);
  const [botMode, setBotMode] = useState("hopin");
  const [botSending, setBotSending] = useState(false);
  const [botMessages, setBotMessages] = useState([
    {
      id: "landing-welcome",
      role: "assistant",
      agent_name: "NeuralJobs AI Bots",
      content:
        "Pick a portal bot above (Hopin, Workday, Naukri, LinkedIn) or ask anything right here — or launch Free Workspace to sync your resume, ⌘K All Actions & Pipeline!",
      created_at: new Date().toISOString(),
    },
  ]);

  const handleLandingBotSend = async (text, pMode = "") => {
    const clean = (text || "").trim();
    if (!clean || botSending) return;
    setBotMessages((prev) => [
      ...prev,
      { id: `lu-${Date.now()}`, role: "user", content: clean, created_at: new Date().toISOString() },
    ]);
    setBotSending(true);
    try {
      const apiBase = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
      const res = await fetch(`${apiBase}/api/ai/agent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: clean,
          portal_mode: pMode || "",
          profile: {
            candidate_name: "Candidate",
            target_role: "Software Engineer",
            target_location: "India & Remote",
            skills_summary: "Python, React, FastAPI, PostgreSQL",
          },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setBotMessages((prev) => [
          ...prev,
          {
            id: `la-${Date.now() + 1}`,
            role: "assistant",
            agent_name: data.provider || "Live Portal AI Bot",
            content: data.reply || "Done!",
            portal_kit: data.actions?.portal_kit || null,
            created_at: new Date().toISOString(),
          },
        ]);
        return;
      }
      throw new Error("Offline fallback");
    } catch {
      const kit = buildPortalBotKit(pMode || "hopin", { target_role: "Software Engineer", target_location: "India & Remote" });
      setBotMessages((prev) => [
        ...prev,
        {
          id: `la-${Date.now() + 1}`,
          role: "assistant",
          agent_name: `${kit.title} (Instant Mode)`,
          content: kit.subtitle,
          portal_kit: { search_links: kit.searchLinks },
          created_at: new Date().toISOString(),
        },
      ]);
    } finally {
      setBotSending(false);
    }
  };

  const launchLandingBotDemo = (portalId, promptText) => {
    setBotMode(portalId);
    setBotDockOpen(true);
    if (promptText) {
      handleLandingBotSend(promptText, portalId);
    }
  };

  const handlePassMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-py * 6).toFixed(2)),
      ry: Number((px * 7).toFixed(2)),
    });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Sticky Frosted Executive Header */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <a href="#" className="group flex items-center gap-2.5">
            <BrandLogo size="md" animated />
            <div className="flex items-center gap-2">
              <span className="font-extrabold tracking-tight text-base text-[#0F172A]">NeuralJobs</span>
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/90">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Express Pass
              </span>
            </div>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm text-slate-600 font-medium">
            <a href="#platform" className="hover:text-[#0F172A] transition">Platform</a>
            <a href="#bots" className="hover:text-[#0F172A] transition">Portal AI Bots</a>
            <a href="#workflow" className="hover:text-[#0F172A] transition">How it works</a>
            <a href="#faq" className="hover:text-[#0F172A] transition">FAQ</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => onOpenAuth("login")}
              className="hidden sm:inline-flex px-4 py-2 rounded-full text-sm font-semibold text-slate-700 hover:text-[#0F172A] hover:bg-slate-100 transition"
            >
              Sign in / Cloud
            </button>
            <button
              onClick={onTryDemo}
              className="cta-shimmer inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-[#0F172A] to-[#1E1B4B] hover:from-[#1E293B] hover:to-[#312E81] text-white text-sm font-semibold transition shadow-sm cursor-pointer"
            >
              Open workspace <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section — Express Career Pass Canvas */}
      <section className="hero-canvas relative overflow-hidden border-b border-slate-200/70">
        <div className="max-w-6xl mx-auto px-5 pt-12 pb-18 lg:pt-18 lg:pb-22">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-6 fade-up">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700 shadow-xs">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Live ATS Discovery · Auto-Fill Vault · Zero Sign-Up Wall
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight leading-[1.05] text-[#0F172A]">
                Get hired before{" "}
                <span className="bg-gradient-to-r from-[#1E1B4B] via-[#0F766E] to-[#10B981] bg-clip-text text-transparent">
                  1,000+ applicants
                </span>{" "}
                crowd the listing.
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                NeuralJobs scans fresh company ATS boards first, parses your resume once into a 1-click portal Auto-Fill Vault, pairs every role with warm referral drafts, and coaches you to the offer.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  onClick={onTryDemo}
                  className="cta-shimmer inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-gradient-to-r from-[#0F172A] via-[#1E1B4B] to-[#0F172A] hover:shadow-lg text-white text-sm font-bold shadow-md transition cursor-pointer"
                >
                  Launch free workspace <ArrowRight className="h-4 w-4" />
                </button>
                <a
                  href="#platform"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white hover:bg-slate-50 border border-slate-300 text-[#0F172A] text-sm font-semibold transition shadow-2xs"
                >
                  See how it works
                </a>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-5 max-w-md border-t border-slate-200/80">
                <div>
                  <div className="text-xl font-extrabold tracking-tight font-mono tabular-nums text-[#0F172A]">24+</div>
                  <div className="text-[11px] text-slate-500 font-medium">Direct ATS boards</div>
                </div>
                <div>
                  <div className="text-xl font-extrabold tracking-tight font-mono tabular-nums text-emerald-700">&lt; 24h</div>
                  <div className="text-[11px] text-slate-500 font-medium">Freshness sorted drops</div>
                </div>
                <div>
                  <div className="text-xl font-extrabold tracking-tight font-mono tabular-nums text-[#0F172A]">100% Free</div>
                  <div className="text-[11px] text-slate-500 font-medium">Open career OS</div>
                </div>
              </div>
            </div>

            {/* Interactive 3D Kinetic Express Career Pass */}
            <div className="lg:col-span-6 flex justify-center lg:justify-end fade-up">
              <div
                onMouseMove={handlePassMove}
                onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
                style={{
                  transform: `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                  transition: "transform 180ms ease-out",
                }}
                className="w-full max-w-[460px] rounded-[28px] bg-white border border-slate-200/90 shadow-2xl shadow-slate-900/12 overflow-hidden"
              >
                {/* Foil Pass Header Banner */}
                <div className="pass-foil relative overflow-hidden px-5 py-4 text-white">
                  <div className="pass-scanline pointer-events-none absolute inset-y-0 left-0 w-1/2" />
                  <div className="relative flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <BrandLogo size="lg" animated />
                      <div>
                        <div className="text-[10px] font-mono uppercase tracking-widest text-emerald-300 font-semibold">
                          Candidate Express Pass · #NJ-04
                        </div>
                        <div className="text-sm font-extrabold tracking-tight">Direct ATS + Referral Lane</div>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-400/15 border border-emerald-400/35 text-emerald-300 text-[10px] font-bold">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                      EARLY ACCESS
                    </span>
                  </div>

                  {/* Queue Advantage Visualizer */}
                  <div className="relative mt-4 pt-3 border-t border-white/10 space-y-1.5 text-[10px]">
                    <div className="flex items-center justify-between text-slate-300">
                      <span>Crowded public board</span>
                      <span className="font-mono text-rose-300">Applicant #1,142 · Buried</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full w-11/12 rounded-full bg-rose-400/45" />
                    </div>
                    <div className="flex items-center justify-between text-emerald-300 font-semibold pt-1">
                      <span>NeuralJobs Express + Insider Note</span>
                      <span className="font-mono">Top 5 · Fresh 3h ago</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full w-1/4 rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300 transition-all duration-700" />
                    </div>
                  </div>
                </div>

                {/* Interactive Stage Switcher inside the Card */}
                <div className="px-4 pt-3 bg-slate-50/90 border-b border-slate-200/70 flex items-center gap-1.5 text-[11px] font-bold">
                  {[
                    { id: "ats", label: "1. Fresh ATS Drop" },
                    { id: "vault", label: "2. 1-Click Vault" },
                    { id: "prep", label: "3. Interview & Pitch" },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setHeroTab(item.id)}
                      className={`px-3 py-2 rounded-t-xl border-b-2 transition cursor-pointer ${
                        heroTab === item.id
                          ? "bg-white text-[#0F172A] border-emerald-500 shadow-2xs"
                          : "text-slate-500 border-transparent hover:text-slate-800"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* Tab Content */}
                <div className="p-4 space-y-3 bg-slate-50/60 min-h-[224px] flex flex-col justify-between">
                  {heroTab === "ats" && (
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3 fade-up">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 inline-flex items-center gap-1">
                              <Clock className="h-2.5 w-2.5" /> Fresh · 3h ago
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                              Greenhouse ATS
                            </span>
                          </div>
                          <div className="text-sm font-extrabold text-[#0F172A]">Software Engineer · Backend &amp; AI</div>
                          <div className="text-xs text-slate-500 mt-0.5">Razorpay · Bengaluru / Hybrid</div>
                        </div>
                        <span className="text-[11px] font-extrabold font-mono px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          94% Match
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-[11px]">
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-semibold">Python · React</span>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-semibold">Apply draft ready</span>
                        <span className="px-2 py-0.5 rounded-md bg-cyan-50 text-cyan-800 font-semibold">Insider link attached</span>
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setDemoPrepared((v) => !v)}
                          className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                            demoPrepared
                              ? "bg-emerald-600 text-white shadow-xs"
                              : "bg-[#0F172A] hover:bg-[#1E1B4B] text-white"
                          }`}
                        >
                          {demoPrepared ? "Apply + Referral Queued ✓" : "Preview Instant Queue"}
                        </button>
                        <button
                          type="button"
                          onClick={onTryDemo}
                          className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs font-bold transition cursor-pointer"
                        >
                          Open live
                        </button>
                      </div>
                    </div>
                  )}

                  {heroTab === "vault" && (
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-2.5 fade-up">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
                          <FileCheck2 className="h-4 w-4 text-emerald-600" /> Auto-Populated Application Vault
                        </span>
                        <span className="text-[10px] font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">
                          0 Passwords Saved
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {VAULT_PREVIEW_ROWS.map((row) => (
                          <div
                            key={row.label}
                            className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70 text-[11px]"
                          >
                            <span className="font-semibold text-slate-700">{row.label}</span>
                            <span className="font-mono text-emerald-700 font-semibold">{row.val}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {heroTab === "prep" && (
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3 fade-up">
                      <div className="flex items-center justify-between gap-3">
                        <div className="space-y-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                            4-Round Mock Interview + 5-Slide Deck
                          </span>
                          <div className="text-sm font-extrabold text-[#0F172A]">
                            Hiring Manager Round @ Razorpay
                          </div>
                          <p className="text-[11px] text-slate-500">
                            STAR rubric checks ownership verbs, latency metrics &amp; architectural trade-offs live.
                          </p>
                        </div>
                        <div className="shrink-0 h-14 w-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col items-center justify-center">
                          <span className="text-base font-extrabold font-mono text-emerald-700 leading-none">88</span>
                          <span className="text-[9px] font-bold text-emerald-600 uppercase mt-0.5">Score</span>
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#0F172A] text-white text-[11px] flex items-center justify-between">
                        <span className="truncate font-medium">Slide 04 · Your 30-60-90 Day Value Plan</span>
                        <button
                          type="button"
                          onClick={onTryDemo}
                          className="shrink-0 px-2.5 py-1 rounded-full bg-emerald-500 hover:bg-emerald-400 text-[#0F172A] font-bold text-[10px] transition cursor-pointer"
                        >
                          Generate yours →
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Bottom Interactive Quick Wish Prompt */}
                  <div className="pt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onTryDemo}
                      className="flex-1 text-left px-3.5 py-2.5 rounded-full bg-white hover:bg-slate-100 border border-slate-200 text-xs text-slate-500 font-medium transition truncate cursor-pointer"
                    >
                      “Hunt React &amp; Python roles in Bengaluru + draft referrals...”
                    </button>
                    <button
                      type="button"
                      onClick={onTryDemo}
                      aria-label="Launch Command OS"
                      className="h-9 w-9 shrink-0 rounded-full bg-gradient-to-r from-[#0F172A] to-[#1E1B4B] hover:from-emerald-600 hover:to-teal-600 text-white flex items-center justify-center transition shadow-xs cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dual-Fade Kinetic Company Boards Marquee */}
      <section className="border-b border-slate-200/80 bg-white py-6 overflow-hidden">
        <div className="max-w-6xl mx-auto px-5 space-y-3">
          <p className="text-center text-[11px] font-bold uppercase tracking-widest text-slate-400">
            Live direct Greenhouse &amp; Lever ATS boards + India &amp; Global hiring teams
          </p>
          <div className="marquee-wrap marquee-mask overflow-hidden">
            <div className="marquee-track items-center gap-10 py-1">
              {[...COMPANIES, ...COMPANIES].map((c, idx) => (
                <span
                  key={`${c}-${idx}`}
                  className="text-sm font-extrabold tracking-tight text-slate-400 hover:text-[#0F172A] transition inline-flex items-center gap-3 whitespace-nowrap"
                >
                  <span>{c}</span>
                  <span className="h-1 w-1 rounded-full bg-emerald-500/60" />
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Platform — 4 Core Flagship Pillars */}
      <section id="platform" className="max-w-6xl mx-auto px-5 py-20 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-extrabold uppercase tracking-widest text-emerald-700">Platform Architecture</p>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F172A]">
              Built to win the speed &amp; signal race.
            </h2>
          </div>
          <p className="text-slate-500 text-sm max-w-sm">
            Four tightly connected career systems replacing cluttered job boards, copy-paste portals, and messy spreadsheets.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {CORE_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.num} className="surface-card surface-card-hover rounded-3xl p-7 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-1 rounded-full border bg-gradient-to-r ${item.accent}`}>
                    {item.num} · {item.tag}
                  </span>
                  <div className="h-10 w-10 rounded-2xl bg-slate-100 flex items-center justify-center text-[#0F172A]">
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
                <h3 className="text-xl font-extrabold tracking-tight text-[#0F172A]">{item.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Featured Multi-Portal AI Bots (Hopin · Workday · Naukri · LinkedIn) */}
      <section id="bots" className="max-w-6xl mx-auto px-5 pb-20 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-extrabold uppercase tracking-widest text-indigo-700 flex items-center gap-1.5">
              <Bot className="h-3.5 w-3.5" /> Portal AI Bots · Accessible Everywhere
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F172A]">
              Hopin, Workday, Naukri &amp; LinkedIn — all from one spot.
            </h2>
          </div>
          <button
            type="button"
            onClick={() => (onTryDemoWithBot ? onTryDemoWithBot("hopin") : onTryDemo())}
            className="self-start inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
          >
            Open All-Actions Hub <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURED_LANDING_BOTS.map((bot) => {
            const Icon = bot.icon;
            return (
              <div key={bot.id} className="surface-card surface-card-hover rounded-3xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`h-9 w-9 rounded-2xl bg-gradient-to-br ${bot.accent} text-white flex items-center justify-center shadow-xs`}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                      {bot.badge}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-[#0F172A]">{bot.name}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{bot.desc}</p>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => launchLandingBotDemo(bot.id, bot.samplePrompt)}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-[11px] font-bold transition cursor-pointer"
                  >
                    <Bot className="h-3 w-3 text-emerald-300" /> Test Bot
                  </button>
                  <button
                    type="button"
                    onClick={() => (onTryDemoWithBot ? onTryDemoWithBot(bot.id) : onTryDemo())}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-[11px] font-semibold transition cursor-pointer"
                  >
                    Workspace →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive 4-Step Pipeline Track */}
      <section id="workflow" className="border-y border-slate-200/80 bg-white py-20">
        <div className="max-w-6xl mx-auto px-5 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-xl space-y-2.5">
              <p className="text-xs font-extrabold uppercase tracking-widest text-indigo-700">How It Works</p>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F172A]">
                From resume upload to offer in four steps.
              </h2>
            </div>
            <div className="text-xs font-mono font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full self-start">
              Stage {activeWorkflow + 1} / 4 · {WORKFLOW_STEPS[activeWorkflow].metric}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {WORKFLOW_STEPS.map((s, idx) => {
              const Icon = s.icon;
              const isActive = activeWorkflow === idx;
              return (
                <button
                  key={s.step}
                  type="button"
                  onMouseEnter={() => setActiveWorkflow(idx)}
                  onClick={() => setActiveWorkflow(idx)}
                  className={`text-left rounded-2xl border p-5 space-y-3 transition-all cursor-pointer ${
                    isActive
                      ? "bg-[#0F172A] text-white border-[#0F172A] shadow-xl -translate-y-0.5"
                      : "bg-[#F8FAFC] text-[#0F172A] border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`h-7 w-7 rounded-full text-xs font-extrabold font-mono flex items-center justify-center ${
                        isActive ? "bg-emerald-400 text-[#0F172A]" : "bg-[#0F172A] text-white"
                      }`}
                    >
                      {s.step}
                    </span>
                    <Icon className={`h-4 w-4 ${isActive ? "text-emerald-300" : "text-slate-500"}`} />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-bold">{s.title}</h3>
                    <p className={`text-xs leading-relaxed ${isActive ? "text-slate-300" : "text-slate-600"}`}>
                      {s.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Comparison Bento */}
      <section id="compare" className="max-w-6xl mx-auto px-5 py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-3xl bg-slate-100/90 border border-slate-200 p-7 space-y-4">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Traditional job hunting</span>
            <h3 className="text-2xl font-extrabold text-slate-700">Slow, scattered, and repetitive</h3>
            <ul className="space-y-3 text-sm text-slate-600">
              <li className="flex items-start gap-2.5">
                <X className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                Applying late to public listings buried under 1,000+ applicants.
              </li>
              <li className="flex items-start gap-2.5">
                <X className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                Re-typing the same resume fields across a dozen different portals.
              </li>
              <li className="flex items-start gap-2.5">
                <X className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                Tracking outreach, referrals, and interview prep in messy spreadsheets.
              </li>
            </ul>
          </div>

          <div className="pass-foil rounded-3xl text-white p-7 space-y-4 shadow-xl border border-indigo-900/50">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">With NeuralJobs Express</span>
              <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-400/15 text-emerald-300 border border-emerald-400/30">
                <CheckCircle2 className="h-3 w-3" /> Verified Ready
              </span>
            </div>
            <h3 className="text-2xl font-extrabold">First in line, zero re-typing, one unified pipeline</h3>
            <ul className="space-y-3 text-sm text-slate-200">
              <li className="flex items-start gap-2.5">
                <Check className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                Fresh ATS drops sorted newest-first alongside company insider outreach notes.
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                Resume upload auto-fills your zero-password Vault &amp; 1-click portal bookmarklet.
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                Launch scored mock interviews &amp; 5-slide pitch decks straight from any role card.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-3xl mx-auto px-5 pb-20 space-y-6">
        <div className="text-center space-y-2">
          <p className="text-xs font-extrabold uppercase tracking-widest text-emerald-700">FAQ</p>
          <h2 className="text-3xl font-extrabold tracking-tight text-[#0F172A]">Frequently asked questions</h2>
        </div>
        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="surface-card rounded-2xl overflow-hidden">
                <button
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-bold text-sm text-[#0F172A] cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Executive Footer Banner */}
      <footer className="border-t border-slate-200 bg-white py-16">
        <div className="max-w-5xl mx-auto px-5 space-y-12">
          <div className="pass-foil rounded-3xl text-white p-8 sm:p-12 text-center space-y-5 shadow-2xl border border-indigo-900/50">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-emerald-300 text-xs font-semibold">
              <Sparkles className="h-3.5 w-3.5" /> Start hunting in under 15 seconds
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Run your entire career pipeline from one Express Pass.
            </h2>
            <p className="text-slate-300 text-sm sm:text-base max-w-xl mx-auto">
              Zero cost to start. Zero sign-up walls. Built for candidates who want early speed without giving up control.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                onClick={onTryDemo}
                className="cta-shimmer inline-flex items-center gap-2 px-6 py-3 rounded-full bg-emerald-500 hover:bg-emerald-400 text-[#0F172A] text-sm font-extrabold transition cursor-pointer"
              >
                Launch free workspace <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => onOpenAuth("login")}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white/10 hover:bg-white/18 text-white text-sm font-semibold transition border border-white/15 cursor-pointer"
              >
                Cloud sign in
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 border-t border-slate-100 text-xs text-slate-500">
            <div className="flex items-center gap-2.5">
              <BrandLogo size="xs" animated={false} />
              <span className="font-extrabold text-[#0F172A]">NeuralJobs</span>
              <span className="text-slate-300">·</span>
              <span>© 2026 NeuralJobs · MIT Open Source</span>
            </div>
            <div className="flex items-center gap-5">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Privacy-first browser storage
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-indigo-600" /> Zero blind sends
              </span>
            </div>
          </div>
        </div>
      </footer>

      <FloatingBotDock
        open={botDockOpen}
        onToggleOpen={setBotDockOpen}
        botMode={botMode}
        onChangeBotMode={setBotMode}
        messages={botMessages}
        sending={botSending}
        onSendMessage={handleLandingBotSend}
        onOpenAllActions={() => (onTryDemoWithBot ? onTryDemoWithBot(botMode || "hopin") : onTryDemo())}
        providerLabel="Live AI Portal Bots (Hopin · Workday · Naukri · LinkedIn)"
      />
    </div>
  );
}
