// Client-side interactive demo engine for GitHub Pages / static cloud hosting.
// Automatically activates only when no local FastAPI backend is reachable.

const STORAGE_KEY = "neural_ai_os_demo_state_v1";

function defaultState() {
  const now = new Date().toISOString();
  return {
    profile: {
      candidate_name: "",
      candidate_email: "",
      target_role: "Any Role",
      target_location: "Worldwide / Remote",
      skills_summary: "",
      salary: "Negotiable",
      work_authorization: "Open to local, remote, or visa-sponsored roles",
      availability: "Immediate",
    },
    messages: [
      {
        id: 1,
        role: "assistant",
        agent_name: "Neural AI OS (Live Cloud Demo)",
        content:
          "Welcome to Neural AI OS — commercial, global, and open to any person, any role, anywhere.\n\nYou're viewing the live interactive web demo. Try editing your Global Candidate Profile in Job Hunter, launching Hidden Jobs Radar searches, drafting Apply-with-Me emails or Warm Referrals, or uploading/pasting your resume. Run the local FastAPI backend on your machine to unlock full Playwright browser automation and local Ollama LLM reasoning.",
        created_at: now,
      },
    ],
    jobs: [
      {
        id: 1,
        title: "Product Operations Analyst",
        company: "Stripe",
        location: "Remote (Global)",
        source: "LinkedIn Post (Hidden)",
        sponsorship_note: "Remote / Global hiring",
        match_score: 94,
        match_reasons: "Open to any role matching your profile | Matches global / remote-friendly location preference",
        status: "discovered",
        notes: "Hiring manager posted directly on LinkedIn — apply early.",
        created_at: now,
      },
      {
        id: 2,
        title: "Full-Stack Software Engineer",
        company: "Linear",
        location: "Worldwide / Remote",
        source: "X / Twitter Post (Hidden)",
        sponsorship_note: "Async remote worldwide",
        match_score: 91,
        match_reasons: "Open to any role matching your profile | Direct founder/team post",
        status: "discovered",
        notes: "Direct engineering lead post with fast review.",
        created_at: now,
      },
    ],
    referrals: [],
    documents: [],
    memory: [
      { id: 1, category: "system", key_name: "Deployment Mode", value: "Live Cloud Demo (connect local FastAPI for Playwright + Ollama)" },
      { id: 2, category: "jobs", key_name: "Global Reach", value: "Any Role · Worldwide / Remote" },
    ],
    logs: [
      { id: 1, agent_name: "Neural AI OS", action: "Boot", details: "Live commercial web demo initialized", created_at: now },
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
        label: "Hiring Managers Posting Directly (LinkedIn)",
        why: "Skip 500+ applicant job boards — find hiring managers asking candidates to DM or email directly.",
        query: `site:linkedin.com/posts ${roleQ} ${locQ} ("hiring" OR "send your resume" OR "DM me")`,
      },
      {
        id: "x_hidden",
        platform: "X / Twitter",
        badge: "Startup & Tech Hidden",
        label: "Founders & Leads Hiring on X",
        why: "Fast-moving teams often tweet roles days before listing them on portals.",
        query: `site:x.com ${roleQ} ${locQ} ("we're hiring" OR "hiring a" OR "looking for a")`,
      },
      {
        id: "linkedin_referral",
        platform: "LinkedIn Referrals",
        badge: "Warm Referral",
        label: "Employees Offering #Referral",
        why: "Reach employees actively offering to refer candidates into their team.",
        query: `site:linkedin.com/posts ${roleQ} ${locQ} ("happy to refer" OR "#referral" OR "referring for")`,
      },
      {
        id: "ats_direct",
        platform: "Direct ATS",
        badge: "Zero Middlemen",
        label: "Direct Company Career Portals (Greenhouse / Lever / Ashby)",
        why: "Apply straight on the company's official ATS without third-party recruiters.",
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

  if (path === "/api/messages") {
    return { messages: state.messages };
  }

  if (path === "/api/chat" && method === "POST") {
    const userMsg = (body.message || "").trim();
    state.messages.push({
      id: Date.now(),
      role: "user",
      agent_name: state.profile.candidate_name || "You",
      content: userMsg,
      created_at: now,
    });
    const reply = `Received in Live Cloud Demo: "${userMsg}".\n\nActive Global Profile: ${state.profile.target_role || "Any Role"} · ${state.profile.target_location || "Worldwide / Remote"}.\nYou can switch to Job Hunter to edit your profile, run Hidden Jobs Radar queries, or draft tailored Apply-with-Me emails and Warm Referrals. For local Ollama LLM + Playwright browser execution, run the FastAPI backend locally.`;
    state.messages.push({
      id: Date.now() + 1,
      role: "assistant",
      agent_name: "Neural AI OS",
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
      source: body.source || "Direct Company Careers",
      sponsorship_note: body.sponsorship_note || "Open to local or remote",
      match_score: 92,
      match_reasons: "Matches your global candidate profile and target preferences",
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

  if (path === "/api/jobs/hidden-radar") {
    return buildRadar(state.profile, state.documents);
  }

  if (path === "/api/jobs/referrals" && method === "GET") {
    return { referrals: state.referrals };
  }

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

  if (path === "/api/permissions") {
    return {
      autonomy_mode: state.autonomy_mode,
      levels: [
        { level: 1, name: "Read & Analyze", policy: "Automatic (read-only search, scoring, and resume parsing)" },
        { level: 2, name: "Draft & Preview", policy: "Safe preview (form auto-fill preview, email & referral drafts)" },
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

  if (path === "/api/memory" && method === "GET") {
    return { memory: state.memory };
  }

  if (path === "/api/memory" && method === "POST") {
    const item = { id: Date.now(), ...body };
    state.memory.unshift(item);
    saveState(state);
    return { memory: item };
  }

  const memDelMatch = path.match(/^\/api\/memory\/(\d+)$/);
  if (memDelMatch && method === "DELETE") {
    const id = Number(memDelMatch[1]);
    state.memory = state.memory.filter((m) => m.id !== id);
    saveState(state);
    return { ok: true };
  }

  if (path === "/api/logs") return { logs: state.logs };
  if (path === "/api/files" && method === "GET") return { documents: state.documents };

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
    const id = Number(fileDelMatch[1]);
    state.documents = state.documents.filter((d) => d.id !== id);
    saveState(state);
    return { ok: true };
  }

  if (path === "/api/local-files/folders") return { folders: [] };
  if (path === "/api/browser/sessions") return { sessions: [] };

  if (path === "/api/evolve/diagnostics") {
    return {
      health_score: 100,
      checks: [
        { name: "Frontend Live UI", status: "pass", detail: "Running on static cloud host (GitHub Pages Demo Mode)" },
        { name: "Global Job Hunter Engine", status: "pass", detail: "Commercial mode active — Any Role · Worldwide / Remote" },
        { name: "Local Backend Connector", status: "warn", detail: "Connect local FastAPI (port 8000) for Playwright & Ollama LLM" },
      ],
      recent_commits: ["Live Cloud Demo — clone repo to enable local Git auto-rollback & hot-reload"],
    };
  }

  if (path === "/api/evolve/list") return { evolutions: state.evolutions };

  return { ok: true };
}
