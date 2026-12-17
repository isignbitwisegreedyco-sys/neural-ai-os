export const AGENT_FLEET = [
  {
    id: "commander",
    name: "All-Actions Commander",
    role: "One-Spot Orchestrator & Chat Hub",
    scope: "Open the unified ⌘K All-Actions Spot or run multi-step workflows across Hopin, Workday, Naukri & LinkedIn.",
    color: "bg-[#111111] text-white",
    actionType: "all_actions",
    ctaLabel: "Open One-Spot Hub",
  },
  {
    id: "job_scout",
    name: "Hopin Express Scout",
    role: "24+ Company Boards & Public APIs",
    scope: "Scans live Greenhouse/Lever boards (Groww, Meesho, CRED, Razorpay, Stripe, Figma) and pairs drafts.",
    color: "bg-emerald-600 text-white",
    actionType: "hunt",
    portalMode: "hopin",
    ctaLabel: "Run Live Hunt",
  },
  {
    id: "portal_bots",
    name: "Workday · Naukri · LinkedIn",
    role: "Featured Portal Bot Switcher",
    scope: "Switch between Workday ATS answers, Naukri India headline/DMs, LinkedIn referrals & Hopin Express.",
    color: "bg-indigo-600 text-white",
    panel: "portals",
    portalMode: "workday",
    ctaLabel: "Open Portal Bots",
  },
  {
    id: "radar_parser",
    name: "Radar & Post Parser",
    role: "LinkedIn / Naukri / X / Instagram Extractor",
    scope: "Runs X-Ray searches without scraping and parses pasted hiring posts into ready-to-apply cards.",
    color: "bg-blue-600 text-white",
    panel: "radar",
    ctaLabel: "Open Radar & Parser",
  },
  {
    id: "referral_agent",
    name: "LinkedIn Warm Referrer",
    role: "Insider Outreach & Alumni Finder",
    scope: "Crafts <300c LinkedIn connection notes, referral DMs, and alumni/employee lookup links per company.",
    color: "bg-violet-600 text-white",
    panel: "portals",
    portalMode: "linkedin",
    botPrompt: "Find warm referrers & write my LinkedIn connection note and referral DM",
    ctaLabel: "Launch Referral Bot",
  },
  {
    id: "interview_partner",
    name: "AI Interview Partner",
    role: "Interactive Mock Interview Coach",
    scope: "Runs tailored Technical, Behavioral (STAR), and Hiring Manager mock interviews with live answer scoring.",
    color: "bg-rose-600 text-white",
    panel: "interview",
    ctaLabel: "Start Mock Interview",
  },
  {
    id: "deck_site_manager",
    name: "Pitch Deck & AI Browser",
    role: "5-Slide Candidate Deck & Page Copilot",
    scope: "Generates full-screen candidate pitch decks and opens Comet Page Copilot to inspect live career pages.",
    color: "bg-cyan-700 text-white",
    panel: "deck",
    ctaLabel: "Build Pitch Deck",
  },
  {
    id: "portal_auth_agent",
    name: "Workday & ATS Auto-Fill",
    role: "1-Click Bookmarklet & Vault",
    scope: "Tracks signed-in portals (zero passwords stored) and generates a Workday data-automation-id Bookmarklet.",
    color: "bg-amber-600 text-white",
    panel: "autofill",
    ctaLabel: "Open Auto-Fill Vault",
  },
];

export function buildMailtoUrl(to, subject, body) {
  return `mailto:${encodeURIComponent((to || "").trim())}?subject=${encodeURIComponent(
    (subject || "").trim()
  )}&body=${encodeURIComponent((body || "").trim())}`;
}

export function scoreJobMatch(jobText, profile) {
  const skills = (profile?.skills_summary || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 1);
  const roleTokens = (profile?.target_role || "")
    .toLowerCase()
    .split(/[^a-z0-9+#]+/)
    .filter((t) => t.length > 2 && !["any", "role", "suitable"].includes(t));

  const hay = (jobText || "").toLowerCase();
  const matchedSkills = skills.filter((s) => hay.includes(s));
  const roleHits = roleTokens.filter((t) => hay.includes(t));

  let score = 58;
  if (skills.length) {
    score += Math.min(28, Math.round((matchedSkills.length / Math.max(1, Math.min(skills.length, 6))) * 28));
  }
  if (roleTokens.length) {
    score += Math.min(14, Math.round((roleHits.length / roleTokens.length) * 14));
  }
  return {
    score: Math.min(99, Math.max(45, score)),
    matchedSkills,
  };
}

export function buildApplicationDraft(job, profile) {
  const name = profile?.candidate_name || "Candidate";
  const role = job.title || profile?.target_role || "Open Role";
  const company = job.company || "your team";
  const skills = (profile?.skills_summary || "relevant engineering and product skills")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 5)
    .join(", ");
  const subject = `Application for ${role} at ${company} — ${name}`;
  const body = [
    `Hi ${company} Hiring Team,`,
    "",
    `I saw the ${role} opening${job.location ? ` (${job.location})` : ""} and would love to be considered.`,
    `My background covers ${skills}, and I can contribute immediately (${profile?.availability || "Immediate"} availability).`,
    job.matched_skills?.length ? `Key overlap with your role: ${job.matched_skills.join(", ")}.` : "",
    "",
    "I have attached my resume and would welcome a brief 15-minute conversation.",
    "",
    `Best regards,\n${name}${profile?.candidate_email ? `\n${profile.candidate_email}` : ""}`,
  ]
    .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
    .join("\n");

  const toEmail = job.contact_email || "";
  return {
    to_email: toEmail,
    recipient_email: toEmail,
    subject,
    body,
    mailto_url: buildMailtoUrl(toEmail, subject, body),
  };
}

export function buildReferralDraft(job, profile) {
  const name = profile?.candidate_name || "Candidate";
  const role = job.title || "Open Role";
  const company = job.company || "your company";
  const skills = (profile?.skills_summary || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(", ");
  const subject = `Quick referral ask: ${role} at ${company}`;
  const body = [
    "Hi there — hope your week is going well!",
    `I noticed ${company} is hiring for ${role} and my background in ${skills || "this domain"} aligns closely with the role.`,
    "Would you be open to referring me or pointing me to the hiring lead? Happy to share my resume and a 2-line blurb to make it effortless.",
    `Thanks so much, ${name}`,
  ].join("\n\n");

  const alumniPart = profile?.college ? ` "${profile.college}"` : "";
  const query = `site:linkedin.com/in "${company}"${alumniPart} ("${role}" OR "Manager" OR "Lead" OR "Engineer") -recruiter -HR`;

  return {
    subject,
    body,
    linkedin_query: query,
    mailto_url: buildMailtoUrl("", subject, body),
  };
}

/**
 * Parse any pasted job post from LinkedIn, Naukri, Instagram, X, or WhatsApp into a structured job card.
 */
export function parsePastedJobPost(rawText, profile) {
  const text = (rawText || "").trim();
  if (!text) return null;

  const emailMatch = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);

  const companyMatch =
    text.match(/(?:at|@|join)\s+([A-Z][A-Za-z0-9&.\- ]{1,36})/) ||
    text.match(/company\s*[:\-]\s*([A-Za-z0-9&.\- ]{2,40})/i);
  const roleMatch =
    text.match(/(?:hiring(?:\s+for)?|looking\s+for|role\s*[:\-]|position\s*[:\-])\s*(?:a\s+|an\s+)?([A-Za-z0-9 /+.#\-]{3,65})/i);
  const locMatch =
    text.match(/(?:location\s*[:\-]\s*|in\s+)(Bengaluru|Bangalore|Mumbai|Delhi|NCR|Hyderabad|Pune|Chennai|Gurugram|Noida|India|Remote|Hybrid|London|New York|San Francisco|Dubai|Singapore)/i);

  const title = (roleMatch?.[1] || lines[0] || profile?.target_role || "Pasted Opportunity")
    .replace(/[.!,;:]+$/, "")
    .slice(0, 90);
  const company = (companyMatch?.[1] || "Hiring Team").replace(/[.!,;:]+$/, "").trim().slice(0, 50);
  const location = locMatch?.[1] || profile?.target_location || "India / Remote";
  const { score, matchedSkills } = scoreJobMatch(text, profile);

  const job = {
    id: `post-${Date.now()}`,
    title,
    company,
    location,
    source: "Pasted Social / Portal Post",
    source_url: "",
    contact_email: emailMatch?.[0] || "",
    status: "ready_to_send",
    match_score: score,
    matched_skills: matchedSkills,
    notes: text.slice(0, 500),
    created_at: new Date().toISOString(),
  };

  job.details = {
    application_email: buildApplicationDraft(job, profile),
    referral_draft: buildReferralDraft(job, profile),
  };
  return job;
}

/**
 * Interactive AI Mock Interview Partner (covers technical, behavioral STAR, and hiring-manager rounds).
 */
export function generateInterviewSession(role, company = "Target Company", profile = {}) {
  const cleanRole = (role || profile.target_role || "Software Engineer").trim();
  const cleanCompany = (company || "your target company").trim();
  const topSkill = (profile.skills_summary || "System Design").split(",")[0]?.trim() || "your core craft";

  return {
    id: `int-${Date.now()}`,
    role: cleanRole,
    company: cleanCompany,
    created_at: new Date().toISOString(),
    questions: [
      {
        id: "q1",
        round: "Hiring Manager",
        prompt: `Walk me through the hardest ${cleanRole} problem you solved recently. What was your exact impact in numbers?`,
        tip: "Use STAR: 1-line Situation, 1-line Task, 3 concrete Actions you owned, and a quantified Result (%, latency, revenue, or time saved).",
        answer: "",
        feedback: null,
      },
      {
        id: "q2",
        round: "Technical / Craft",
        prompt: `At ${cleanCompany}, how would you design or improve a core workflow using ${topSkill} when scale grows 10x?`,
        tip: "Clarify constraints first, state bottlenecks, propose a phased architecture, and mention trade-offs & observability.",
        answer: "",
        feedback: null,
      },
      {
        id: "q3",
        round: "Behavioral (STAR)",
        prompt: "Tell me about a time you disagreed with a product or engineering decision. How did you resolve it without slowing delivery?",
        tip: "Show data-driven persuasion, empathy for the other stakeholder, and a clear outcome.",
        answer: "",
        feedback: null,
      },
      {
        id: "q4",
        round: "Product & Ownership",
        prompt: `Why ${cleanCompany}, and what would you ship in your first 30 days as a ${cleanRole}?`,
        tip: "Tie your past work directly to a visible product opportunity at the company.",
        answer: "",
        feedback: null,
      },
    ],
  };
}

export function evaluateInterviewAnswer(questionPrompt, answerText) {
  const text = (answerText || "").trim();
  const words = text.split(/\s+/).filter(Boolean).length;
  const hasNumbers = /\d+%|\$\d+|\d+x|\d+\s*(ms|sec|min|hours|days|users|customers|projects|weeks)/i.test(text);
  const hasActionVerbs = /\b(built|led|designed|shipped|reduced|increased|owned|migrated|launched|automated|fixed)\b/i.test(text);
  const hasTradeoff = /\b(trade-?off|because|instead|however|constraint|risk|bottleneck)\b/i.test(text);

  let score = 55;
  if (words >= 45) score += 15;
  if (words >= 90 && words <= 260) score += 5;
  if (hasNumbers) score += 12;
  if (hasActionVerbs) score += 8;
  if (hasTradeoff) score += 5;
  score = Math.min(98, score);

  const strengths = [];
  const improvements = [];
  if (hasActionVerbs) strengths.push("Clear personal ownership using active verbs.");
  else improvements.push("Use stronger ownership verbs (built, led, reduced, shipped) instead of 'we helped'.");

  if (hasNumbers) strengths.push("Includes concrete metrics/quantified impact.");
  else improvements.push("Add at least one concrete metric (%, time saved, latency, scale, or revenue impact).");

  if (hasTradeoff) strengths.push("Explains reasoning and trade-offs.");
  else improvements.push("Explicitly name one trade-off or constraint you navigated.");

  if (words < 45) improvements.push("Expand your answer slightly (~70–180 words) so the interviewer hears both context and result.");

  return {
    score,
    strengths,
    improvements,
    follow_up: "Follow-up from Interview Partner: If you had to redo that project from scratch with half the time, what single thing would you cut or automate first?",
  };
}

/**
 * Generates a unique 5-slide Candidate Pitch Deck tailored to a target role & company.
 */
export function generatePitchDeck(role, company = "Target Company", profile = {}) {
  const name = profile.candidate_name || "Candidate";
  const cleanRole = (role || profile.target_role || "Software Engineer").trim();
  const cleanCompany = (company || "Your Team").trim();
  const skills = (profile.skills_summary || "React, Python, System Design, Execution")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    id: `deck-${Date.now()}`,
    title: `${name} × ${cleanCompany}`,
    subtitle: `${cleanRole} — Candidate Value Pitch`,
    created_at: new Date().toISOString(),
    slides: [
      {
        num: "01",
        kicker: "THE HOOK",
        headline: `${name} for ${cleanRole} at ${cleanCompany}`,
        bullets: [
          `Location & Flexibility: ${profile.target_location || "Global / Remote"} · ${profile.availability || "Immediate"} start`,
          `Core Stack: ${skills.slice(0, 5).join(" · ") || "Full-stack & AI workflows"}`,
          "Mission: Ship high-leverage outcomes fast without hand-holding.",
        ],
      },
      {
        num: "02",
        kicker: "PROOF & CAPABILITIES",
        headline: "What I bring on Day One",
        bullets: [
          `Deep execution in ${skills.slice(0, 3).join(", ") || "modern engineering & product delivery"}.`,
          "End-to-end ownership: from scoping ambiguous problems to tested production launches.",
          "AI-native velocity: uses automated workflows, structured testing, and crisp documentation.",
        ],
      },
      {
        num: "03",
        kicker: "FLAGSHIP CASE STUDY",
        headline: "Problem → Architecture → Measurable Result",
        bullets: [
          "Situation: Manual, slow workflow creating bottlenecks for end users.",
          "Action: Architected a clean, modular solution with automated verification and zero-cost scaling.",
          "Result: Faster turnaround, higher reliability, and immediate day-one usability.",
        ],
      },
      {
        num: "04",
        kicker: "30 · 60 · 90 DAY PLAN",
        headline: `How I would ramp at ${cleanCompany}`,
        bullets: [
          "Days 1–30: Shadow key workflows, ship first production PR/deliverable, map top user friction.",
          "Days 31–60: Own a core milestone end-to-end with measurable KPI lift and team playbooks.",
          "Days 61–90: Scale impact across adjacent teams and propose the next high-ROI roadmap bet.",
        ],
      },
      {
        num: "05",
        kicker: "NEXT STEP",
        headline: `Let's build together at ${cleanCompany}`,
        bullets: [
          `Contact: ${profile.candidate_email || "Reply directly to my email / LinkedIn"}`,
          `Work Authorization: ${profile.work_authorization || "Flexible / Remote"}`,
          "Ask: Happy to run a 20-minute deep dive or live working session this week.",
        ],
      },
    ],
  };
}

/**
 * Master One-Wish Commander: routes any natural-language wish to the right specialist agent(s)
 * and manages website actions (navigation, adding boards, hunting jobs, interviews, pitch decks, backups).
 */
export async function executeWishCommand(wishText, context) {
  const wish = (wishText || "").trim();
  const lower = wish.toLowerCase();
  const trace = [];
  const actions = {};

  trace.push({ agent: "commander", status: "done", detail: `Parsed wish: "${wish}"` });

  // 1. Add custom company career board
  const addBoardMatch = wish.match(/add\s+(?:company|board|portal)\s+(?:(greenhouse|lever)\s*:\s*)?([a-zA-Z0-9 ._-]{2,40})/i);
  if (addBoardMatch) {
    const provider = (addBoardMatch[1] || "greenhouse").toLowerCase();
    const company = addBoardMatch[2].trim();
    const slug = company.toLowerCase().replace(/[^a-z0-9]+/g, "");
    actions.addBoard = {
      id: `${provider}-${slug}-${Date.now()}`,
      company,
      provider,
      slug,
      region: "Custom",
      enabled: true,
    };
    trace.push({
      agent: "deck_site_manager",
      status: "done",
      detail: `Added ${company} (${provider}:${slug}) to your career board catalog.`,
    });
    return {
      summary: `Added ${company} (${provider} board) to your career board catalog. Enable or scan it anytime from the Multi-Portal Sources panel.`,
      trace,
      actions,
    };
  }

  // 2. Update profile role via wish
  const roleSetMatch = wish.match(/(?:set|change|update)\s+(?:my\s+)?role\s+(?:to\s+)?(.+)/i);
  if (roleSetMatch) {
    const nextRole = roleSetMatch[1].trim();
    actions.updateProfile = { target_role: nextRole };
    trace.push({ agent: "deck_site_manager", status: "done", detail: `Updated target role to "${nextRole}".` });
    return {
      summary: `Updated your target role to ${nextRole}. All future radar queries, mock interviews, and pitch decks will tailor to it.`,
      trace,
      actions,
    };
  }

  // 3. Export backup
  if (lower.includes("export") && (lower.includes("backup") || lower.includes("data") || lower.includes("workspace"))) {
    actions.exportBackup = true;
    trace.push({ agent: "deck_site_manager", status: "done", detail: "Triggered JSON workspace backup download." });
    return { summary: "Downloaded a full JSON backup of your workspace.", trace, actions };
  }

  // 4. Pitch deck / slides
  if (lower.includes("pitch") || lower.includes("slide") || lower.includes("deck") || lower.includes("presentation")) {
    const forComp = wish.match(/(?:for|at)\s+([A-Z][A-Za-z0-9 &.-]{1,35})/)?.[1] || "Target Company";
    const deck = generatePitchDeck(context.profile?.target_role, forComp, context.profile);
    actions.setPitchDeck = deck;
    actions.focusPanel = "deck";
    trace.push({ agent: "deck_site_manager", status: "done", detail: `Generated 5-slide candidate pitch deck for ${forComp}.` });
    return {
      summary: `Built a 5-slide candidate pitch deck for ${forComp} (${context.profile?.target_role || "your role"}). Open the Pitch Deck panel below or click Present for full-screen slides.`,
      trace,
      actions,
    };
  }

  // 5. Mock Interview Partner
  if (lower.includes("interview") || lower.includes("mock") || lower.includes("practice")) {
    const forComp = wish.match(/(?:for|at)\s+([A-Z][A-Za-z0-9 &.-]{1,35})/)?.[1] || "Target Company";
    const session = generateInterviewSession(context.profile?.target_role, forComp, context.profile);
    actions.setInterviewSession = session;
    actions.focusPanel = "interview";
    trace.push({ agent: "interview_partner", status: "done", detail: `Created 4-round mock interview for ${session.role} at ${forComp}.` });
    return {
      summary: `Started an interactive 4-round AI Interview Partner session for ${session.role} at ${forComp}. Type your answers in the Interview Partner panel for instant STAR & metrics scoring.`,
      trace,
      actions,
    };
  }

  // 5b. Portal Sign-In & One-Click Auto-Fill Agent
  if (
    lower.includes("sign in") ||
    lower.includes("signin") ||
    lower.includes("sign up") ||
    lower.includes("signup") ||
    lower.includes("login") ||
    lower.includes("log in") ||
    lower.includes("autofill") ||
    lower.includes("auto fill") ||
    lower.includes("auto-fill") ||
    lower.includes("bookmarklet") ||
    lower.includes("vault") ||
    lower.includes("fill all") ||
    (lower.includes("portal") && lower.includes("fill"))
  ) {
    actions.focusPanel = "autofill";
    trace.push({
      agent: "portal_auth_agent",
      status: "done",
      detail: "Opened Portal Sign-In Tracker, Master Application Vault & 1-Click Auto-Fill Bookmarklet.",
    });
    return {
      summary:
        "Opened the Portal Sign-In & Auto-Fill agent. Open any job portal to sign in/sign up yourself (no passwords are ever stored here), click Confirm Signed In, and use your 1-click Auto-Fill Bookmarklet or copy chips to fill every application form instantly.",
      trace,
      actions,
    };
  }

  // 6. Featured Portal Bots (Workday, Naukri, LinkedIn, Hopin) vs Radar
  if (lower.includes("radar") || lower.includes("paste") || lower.includes("instagram")) {
    actions.focusPanel = "radar";
    trace.push({ agent: "radar_parser", status: "done", detail: "Opened Multi-Portal Radar & Instant Post Parser." });
    return {
      summary: "Opened Radar & Post Parser. Use any 1-click X-Ray search (LinkedIn, Naukri, X, Instagram, Wellfound, Internshala) and paste any hiring post to generate a Ready-to-Send application + referral.",
      trace,
      actions,
    };
  }

  if (lower.includes("workday") || lower.includes("naukri") || lower.includes("linkedin") || lower.includes("hopin")) {
    const portalMode = lower.includes("workday")
      ? "workday"
      : lower.includes("naukri")
      ? "naukri"
      : lower.includes("linkedin")
      ? "linkedin"
      : "hopin";
    actions.focusPanel = "portals";
    actions.portalMode = portalMode;
    actions.delegateToAi = true;
    trace.push({
      agent: "portal_bots",
      status: "done",
      detail: `Activated ${portalMode.toUpperCase()} AI Bot & deep portal workbench.`,
    });
    return {
      summary: `Running ${portalMode.toUpperCase()} AI Bot — preparing tailored copy, search links, and outreach pack...`,
      trace,
      actions,
    };
  }

  // 7. Job Hunt / Sources / Apply pipeline
  if (lower.includes("hunt") || lower.includes("find") || lower.includes("job") || lower.includes("apply") || lower.includes("referral") || lower.includes("role")) {
    const enabledCount = (context.companyBoards || []).filter((b) => b.enabled).length;
    actions.focusPanel = "sources";
    actions.triggerJobHunt = true;
    trace.push({
      agent: "job_scout",
      status: "done",
      detail: `Activated ${enabledCount} enabled company career boards + Radar search templates for "${context.profile?.target_role || "your role"}".`,
    });
    trace.push({
      agent: "apply_agent",
      status: "done",
      detail: "Ready-to-Send email & mailto composer armed (Level-3 confirmation required before sending).",
    });
    trace.push({
      agent: "referral_agent",
      status: "done",
      detail: "Warm 3-line referral templates & LinkedIn insider queries ready.",
    });
    return {
      summary: `Activated your ${enabledCount} company boards and Radar pipeline for ${context.profile?.target_role || "your role"}. Running live ATS & public feed discovery now — you can also click any Radar portal or paste any post to add instant Apply + Referral drafts.`,
      trace,
      actions,
    };
  }

  // 8. Route general/open-ended wishes to real backend Career AI Agents
  actions.delegateToAi = true;
  trace.push({
    agent: "commander",
    status: "done",
    detail: "Routing wish to live Career AI Agents & tools.",
  });
  return {
    summary: `Routing "${wish}" to live Career AI Agents...`,
    trace,
    actions,
  };
}
