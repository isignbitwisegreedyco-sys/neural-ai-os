// Client-side interactive demo engine for GitHub Pages / static cloud hosting.
// Automatically activates only when no local FastAPI backend is reachable.

const STORAGE_KEY = "neural_ai_os_demo_state_v2";

function defaultState() {
  const now = new Date().toISOString();
  return {
    profile: {
      candidate_name: "",
      candidate_email: "",
      target_role: "Any Role",
      target_location: "Worldwide / Remote",
      skills_summary: "Product Strategy, React, Python, AI Workflows, Analytics",
      salary: "Negotiable",
      work_authorization: "Open to local, remote, or visa-sponsored roles",
      availability: "Immediate",
    },
    messages: [
      {
        id: 1,
        role: "assistant",
        agent_name: "Neural Copilot",
        content:
          "Hey! Welcome to Neural AI OS — your futuristic global career copilot.\n\nScroll Job Reels like Instagram, chat with me like WhatsApp, and hunt hidden jobs or auto-fill applications like Chrome. Drop your resume or ask me anything!",
        created_at: now,
      },
    ],
    jobs: [
      {
        id: 1,
        title: "AI Product & Operations Specialist",
        company: "Stripe",
        location: "Remote (Global)",
        source: "LinkedIn Post (Hidden)",
        sponsorship_note: "Remote worldwide · Visa support",
        match_score: 96,
        match_reasons: "Hiring manager posted 2h ago · Top 5 applicant window · Matches global remote preference",
        status: "discovered",
        notes: "Direct hiring manager post on LinkedIn asking for concise resume + portfolio.",
        created_at: now,
      },
      {
        id: 2,
        title: "Frontend & Design Systems Engineer",
        company: "Linear",
        location: "Worldwide / Async Remote",
        source: "X / Twitter Post (Hidden)",
        sponsorship_note: "Global async team · High equity",
        match_score: 94,
        match_reasons: "Founder/Lead direct post · High craft UI/UX match · Zero recruiter middlemen",
        status: "discovered",
        notes: "Looking for product-minded builders obsessed with animations, speed, and polish.",
        created_at: now,
      },
      {
        id: 3,
        title: "Full-Stack AI Experience Engineer",
        company: "Vercel",
        location: "Remote · Americas / Europe / APAC",
        source: "Direct Company Careers",
        sponsorship_note: "Global remote · Competitive base",
        match_score: 92,
        match_reasons: "Direct ATS listing · Aligns with React, Python, and AI agent workflows",
        status: "discovered",
        notes: "Build next-generation AI developer experiences and interactive web surfaces.",
        created_at: now,
      },
      {
        id: 4,
        title: "Associate Solutions Consultant",
        company: "Notion",
        location: "Hybrid / Remote (Global Hubs)",
        source: "LinkedIn Post (Hidden)",
        sponsorship_note: "Relocation & sponsorship available",
        match_score: 91,
        match_reasons: "Warm referral active (#referral) · Great fit for client-facing technical problem solvers",
        status: "discovered",
        notes: "Partner with fast-growing teams to design custom AI workspaces and workflows.",
        created_at: now,
      },
      {
        id: 5,
        title: "Growth & Data Strategy Analyst",
        company: "Figma",
        location: "Remote / London / San Francisco / Singapore",
        source: "X / Twitter Post (Hidden)",
        sponsorship_note: "Global hub flexibility",
        match_score: 89,
        match_reasons: "Early-bird social post · Open to analytical and cross-functional backgrounds",
        status: "discovered",
        notes: "Drive global product adoption insights and partner directly with product leadership.",
        created_at: now,
      },
    ],
    referrals: [],
    documents: [],
    memory: [
      { id: 1, category: "system", key_name: "Experience Mode", value: "Insta Job Reels · WhatsApp Copilot · Chrome Omni-Browser" },
      { id: 2, category: "jobs", key_name: "Global Reach", value: "Any Person · Any Role · Worldwide / Remote" },
    ],
    logs: [
      { id: 1, agent_name: "Neural AI OS", action: "Boot", details: "Futuristic Career OS initialized cleanly", created_at: now },
    ],
    evolutions: [],
    autonomy_mode: "assistant",
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  const init = defaultState();
  saveState(init);
  return init;
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

function buildRadar(profile, documents) {
  const role = (profile.target_role || "Any Role").trim();
  const loc = (profile.target_location || "Worldwide / Remote").trim();
  const isAnyRole = !role || ["any", "any role", "open", "all"].includes(role.toLowerCase());
  const isGlobal = !loc || ["worldwide", "remote", "anywhere", "global", "worldwide / remote"].includes(loc.toLowerCase());
  const roleQ = isAnyRole ? '("hiring" OR "open role" OR "join our team")' : `"${role}"`;
  const locQ = isGlobal ? '("remote" OR "worldwide" OR "hybrid" OR "onsite")' : `"${loc}"`;
  const resume = documents.find((d) => d.is_resume);

  return {
    active_resume: resume ? resume.filename : "No resume uploaded yet",
    target_role: role || "Any Role",
    target_location: loc || "Worldwide / Remote",
    presets: [
      {
        id: "linkedin_hidden",
        platform: "LinkedIn Posts",
        badge: "First 5 Applicants",
        label: "Hiring Managers Posting Directly",
        why: "Skip 500+ applicant job boards — find managers asking candidates to DM or email directly.",
        query: `site:linkedin.com/posts ${roleQ} ${locQ} ("hiring" OR "send your resume" OR "DM me")`,
      },
      {
        id: "x_hidden",
        platform: "X / Twitter",
        badge: "Startup Hidden",
        label: "Founders & Leads Hiring on X",
        why: "Fast-moving startups tweet roles days before listing them on job portals.",
        query: `site:x.com ${roleQ} ${locQ} ("we're hiring" OR "hiring a" OR "looking for a")`,
      },
      {
        id: "linkedin_referral",
        platform: "LinkedIn Referrals",
        badge: "Warm Referral",
        label: "Employees Offering #Referral",
        why: "Connect directly with insiders actively referring candidates onto their team.",
        query: `site:linkedin.com/posts ${roleQ} ${locQ} ("happy to refer" OR "#referral" OR "referring for")`,
      },
      {
        id: "ats_direct",
        platform: "Direct ATS",
        badge: "Zero Middlemen",
        label: "Direct Company Portals (Greenhouse / Lever / Ashby)",
        why: "Apply straight on the company's official ATS with zero third-party spam.",
        query: `(site:boards.greenhouse.io OR site:jobs.lever.co OR site:jobs.ashbyhq.com) ${roleQ} ${locQ}`,
      },
    ],
  };
}

export async function handleDemoApi(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const state = loadState();
  const now = new Date().toISOString();
  let body = {};
  if (options.body && typeof options.body === "string") {
    try {
      body = JSON.parse(options.body);
    } catch {
      body = {};
    }
  }

  if (path === "/api/health") {
    return {
      status: "ok",
      mode: "cloud_demo",
      counts: {
        jobs: state.jobs.length,
        documents: state.documents.length,
        evolutions: state.evolutions.length,
      },
    };
  }

  if (path === "/api/messages") return { messages: state.messages };

  if (path === "/api/chat" && method === "POST") {
    const userMsg = (body.message || "").trim();
    state.messages.push({
      id: Date.now(),
      role: "user",
      agent_name: state.profile.candidate_name || "You",
      content: userMsg,
      created_at: now,
    });
    const lower = userMsg.toLowerCase();
    let reply = `Got it! Based on your Global Profile (${state.profile.target_role || "Any Role"} · ${state.profile.target_location || "Worldwide / Remote"}), I've matched ${state.jobs.filter((j) => j.status !== "skipped").length} active drops in your Job Reels feed.\n\nTap any reel card to launch Apply-with-Me or request a Warm Referral—or open the Chrome Omni-Browser tab to scan live Hidden Jobs from LinkedIn, X, and direct ATS portals.`;
    if (lower.includes("resume") || lower.includes("cv")) {
      reply = `You currently have ${state.documents.length} file(s) in your Vault. Click the paperclip icon right here in chat to drop your PDF/DOCX resume, or paste your bio in Studio & Vault—I'll tailor every email and referral draft around it automatically.`;
    } else if (lower.includes("referral")) {
      reply = `Warm referrals boost interview rates by skipping automated queues. Open any job in Job Reels and tap "Referral" to draft a sharp 3-line message to an employee posting #referral.`;
    }
    state.messages.push({
      id: Date.now() + 1,
      role: "assistant",
      agent_name: "Neural Copilot",
      content: reply,
      created_at: now,
    });
    saveState(state);
    return { reply };
  }

  if (path === "/api/jobs" && method === "GET") {
    return { profile: state.profile, jobs: state.jobs };
  }

  if (path === "/api/jobs" && method === "POST") {
    const dup = state.jobs.some(
      (j) =>
        j.title.toLowerCase() === (body.title || "").trim().toLowerCase() &&
        j.company.toLowerCase() === (body.company || "").trim().toLowerCase()
    );
    if (dup) return { duplicate: true };
    const job = {
      id: Date.now(),
      title: body.title || "Untitled Role",
      company: body.company || "Company",
      location: body.location || state.profile.target_location || "Worldwide / Remote",
      source: body.source || "LinkedIn Post (Hidden)",
      sponsorship_note: body.sponsorship_note || "Open to local or remote",
      match_score: 93,
      match_reasons: "Matches your global candidate profile · Early-bird opportunity",
      status: "discovered",
      notes: body.notes || "",
      created_at: now,
    };
    state.jobs.unshift(job);
    saveState(state);
    return { duplicate: false, job };
  }

  if (path === "/api/jobs/profile" && method === "PUT") {
    state.profile = { ...state.profile, ...body };
    saveState(state);
    return { profile: state.profile };
  }

  if (path === "/api/jobs/hidden-radar") return buildRadar(state.profile, state.documents);
  if (path === "/api/jobs/referrals" && method === "GET") return { referrals: state.referrals };

  const applyMatch = path.match(/^\/api\/jobs\/(\d+)\/apply-draft$/);
  if (applyMatch && method === "POST") {
    const jobId = Number(applyMatch[1]);
    const job = state.jobs.find((j) => j.id === jobId) || state.jobs[0];
    if (body.mark_applied && job) {
      job.status = "applied";
      saveState(state);
    }
    const name = state.profile.candidate_name || "[Your Name]";
    const resume = state.documents.find((d) => d.is_resume)?.filename || "Your_Resume.pdf";
    return {
      draft: {
        job_id: jobId,
        role_title: job?.title || "Role",
        company: job?.company || "Company",
        recipient_email: body.recipient_email || "",
        resume_filename: resume,
        subject: `Application: ${job?.title || "Role"} — ${name}`,
        body: `Hi Hiring Team at ${job?.company || "Company"},\n\nI saw your opening for ${job?.title || "this role"} (${job?.location || "Remote / Global"}) and would love to be considered.\n\n${state.profile.skills_summary ? `Key strengths: ${state.profile.skills_summary}.\n` : ""}Availability: ${state.profile.availability || "Immediate"} · ${state.profile.work_authorization || "Open to local or remote roles"}.\n\nI've attached ${resume} and would welcome a brief conversation.\n\nBest regards,\n${name}`,
      },
    };
  }

  const refCreateMatch = path.match(/^\/api\/jobs\/(\d+)\/referral-draft$/);
  if (refCreateMatch && method === "POST") {
    const jobId = Number(refCreateMatch[1]);
    const job = state.jobs.find((j) => j.id === jobId) || state.jobs[0];
    const name = state.profile.candidate_name || "[Your Name]";
    const referral = {
      id: Date.now(),
      job_id: jobId,
      company: job?.company || "Company",
      role_title: job?.title || "Role",
      referrer_name: body.referrer_name || "Team Member",
      referrer_email: body.referrer_email || "",
      status: "drafted",
      subject: `Quick referral ask: ${job?.title || "Role"} at ${job?.company || "Company"}`,
      body: `Hi ${body.referrer_name || "there"},\n\nSaw your post${body.post_context ? ` about ${body.post_context}` : ""} — I'm applying for the ${job?.title || "open"} role at ${job?.company || "your team"}.\nIf you're open to submitting a quick referral, I'd be glad to share my resume and a 2-line summary to make it effortless.\n\nThanks so much,\n${name}`,
    };
    state.referrals.unshift(referral);
    saveState(state);
    return { referral };
  }

  const refPatchMatch = path.match(/^\/api\/jobs\/referrals\/(\d+)$/);
  if (refPatchMatch && method === "PATCH") {
    const refId = Number(refPatchMatch[1]);
    const ref = state.referrals.find((r) => r.id === refId);
    if (ref && body.status) ref.status = body.status;
    saveState(state);
    return { referral: ref };
  }

  const jobPatchMatch = path.match(/^\/api\/jobs\/(\d+)$/);
  if (jobPatchMatch && method === "PATCH") {
    const jobId = Number(jobPatchMatch[1]);
    const job = state.jobs.find((j) => j.id === jobId);
    if (job && body.status) job.status = body.status;
    saveState(state);
    return { job };
  }

  if (path === "/api/browser/browse" && method === "POST") {
    return {
      url: body.url || "httpbin.org/forms/post",
      page_title: `Preview Inspector — ${body.url || "Application Form"}`,
      engine: "Cloud Demo Inspector",
      summary: "Detected standard job application fields below. Click Auto-Fill from Profile to test Level 2 safe preview.",
      fields: [
        { selector: "input[name='full_name']", label: "Full Name", name: "full_name", type: "text", placeholder: "Your Name" },
        { selector: "input[name='email']", label: "Email Address", name: "email", type: "email", placeholder: "you@example.com" },
        { selector: "input[name='location']", label: "Preferred Location", name: "location", type: "text", placeholder: "Worldwide / Remote" },
        { selector: "textarea[name='note']", label: "Availability & Note", name: "note", type: "textarea", placeholder: "Immediate availability" },
      ],
    };
  }

  if (path === "/api/browser/fill-form" && method === "POST") {
    const filled = Object.keys(body.field_values || {}).filter((k) => body.field_values[k]);
    return {
      submitted: Boolean(body.submit && body.confirm_level3),
      filled_fields: filled,
    };
  }

  if (path === "/api/permissions") {
    return {
      autonomy_mode: state.autonomy_mode,
      levels: [
        { level: 1, name: "Read & Analyze", policy: "Automatic — search, relevance scoring, and resume parsing" },
        { level: 2, name: "Draft & Preview", policy: "Safe preview — form auto-fill preview, email & referral drafts" },
        { level: 3, name: "External Action", policy: "Explicit approval required before sending emails or submitting forms" },
        { level: 4, name: "Restricted", policy: "Never fills passwords, payment info, or bypasses CAPTCHA/MFA" },
      ],
    };
  }

  if (path === "/api/permissions/mode" && method === "PATCH") {
    state.autonomy_mode = body.mode || "assistant";
    saveState(state);
    return { autonomy_mode: state.autonomy_mode };
  }

  if (path === "/api/memory" && method === "GET") return { memory: state.memory };
  if (path === "/api/memory" && method === "POST") {
    const item = { id: Date.now(), ...body };
    state.memory.unshift(item);
    saveState(state);
    return { memory: item };
  }
  const memDelMatch = path.match(/^\/api\/memory\/(\d+)$/);
  if (memDelMatch && method === "DELETE") {
    state.memory = state.memory.filter((m) => m.id !== Number(memDelMatch[1]));
    saveState(state);
    return { ok: true };
  }

  if (path === "/api/logs") return { logs: state.logs };
  if (path === "/api/files" && method === "GET") return { documents: state.documents };

  if (path === "/api/files/upload" && method === "POST") {
    const file = options.body?.get?.("file");
    const doc = {
      id: Date.now(),
      filename: file?.name || "Uploaded_Resume.pdf",
      char_count: file?.size || 2400,
      is_resume: options.body?.get?.("is_resume") === "true",
    };
    state.documents.unshift(doc);
    saveState(state);
    return { document: doc };
  }

  if (path === "/api/files/context" && method === "POST") {
    const doc = {
      id: Date.now(),
      filename: body.title || "Pasted Context",
      char_count: (body.content || "").length,
      is_resume: !!body.is_resume,
    };
    state.documents.unshift(doc);
    saveState(state);
    return { document: doc };
  }

  const fileDelMatch = path.match(/^\/api\/files\/(\d+)$/);
  if (fileDelMatch && method === "DELETE") {
    state.documents = state.documents.filter((d) => d.id !== Number(fileDelMatch[1]));
    saveState(state);
    return { ok: true };
  }

  if (path === "/api/local-files/folders") return { folders: [] };
  if (path === "/api/browser/sessions") return { sessions: [] };

  if (path === "/api/evolve/diagnostics") {
    return {
      health_score: 100,
      checks: [
        { name: "Spatial UI Engine", status: "pass", detail: "Running in Live Cloud Demo Mode" },
        { name: "Global Career Engine", status: "pass", detail: "Commercial mode — Any Role · Worldwide / Remote" },
        { name: "Local Neural Brain (Ollama)", status: "warn", detail: "Run local FastAPI backend on port 8000 to connect Llama 3.2 + Playwright" },
      ],
      recent_commits: ["Live Cloud Demo — clone repo for local Git auto-rollback & hot-reload"],
    };
  }

  if (path === "/api/settings") {
    return {
      settings: [
        { key: "llm_mode", value: state.llm_mode || "auto" },
        { key: "gemini_api_key", value: state.gemini_api_key ? "********demo" : "" },
      ],
    };
  }

  if (path === "/api/settings/llm" && method === "POST") {
    if (body.llm_mode) state.llm_mode = body.llm_mode;
    if (body.gemini_api_key) state.gemini_api_key = body.gemini_api_key;
    saveState(state);
    return { updated: true, llm_mode: state.llm_mode || "auto" };
  }

  if (path === "/api/evolve/list") return { evolutions: state.evolutions };

  if (path === "/api/skills" && method === "GET") {
    return {
      skills: state.skills || [
        { id: 1, slug: "opus-deep-think", name: "Opus Deep Thinker", category: "Reasoning", description: "First-principles decomposition & edge-case verification.", system_prompt: "Think step-by-step from first principles.", is_active: 1, source: "builtin", usage_count: 3 },
        { id: 2, slug: "claude-code-architect", name: "Code & App Architect", category: "Coding", description: "Full-stack React, Python, FastAPI & SQLite engineering.", system_prompt: "Write clean, modular, production-ready code.", is_active: 1, source: "builtin", usage_count: 2 },
        { id: 3, slug: "comet-web-researcher", name: "Comet & Atlas Web Researcher", category: "Browsing", description: "Live web search, browsing & cited synthesis.", system_prompt: "Search the web and cite primary sources.", is_active: 1, source: "builtin", usage_count: 1 },
        { id: 4, slug: "skill-forger", name: "Autonomous Skill Developer", category: "Learning", description: "Learns from pages & files into reusable Skills.", system_prompt: "Distill workflows into reusable Skills.", is_active: 1, source: "builtin", usage_count: 1 },
      ],
    };
  }

  if (path === "/api/skills" && method === "POST") {
    const existing = state.skills || [];
    const created = { id: Date.now(), slug: (body.name || "skill").toLowerCase().replace(/[^a-z0-9]+/g, "-"), ...body, is_active: 1, source: "user", usage_count: 0 };
    state.skills = [created, ...existing];
    saveState(state);
    return { skill: created };
  }

  if (path === "/api/knowledge" && method === "GET") return { knowledge: state.knowledge || [] };
  if (path === "/api/knowledge/learn" && method === "POST") {
    const item = { id: Date.now(), title: body.title || "Learned Note", source_type: body.source_type || "web", source_ref: body.source_ref || "", summary: (body.content || "").slice(0, 260), tags: "learned, ai", created_at: now };
    state.knowledge = [item, ...(state.knowledge || [])];
    saveState(state);
    return { knowledge: item, skill: null };
  }

  if (path === "/api/browser/search" && method === "POST") {
    return {
      query: body.query,
      engine: "Cloud Demo Search",
      results: [
        { title: `Research Result for "${body.query}"`, url: "https://example.com", snippet: "Run the local FastAPI backend on port 8000 for live DuckDuckGo web search & Playwright Chromium browsing." },
      ],
    };
  }

  if (path === "/api/browser/ask" && method === "POST") {
    return { answer: `Page Copilot Summary for ${body.url}: ${(body.page_text || "").slice(0, 400)}`, provider: "Cloud Demo Copilot" };
  }

  if (path === "/api/code/files") return { files: state.codeFiles || [] };
  if (path === "/api/code/run" && method === "POST") {
    return { exit_code: 0, stdout: "[Demo Mode] Connect local FastAPI backend on port 8000 to execute Python in your workspace.", stderr: "", saved_filename: body.filename || "" };
  }

  return { ok: true };
}
