import React, { useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Globe,
  Mail,
  MessageCircle,
  Radar,
  Send,
  ShieldCheck,
  Sparkles,
  UserPlus,
  X,
  Zap,
} from "lucide-react";

const HOW_IT_WORKS = [
  {
    num: "01",
    tag: "Hidden jobs",
    title: "See roles before anyone else",
    desc: "The best roles are posted on LinkedIn and X by hiring managers—never on crowded portals. We surface them globally within minutes so you're among the first 5 applicants.",
    icon: Radar,
  },
  {
    num: "02",
    tag: "Apply with me",
    title: "Apply in one tap from your Gmail",
    desc: "Tailors a concise, human email using your real resume and opens it ready to send from your own email—zero generic templates and zero blind sends.",
    icon: Zap,
  },
  {
    num: "03",
    tag: "Warm referrals",
    title: "Get pulled to the top of the pile",
    desc: "Finds employees actively posting #referral at your target companies and drafts a crisp 3-line referral ask you review and approve before sending.",
    icon: UserPlus,
  },
  {
    num: "04",
    tag: "Smart auto-fill",
    title: "Browse & auto-fill any career portal",
    desc: "Paste any application URL to detect fields and auto-fill from your global profile with Level 2 Safe Preview and Level 3 explicit approval.",
    icon: Globe,
  },
];

const FAQS = [
  {
    q: "Does it ever send emails or apply without asking me?",
    a: "Never. Every application email, warm referral, and form submission stays in Level 2 Preview until you explicitly review and approve it.",
  },
  {
    q: "Is this limited to one city or one job role?",
    a: "No. It is 100% global and open to any person, any role, anywhere in the world—remote, hybrid, or on-site. Set your target role and location in seconds.",
  },
  {
    q: "Where do my application emails go out from?",
    a: "Directly from your own email / Gmail with your resume attached, so hiring managers and recruiters reply straight to your inbox.",
  },
  {
    q: "Does it work with my local Llama AI model?",
    a: "Yes. Run it online right here in your browser, or connect the local FastAPI backend to power Neural Copilot privately with Ollama (Llama 3.2) and Playwright.",
  },
];

const GLOBAL_COMPANIES = [
  "Stripe",
  "Linear",
  "Figma",
  "Notion",
  "Vercel",
  "Microsoft",
  "Google",
  "Razorpay",
  "Deloitte",
  "Uber",
  "Salesforce",
  "Shopify",
];

export default function LandingPage({ onOpenAuth, onTryDemo }) {
  const [openFaq, setOpenFaq] = useState(0);
  const [demoApplied, setDemoApplied] = useState(false);

  return (
    <div className="min-h-screen bg-[#fafaf9] text-[#111111]">
      {/* Clean Minimal Navbar */}
      <header className="sticky top-0 z-30 bg-[#fafaf9]/90 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-[#111111] text-white flex items-center justify-center font-bold text-sm">
              N
            </div>
            <span className="font-bold tracking-tight text-base">NeuralJobs</span>
            <span className="hidden sm:inline-block text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Worldwide
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-sm text-stone-600 font-medium">
            <a href="#how-it-works" className="hover:text-[#111111] transition">How it works</a>
            <a href="#why-better" className="hover:text-[#111111] transition">Why NeuralJobs</a>
            <a href="#faq" className="hover:text-[#111111] transition">FAQ</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => onOpenAuth("login")}
              className="px-4 py-2 rounded-full text-sm font-semibold text-stone-700 hover:text-[#111111] hover:bg-stone-200/60 transition"
            >
              Log in
            </button>
            <button
              onClick={() => onOpenAuth("signup")}
              className="px-4 py-2 rounded-full bg-[#111111] hover:bg-stone-800 text-white text-sm font-semibold transition shadow-sm"
            >
              Get started free
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section — Hopin-Inspired Editorial + Interactive Chat Preview */}
      <section className="max-w-6xl mx-auto px-5 pt-14 pb-20 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6 fade-up">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-stone-200 text-xs font-medium text-stone-700 shadow-xs">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Open to any person · any role · anywhere in the world
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-extrabold tracking-tight leading-[1.06] text-[#111111]">
              Get hired before anyone else applies.
            </h1>

            <p className="text-base sm:text-lg text-stone-600 leading-relaxed max-w-xl">
              NeuralJobs finds hidden roles minutes after hiring managers post them on LinkedIn &amp; X, drafts tailored applications from your own Gmail, and connects you with warm referrals—all in one effortless chat.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={() => onOpenAuth("signup")}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#111111] hover:bg-stone-800 text-white text-sm font-semibold shadow-md transition"
              >
                Create free account <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={onTryDemo}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white hover:bg-stone-100 border border-stone-300 text-[#111111] text-sm font-semibold transition"
              >
                Explore live workspace
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-2 text-xs text-stone-500 font-medium">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" /> Zero blind sends
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-4 w-4 text-stone-700" /> Sent from your own Gmail
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-stone-700" /> Works with local Llama 3.2
              </span>
            </div>
          </div>

          {/* Interactive Hopin-Style Live Chat Phone Mockup */}
          <div className="lg:col-span-6 flex justify-center lg:justify-end fade-up">
            <div className="w-full max-w-[410px] rounded-[32px] bg-white border border-stone-200 shadow-2xl shadow-stone-900/8 overflow-hidden">
              {/* Phone Chat Header */}
              <div className="px-5 py-4 border-b border-stone-100 flex items-center justify-between bg-white">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-[#111111] text-white flex items-center justify-center font-bold text-sm">
                    N
                  </div>
                  <div>
                    <div className="text-sm font-bold leading-none">NeuralJobs</div>
                    <div className="text-[11px] text-emerald-600 font-medium mt-1 flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> online · scanning globally
                    </div>
                  </div>
                </div>
                <span className="text-[11px] text-stone-400 font-medium">Today</span>
              </div>

              {/* Chat Thread Preview */}
              <div className="p-4 space-y-3 bg-[#f7f7f5]">
                <div className="bg-white border border-stone-200/90 rounded-2xl rounded-tl-sm p-3.5 text-xs text-stone-700 shadow-xs">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 mb-1">
                    <Clock className="h-3.5 w-3.5" /> Found 4 min after posting · Hidden role
                  </div>
                  Hiring lead at <strong>Stripe</strong> just posted this on LinkedIn. Not on any job portal yet.
                </div>

                {/* Interactive Job Card inside Chat */}
                <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#111111]">AI Product &amp; Ops Specialist</div>
                      <div className="text-xs text-stone-500 mt-0.5">Stripe · Remote (Worldwide)</div>
                    </div>
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      96% Match
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 font-medium">Hidden Post</span>
                    <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 font-medium">First 5 applicants</span>
                    <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 font-medium">Visa / Remote</span>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => setDemoApplied(true)}
                      className={`flex-1 py-2 rounded-xl text-xs font-semibold transition ${
                        demoApplied
                          ? "bg-emerald-600 text-white"
                          : "bg-[#111111] hover:bg-stone-800 text-white"
                      }`}
                    >
                      {demoApplied ? "Applied via Gmail ✓" : "Auto apply"}
                    </button>
                    <button
                      onClick={() => onOpenAuth("signup")}
                      className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold transition"
                    >
                      Referral
                    </button>
                  </div>
                </div>

                {demoApplied && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 text-xs text-emerald-900 fade-up">
                    <strong>Draft ready from your Gmail.</strong> Attached your resume—you&apos;re one of the first 5 applicants!
                  </div>
                )}
              </div>

              {/* Phone Bottom Input Bar */}
              <div className="px-4 py-3 bg-white border-t border-stone-100 flex items-center gap-2">
                <div className="flex-1 px-3.5 py-2 rounded-full bg-stone-100 text-xs text-stone-400">
                  Message NeuralJobs...
                </div>
                <button
                  onClick={() => onOpenAuth("signup")}
                  className="h-8 w-8 rounded-full bg-[#111111] text-white flex items-center justify-center"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Subtle Company Strip */}
      <section className="border-y border-stone-200/80 bg-white py-7">
        <div className="max-w-6xl mx-auto px-5 text-center space-y-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-stone-400">
            Hunt hidden roles &amp; warm referrals at companies worldwide
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm font-bold text-stone-400">
            {GLOBAL_COMPANIES.map((c) => (
              <span key={c} className="hover:text-stone-800 transition">{c}</span>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works — 01 to 04 Editorial Grid */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-5 py-20 space-y-10">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">How it works</p>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Four things NeuralJobs does for you—all in one place.
          </h2>
          <p className="text-stone-600 text-base">
            No bloated dashboards. No endless 30-field forms. Just fast, transparent job hunting built for how hiring actually works today.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {HOW_IT_WORKS.map((item) => {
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

      {/* Why Better: Job Portals vs NeuralJobs */}
      <section id="why-better" className="max-w-6xl mx-auto px-5 pb-20">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-3xl bg-stone-100/90 border border-stone-200 p-7 space-y-4">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">Traditional job portals</span>
            <h3 className="text-2xl font-bold text-stone-700">Why applying on portals feels broken</h3>
            <ul className="space-y-3 text-sm text-stone-600">
              <li className="flex items-start gap-2.5">
                <X className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                Same public listing shown to 1,000+ applicants within hours.
              </li>
              <li className="flex items-start gap-2.5">
                <X className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                Copy-pasting your resume into repetitive ATS forms every night.
              </li>
              <li className="flex items-start gap-2.5">
                <X className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                Weeks of silence followed by automated &ldquo;Unfortunately...&rdquo; rejections.
              </li>
            </ul>
          </div>

          <div className="rounded-3xl bg-[#111111] text-white p-7 space-y-4 shadow-xl">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">With NeuralJobs</span>
            <h3 className="text-2xl font-bold">Early-bird speed + warm referrals</h3>
            <ul className="space-y-3 text-sm text-stone-300">
              <li className="flex items-start gap-2.5">
                <Check className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                Surface direct hiring-manager posts on LinkedIn &amp; X in the first-5 window.
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                One-tap tailored email drafted from your real resume and sent from your Gmail.
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                Warm 3-line referral notes to insiders who already posted #referral.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Clean FAQ Accordion */}
      <section id="faq" className="max-w-3xl mx-auto px-5 pb-20 space-y-6">
        <h2 className="text-3xl font-extrabold tracking-tight text-center">Frequently asked questions</h2>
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

      {/* Final CTA Footer */}
      <footer className="border-t border-stone-200 bg-white py-16">
        <div className="max-w-4xl mx-auto px-5 text-center space-y-5">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Your next role was posted 4 minutes ago.
          </h2>
          <p className="text-stone-600 text-sm sm:text-base">
            Free to start. Open to any role, anywhere in the world.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              onClick={() => onOpenAuth("signup")}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#111111] hover:bg-stone-800 text-white text-sm font-semibold transition"
            >
              Get started free <ArrowRight className="h-4 w-4" />
            </button>
            <button
              onClick={onTryDemo}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-stone-100 hover:bg-stone-200 text-[#111111] text-sm font-semibold transition"
            >
              <MessageCircle className="h-4 w-4" /> Open live workspace
            </button>
          </div>
          <p className="text-xs text-stone-400 pt-6">© 2026 NeuralJobs · Commercial Global AI Career OS</p>
        </div>
      </footer>
    </div>
  );
}
