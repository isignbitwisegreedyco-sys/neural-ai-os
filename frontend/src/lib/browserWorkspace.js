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
  };
}

export function loadBrowserState(overrides = {}) {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return createDefaultBrowserState(overrides);
    const parsed = JSON.parse(raw);
    const base = createDefaultBrowserState(overrides);
    return {
      ...base,
      ...parsed,
      profile: { ...base.profile, ...(parsed.profile || {}) },
      applicationVault: { ...base.applicationVault, ...(parsed.applicationVault || {}) },
      portalSessions: parsed.portalSessions && typeof parsed.portalSessions === "object" ? parsed.portalSessions : {},
      companyBoards: Array.isArray(parsed.companyBoards) && parsed.companyBoards.length
        ? parsed.companyBoards
        : base.companyBoards,
      publicApis: Array.isArray(parsed.publicApis) && parsed.publicApis.length
        ? parsed.publicApis
        : base.publicApis,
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
