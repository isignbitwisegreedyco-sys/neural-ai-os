import defaultSources from "../data/jobSources.json";
import { DEFAULT_VAULT } from "./portalAutofill";

const STORAGE_KEY = "neural_career_os_workspace_v2";
const LEGACY_STORAGE_KEY = "neural_ekwish_workspace_v2";

export function createDefaultBrowserState(overrides = {}) {
  return {
    profile: {
      candidate_name: overrides.candidate_name || "Guest Builder",
      candidate_email: overrides.candidate_email || "",
      target_role: overrides.target_role || "Software Engineer",
      target_location: overrides.target_location || "India & Worldwide / Remote",
      india_priority: true,
      followed_companies: "Groww, Meesho, CRED, Razorpay, Stripe",
      college: "",
      skills_summary: "JavaScript, React, Python, FastAPI, SQL, System Design",
      work_authorization: "Open to India, remote, or visa-sponsored roles",
      availability: "Immediate",
      resume_text: "",
      resume_filename: "",
    },
    jobs: [],
    referrals: [],
    documents: [],
    memories: [
      {
        id: "mem-1",
        category: "workspace",
        key_name: "Storage Mode",
        value: "Zero-Cost Browser LocalStorage (No Server or Sign-In Required)",
        updated_at: new Date().toISOString(),
      },
    ],
    knowledge: [],
    messages: [
      {
        id: "welcome-1",
        role: "assistant",
        agent_name: "Wish Commander",
        content:
          "Welcome to Zero-Cost Multi-Agent Career OS. No sign-in or server required—everything saves in your browser automatically.\n\nType one wish (for example: \"hunt react jobs\", \"portal sign in & auto fill\", \"add board stripe\", \"start mock interview for product manager\", or \"build pitch deck for razorpay\") and I will route the right specialist agents.",
        created_at: new Date().toISOString(),
      },
    ],
    companyBoards: defaultSources.companyBoards,
    publicApis: defaultSources.publicApis,
    radarPortals: defaultSources.radarPortals,
    agentLogs: [],
    interviewSession: null,
    pitchDeck: null,
    applicationVault: { ...DEFAULT_VAULT },
    portalSessions: {},
    connectedOrganizations: [],
    rememberedAccounts: [],
    lastSignedInSummary: null,
    connectedPlugins: {
      bookmarklet: true,
      atsFeeds: true,
      webhookUrl: "",
      webhookEnabled: false,
      webhookEvent: "job_match",
      emailChannel: "gmail_compose",
    },
    atsBuilderDraft: null,
  };
}

export function mergeRememberedAccount(existingList = [], entry = {}) {
  const email = (entry.email || "").trim().toLowerCase();
  const provider = entry.authProvider || "browser";
  const key = `${provider}:${email || (entry.name || "guest").toLowerCase()}`;
  const cleanItem = {
    key,
    name: (entry.name || "Candidate").trim() || "Candidate",
    email: (entry.email || "").trim(),
    authProvider: provider,
    providerLabel: entry.providerLabel || (provider === "supabase" ? "Cloud Sync" : "Free Workspace"),
    target_role: entry.target_role || "Software Engineer",
    jobsCount: Number(entry.jobsCount || 0),
    orgsCount: Number(entry.orgsCount || 0),
    lastSeen: new Date().toISOString(),
  };
  const rest = (Array.isArray(existingList) ? existingList : []).filter((a) => a.key !== key);
  return [cleanItem, ...rest].slice(0, 6);
}

export function loadBrowserState(overrides = {}) {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return createDefaultBrowserState(overrides);
    const parsed = JSON.parse(raw);
    const base = createDefaultBrowserState(overrides);
    const deadBoardIds = new Set([
      "gh-postman",
      "gh-browserstack",
      "lever-chargebee",
      "gh-phonepe",
      "gh-swiggy",
      "lever-atlassian",
      "gh-notion",
    ]);
    const savedBoards = Array.isArray(parsed.companyBoards)
      ? parsed.companyBoards.filter((b) => b && !deadBoardIds.has(b.id))
      : [];
    const savedBoardIds = new Set(savedBoards.map((b) => b.id));
    const mergedBoards =
      savedBoards.length > 0
        ? [...savedBoards, ...base.companyBoards.filter((b) => !savedBoardIds.has(b.id))]
        : base.companyBoards;

    const savedApis = Array.isArray(parsed.publicApis)
      ? parsed.publicApis.filter((a) => a && a.id !== "themuse")
      : [];
    const savedApiIds = new Set(savedApis.map((a) => a.id));
    const mergedApis =
      savedApis.length > 0
        ? [...savedApis, ...base.publicApis.filter((a) => !savedApiIds.has(a.id))]
        : base.publicApis;

    return {
      ...base,
      ...parsed,
      profile: { ...base.profile, ...(parsed.profile || {}) },
      applicationVault: { ...base.applicationVault, ...(parsed.applicationVault || {}) },
      portalSessions: parsed.portalSessions && typeof parsed.portalSessions === "object" ? parsed.portalSessions : {},
      connectedOrganizations: Array.isArray(parsed.connectedOrganizations) ? parsed.connectedOrganizations : [],
      rememberedAccounts: Array.isArray(parsed.rememberedAccounts) ? parsed.rememberedAccounts : [],
      lastSignedInSummary: parsed.lastSignedInSummary || null,
      connectedPlugins: {
        ...base.connectedPlugins,
        ...(parsed.connectedPlugins && typeof parsed.connectedPlugins === "object" ? parsed.connectedPlugins : {}),
      },
      atsBuilderDraft: parsed.atsBuilderDraft || null,
      companyBoards: mergedBoards,
      publicApis: mergedApis,
      radarPortals: base.radarPortals,
    };
  } catch {
    return createDefaultBrowserState(overrides);
  }
}

export function saveBrowserState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function exportWorkspaceJson(state) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `neural-career-os-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Extracts text from uploaded resumes/files directly in the browser (zero server needed).
 * Supports TXT, MD, JSON, CSV, and extracts readable strings from PDFs cleanly.
 */
export async function extractBrowserFileText(file) {
  const name = (file?.name || "").toLowerCase();
  if (name.endsWith(".txt") || name.endsWith(".md") || name.endsWith(".csv") || name.endsWith(".json")) {
    return (await file.text()).slice(0, 60000);
  }
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let text = "";
  try {
    const decoded = new TextDecoder("latin1").decode(bytes);
    // Extract readable text segments from PDF streams / DOCX XML without external dependencies
    const matches = decoded.match(/[A-Za-z0-9@._+#/,:;\-\s]{5,}/g) || [];
    text = matches
      .filter((chunk) => !/^(obj|endobj|stream|endstream|xref|trailer|startxref)$/i.test(chunk.trim()))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  } catch {
    text = "";
  }
  return text.slice(0, 40000);
}

const KNOWN_SKILLS = [
  "Python", "JavaScript", "TypeScript", "React", "Next.js", "Node.js", "FastAPI", "Django",
  "Java", "Go", "Rust", "C++", "SQL", "PostgreSQL", "MongoDB", "Redis", "Docker", "Kubernetes",
  "AWS", "GCP", "Azure", "Machine Learning", "PyTorch", "TensorFlow", "LLM", "RAG", "LangChain",
  "Product Management", "Figma", "UI/UX", "Data Analysis", "Excel", "PowerBI", "Tableau",
  "System Design", "GraphQL", "REST API", "Git", "CI/CD", "Tailwind", "Flutter", "Android", "iOS",
];

export function extractSkillsFromText(text) {
  if (!text) return [];
  const lower = text.toLowerCase();
  return KNOWN_SKILLS.filter((skill) => {
    const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(lower);
  });
}

const RESUME_SECTION_RE = /\b(resume|curriculum\s+vitae|cv|summary|profile|experience|education|skills|projects|certifications|contact)\b/i;

export function extractProfileFieldsFromText(text) {
  const raw = (text || "").trim();
  const skills = extractSkillsFromText(raw);
  if (!raw) {
    return {
      candidate_name: "",
      candidate_email: "",
      phone: "",
      linkedin_url: "",
      github_url: "",
      portfolio_url: "",
      college: "",
      degree: "",
      graduation_year: "",
      years_experience: "",
      skills: [],
      cover_pitch: "",
    };
  }

  let candidate_email = "";
  const emailMatches = raw.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,12}\b/g) || [];
  for (const em of emailMatches) {
    const lower = em.toLowerCase();
    if (
      lower.startsWith("noreply@") ||
      lower.startsWith("no-reply@") ||
      /\.(png|jpg|jpeg|gif|svg|webp|css|js)$/.test(lower)
    ) {
      continue;
    }
    candidate_email = em;
    break;
  }
  const emailDomain = candidate_email ? candidate_email.split("@")[1].toLowerCase() : "";

  let candidate_name = "";
  const lines = raw.split(/\r?\n/).slice(0, 8);
  for (const line of lines) {
    const clean = line.replace(/\s+/g, " ").trim().replace(/^[-|•·,: ]+|[-|•·,: ]+$/g, "");
    if (!clean || clean.length > 60 || clean.includes("@") || clean.toLowerCase().includes("http")) continue;
    if (/\d/.test(clean) || RESUME_SECTION_RE.test(clean)) continue;
    const parts = clean.split(/\s+/);
    if (parts.length >= 2 && parts.length <= 5 && parts.every((w) => /^[A-Za-z.'-]+$/.test(w))) {
      candidate_name = parts.join(" ");
      break;
    }
  }

  let phone = "";
  const phoneMatches = raw.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}/g) || [];
  for (const p of phoneMatches) {
    const digits = p.replace(/\D/g, "");
    if (digits.length >= 10 && digits.length <= 14) {
      phone = p.trim();
      break;
    }
  }

  let linkedin_url = "";
  let github_url = "";
  let portfolio_url = "";
  const urlRe = /(?:https?:\/\/)?(?:www\.)?[A-Za-z0-9.-]+\.[A-Za-z]{2,10}(?:\/[^\s|,;)<>\]]*)?/g;
  for (const m of raw.matchAll(urlRe)) {
    const cleanU = m[0].replace(/[.,;:)]+$/, "");
    const start = Math.max(0, (m.index ?? 0) - 1);
    const end = Math.min(raw.length, (m.index ?? 0) + cleanU.length + 1);
    if (raw.slice(start, end).includes("@")) continue;
    const lower = cleanU.toLowerCase();
    if (emailDomain && (lower === emailDomain || lower.endsWith("." + emailDomain))) continue;
    if (candidate_email && candidate_email.toLowerCase().includes(lower)) continue;
    if (/\.(js|ts|py|css|png|jpg|pdf)$/.test(lower)) continue;
    const full = /^https?:\/\//i.test(cleanU) ? cleanU : `https://${cleanU}`;
    if (lower.includes("linkedin.com/") && !linkedin_url) linkedin_url = full;
    else if (lower.includes("github.com/") && !github_url) github_url = full;
    else if (!lower.includes("linkedin.com") && !lower.includes("github.com") && !portfolio_url) portfolio_url = full;
  }

  let college = "";
  for (const line of raw.split(/\r?\n/)) {
    const clean = line.replace(/\s+/g, " ").trim();
    if (clean.length <= 120 && /\b(university|institute of technology|iit|nit|iiit|bits|college|school of)\b/i.test(clean)) {
      college = clean.replace(/^(education|b\.?tech|m\.?tech|mca|bca|b\.?sc|mba|b\.?e\.?)\s*[:,-]?\s*/i, "").slice(0, 100);
      break;
    }
  }

  const degMatch = raw.match(/\b((?:B\.?\s*Tech|M\.?\s*Tech|B\.E|M\.E|MCA|BCA|MBA|BBA|B\.?\s*Sc|M\.?\s*Sc|Ph\.?\s*D|Bachelor(?:'s)?|Master(?:'s)?)\b\.?(?:\s+(?:in|of))?[^,\n|]{0,45})/i);
  const degree = degMatch ? degMatch[1].replace(/\s+/g, " ").trim().replace(/[ ,-|]+$/, "").slice(0, 80) : "";
  const yearMatch = raw.match(/\b(199\d|20[0-3]\d)\b/);
  const expMatch = raw.match(/\b(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)\b/i);

  const cover_pitch = skills.length
    ? `Hands-on builder with ${skills.slice(0, 6).join(", ")}.`
    : "";

  return {
    candidate_name,
    candidate_email,
    phone,
    linkedin_url,
    github_url,
    portfolio_url,
    college,
    degree,
    graduation_year: yearMatch ? yearMatch[1] : "",
    years_experience: expMatch ? expMatch[1] : "",
    skills,
    cover_pitch,
  };
}
