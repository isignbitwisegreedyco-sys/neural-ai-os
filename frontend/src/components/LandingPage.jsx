import React, { useState } from "react";
import {
  ArrowRight,
  Briefcase,
  Check,
  ChevronDown,
  Clock,
  KeyRound,
  Layers,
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

const CORE_PILLARS = [
  {
    num: "01",
    tag: "Orchestration",
    title: "One-Wish Command Center",
    desc: "Type one goal in plain English. The commander routes work across specialized agents—job discovery, outreach drafting, referral mapping, interview prep, and pitch decks—with a transparent action log.",
    icon: Sparkles,
  },
  {
    num: "02",
    tag: "Discovery",
    title: "Direct ATS & Hidden Job Radar",
    desc: "Scan 24+ direct company Greenhouse & Lever boards, launch one-click X-Ray searches across LinkedIn, Naukri, and X, or paste any raw post to turn it into a scored, ready-to-apply opportunity.",
    icon: Radar,
  },
  {
    num: "03",
    tag: "Execution",
    title: "One-Click Portal Auto-Fill",
    desc: "Keep your resume details, links, and answers in a zero-password vault stored privately in your browser. Use one-click copy chips or the portable bookmarklet to fill applications faster—never blind-submitting.",
    icon: KeyRound,
  },
  {
    num: "04",
    tag: "Preparation",
    title: "AI Interview & Pitch Studio",
    desc: "Practice across 4 structured interview rounds with instant scoring, then present your value with an auto-built 5-slide candidate pitch deck in full-screen present mode.",
    icon: Presentation,
  },
];

const WORKFLOW_STEPS = [
  {
    step: "1",
    title: "Open your workspace",
    desc: "No account wall or setup fees. Everything runs immediately and saves privately in your browser.",
    icon: Zap,
  },
  {
    step: "2",
    title: "Find & shortlist roles",
    desc: "Discover direct company openings and hiring-manager posts before they fill up with thousands of applicants.",
    icon: Briefcase,
  },
  {
    step: "3",
    title: "Review & send with control",
    desc: "Send tailored application emails and warm referral notes directly from your own Gmail after you approve them.",
    icon: UserPlus,
  },
  {
    step: "4",
    title: "Walk in prepared",
    desc: "Run mock interviews with live scoring and share a crisp 5-slide candidate pitch deck when recruiters reply.",
    icon: Mic,
  },
];

const FAQS = [
  {
    q: "Is NeuralJobs really free to use from day one?",
    a: "Yes. Open the workspace and start using the Command Center, Job Pipeline, Radar, Auto-Fill Vault, Interview Partner, and Pitch Deck immediately—no credit card, no sign-up wall, and no paused server.",
  },
  {
    q: "Does it ever send emails or submit forms without my permission?",
    a: "Never. Every application email, referral note, and form fill stays in review mode until you explicitly click to send or submit. You stay in complete control.",
  },
  {
    q: "Where is my data stored?",
    a: "In browser mode, your profile, jobs, vault, and decks stay strictly in your own browser storage (localStorage). We never store your portal passwords, and you can export a full JSON backup anytime.",
  },
  {
    q: "Does it work for roles outside one city or country?",
    a: "Yes. Target India, global remote, hybrid, or visa-sponsored roles anywhere in the world—for engineering, product, design, operations, or any career track.",
  },
];

const COMPANIES = [
  "Stripe",
  "Linear",
  "Figma",
  "Notion",
  "Vercel",
  "Microsoft",
  "Google",
  "Razorpay",
  "Atlassian",
  "Uber",
  "Salesforce",
  "Shopify",
];

export default function LandingPage({ onOpenAuth, onTryDemo }) {
  const [openFaq, setOpenFaq] = useState(0);
  const [demoApplied, setDemoApplied] = useState(false);

  return (
    <div className="min-h-screen bg-[#fafaf9] text-[#111111]">
      {/* Sticky Minimal Company Header */}
      <header className="sticky top-0 z-30 bg-[#fafaf9]/90 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <a href="#" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-[#111111] text-white flex items-center justify-center font-bold text-sm shadow-xs">
              N
            </div>
            <span className="font-bold tracking-tight text-base">NeuralJobs</span>
            <span className="hidden sm:inline-block text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Free &amp; Open
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm text-stone-600 font-medium">
            <a href="#platform" className="hover:text-[#111111] transition">Platform</a>
            <a href="#workflow" className="hover:text-[#111111] transition">How it works</a>
            <a href="#compare" className="hover:text-[#111111] transition">Why NeuralJobs</a>
            <a href="#faq" className="hover:text-[#111111] transition">FAQ</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => onOpenAuth("login")}
              className="hidden sm:inline-flex px-4 py-2 rounded-full text-sm font-semibold text-stone-700 hover:text-[#111111] hover:bg-stone-200/60 transition"
            >
              Personalize
            </button>
            <button
              onClick={onTryDemo}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111111] hover:bg-stone-800 text-white text-sm font-semibold transition shadow-sm"
            >
              Open workspace <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-5 pt-14 pb-20 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6 fade-up">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-stone-200 text-xs font-medium text-stone-700 shadow-xs">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              One career OS · Free forever · No sign-up wall
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight leading-[1.06] text-[#111111]">
              The modern career OS for faster hiring.
            </h1>

            <p className="text-base sm:text-lg text-stone-600 leading-relaxed max-w-xl">
              Discover direct company roles and hidden hiring posts, draft tailored outreach from your own Gmail, auto-fill applications safely, and prepare with mock interviews and pitch decks—in one clean workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={onTryDemo}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#111111] hover:bg-stone-800 text-white text-sm font-semibold shadow-md transition"
              >
                Launch free workspace <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href="#platform"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white hover:bg-stone-100 border border-stone-300 text-[#111111] text-sm font-semibold transition"
              >
                Explore platform
              </a>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 max-w-md border-t border-stone-200/80">
              <div>
                <div className="text-lg font-extrabold tracking-tight">24+</div>
                <div className="text-[11px] text-stone-500 font-medium">Direct ATS boards</div>
              </div>
              <div>
                <div className="text-lg font-extrabold tracking-tight">10</div>
                <div className="text-[11px] text-stone-500 font-medium">Portal auto-fill guides</div>
              </div>
              <div>
                <div className="text-lg font-extrabold tracking-tight">$0</div>
                <div className="text-[11px] text-stone-500 font-medium">To start &amp; use daily</div>
              </div>
            </div>
          </div>

          {/* Interactive Product Preview Card */}
          <div className="lg:col-span-6 flex justify-center lg:justify-end fade-up">
            <div className="w-full max-w-[430px] rounded-[28px] bg-white border border-stone-200 shadow-2xl shadow-stone-900/8 overflow-hidden">
              <div className="px-5 py-4 border-b border-stone-100 flex items-center justify-between bg-white">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-[#111111] text-white flex items-center justify-center font-bold text-sm">
                    N
                  </div>
                  <div>
                    <div className="text-sm font-bold leading-none">Command OS</div>
                    <div className="text-[11px] text-emerald-600 font-medium mt-1 flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Ready · review before sending
                    </div>
                  </div>
                </div>
                <span className="text-[11px] text-stone-400 font-medium">Live preview</span>
              </div>

              <div className="p-4 space-y-3 bg-[#f7f7f5]">
                <div className="bg-white border border-stone-200/90 rounded-2xl rounded-tl-sm p-3.5 text-xs text-stone-700 shadow-xs">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 mb-1">
                    <Clock className="h-3.5 w-3.5" /> Direct hiring post · Matched to your profile
                  </div>
                  Engineering lead at <strong>Stripe</strong> shared a new opening. Shortlisted with tailored outreach and referral drafts ready.
                </div>

                <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#111111]">Product &amp; AI Engineer</div>
                      <div className="text-xs text-stone-500 mt-0.5">Stripe · India / Remote</div>
                    </div>
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      96% Match
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 font-medium">Direct ATS</span>
                    <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 font-medium">Gmail draft ready</span>
                    <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 font-medium">Auto-fill ready</span>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => setDemoApplied(true)}
                      className={`flex-1 py-2.5 rounded-xl text-xs font-semibold transition ${
                        demoApplied
                          ? "bg-emerald-600 text-white"
                          : "bg-[#111111] hover:bg-stone-800 text-white"
                      }`}
                    >
                      {demoApplied ? "Draft prepared ✓" : "Review & apply"}
                    </button>
                    <button
                      onClick={onTryDemo}
                      className="px-3.5 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold transition"
                    >
                      Open app
                    </button>
                  </div>
                </div>

                {demoApplied && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 text-xs text-emerald-900 fade-up">
                    <strong>Human-in-the-loop protected.</strong> Your tailored email opens in Gmail so you inspect and send it yourself.
                  </div>
                )}
              </div>

              <div className="px-4 py-3 bg-white border-t border-stone-100 flex items-center gap-2">
                <div className="flex-1 px-3.5 py-2 rounded-full bg-stone-100 text-xs text-stone-500">
                  “Find remote frontend roles &amp; draft referrals...”
                </div>
                <button
                  onClick={onTryDemo}
                  aria-label="Try command center"
                  className="h-8 w-8 rounded-full bg-[#111111] hover:bg-stone-800 text-white flex items-center justify-center transition"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Company Logo Strip */}
      <section className="border-y border-stone-200/80 bg-white py-7">
        <div className="max-w-6xl mx-auto px-5 text-center space-y-4">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-400">
            Track direct openings &amp; referrals across global engineering and product teams
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm font-bold text-stone-400">
            {COMPANIES.map((c) => (
              <span key={c} className="hover:text-stone-800 transition">{c}</span>
            ))}
          </div>
        </div>
      </section>

      {/* Platform — 4 Core Flagship Pillars */}
      <section id="platform" className="max-w-6xl mx-auto px-5 py-20 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">Platform</p>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Everything you need to land offers—nothing you don&apos;t.
            </h2>
          </div>
          <p className="text-stone-500 text-sm max-w-sm">
            Focused on the four workflows that actually move the needle, without cluttered dashboards or broken plug-ins.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {CORE_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.num} className="surface-card surface-card-hover rounded-3xl p-7 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
                    {item.num} · {item.tag}
                  </span>
                  <div className="h-10 w-10 rounded-2xl bg-stone-100 flex items-center justify-center text-[#111111]">
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
                <h3 className="text-xl font-bold tracking-tight">{item.title}</h3>
                <p className="text-sm text-stone-600 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works — Clean 4-Step Strip */}
      <section id="workflow" className="border-y border-stone-200/80 bg-white py-20">
        <div className="max-w-6xl mx-auto px-5 space-y-10">
          <div className="max-w-xl space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">How it works</p>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              From discovery to offer in four steps.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {WORKFLOW_STEPS.map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.step} className="rounded-2xl border border-stone-200 bg-[#fafaf9] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="h-7 w-7 rounded-full bg-[#111111] text-white text-xs font-bold flex items-center justify-center">
                      {s.step}
                    </span>
                    <Icon className="h-4 w-4 text-stone-500" />
                  </div>
                  <h3 className="text-base font-bold">{s.title}</h3>
                  <p className="text-xs text-stone-600 leading-relaxed">{s.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Comparison Section */}
      <section id="compare" className="max-w-6xl mx-auto px-5 py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-3xl bg-stone-100/90 border border-stone-200 p-7 space-y-4">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">Traditional job hunting</span>
            <h3 className="text-2xl font-bold text-stone-700">Slow, scattered, and repetitive</h3>
            <ul className="space-y-3 text-sm text-stone-600">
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

          <div className="rounded-3xl bg-[#111111] text-white p-7 space-y-4 shadow-xl">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">With NeuralJobs</span>
            <h3 className="text-2xl font-bold">Fast, structured, and under your control</h3>
            <ul className="space-y-3 text-sm text-stone-300">
              <li className="flex items-start gap-2.5">
                <Check className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                Direct ATS boards, X-Ray radar, and post parsing in one command view.
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                Zero-password vault &amp; one-click bookmarklet to speed up every application.
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                Human-reviewed Gmail drafts, scored mock interviews, and a 5-slide pitch deck.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-3xl mx-auto px-5 pb-20 space-y-6">
        <div className="text-center space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">FAQ</p>
          <h2 className="text-3xl font-extrabold tracking-tight">Frequently asked questions</h2>
        </div>
        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="surface-card rounded-2xl overflow-hidden">
                <button
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-semibold text-sm"
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`h-4 w-4 text-stone-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm text-stone-600 leading-relaxed border-t border-stone-100 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Clean Company Footer */}
      <footer className="border-t border-stone-200 bg-white py-16">
        <div className="max-w-5xl mx-auto px-5 space-y-12">
          <div className="rounded-3xl bg-[#111111] text-white p-8 sm:p-12 text-center space-y-5 shadow-xl">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Run your entire job search from one clean workspace.
            </h2>
            <p className="text-stone-300 text-sm sm:text-base max-w-xl mx-auto">
              Zero cost to start. Zero sign-up walls. Built for candidates who want speed without losing control.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                onClick={onTryDemo}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white hover:bg-stone-100 text-[#111111] text-sm font-semibold transition"
              >
                Open free workspace <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => onOpenAuth("login")}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-stone-800 hover:bg-stone-700 text-white text-sm font-semibold transition border border-stone-700"
              >
                Personalize profile
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 border-t border-stone-100 text-xs text-stone-500">
            <div className="flex items-center gap-2">
              <div className="h-6 w-6 rounded-lg bg-[#111111] text-white flex items-center justify-center font-bold text-[11px]">
                N
              </div>
              <span className="font-bold text-[#111111]">NeuralJobs</span>
              <span className="text-stone-400">·</span>
              <span>© 2026 NeuralJobs · MIT Open Source</span>
            </div>
            <div className="flex items-center gap-5">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Privacy-first browser storage
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-stone-500" /> Zero blind sends
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
