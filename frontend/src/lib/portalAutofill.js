/**
 * Portal Sign-In & One-Click Auto-Fill Engine
 * Zero passwords stored. Users complete sign-in / sign-up / OTP / CAPTCHA safely in their own
 * browser session, then confirm here to unlock 1-click form auto-fill via the local bookmarklet
 * or 1-click copy chips.
 */

export const DEFAULT_JOB_PORTALS = [
  { id: "hopin", name: "Hopin Express (Direct ATS)", domain: "boards.greenhouse.io", category: "Instant Apply + Referral", authHint: "Live ATS match + pre-written outreach" },
  { id: "workday", name: "Workday ATS", domain: "myworkdayjobs.com", category: "Enterprise ATS", authHint: "Auto-fills data-automation-id Workday fields" },
  { id: "naukri", name: "Naukri.com", domain: "naukri.com", category: "India Hiring #1", authHint: "Login / Register with Email or OTP" },
  { id: "linkedin", name: "LinkedIn", domain: "linkedin.com", category: "Global & Referrals", authHint: "Sign in / Easy Apply + Insider Referrals" },
  { id: "wellfound", name: "Wellfound", domain: "wellfound.com", category: "Startups", authHint: "Log in / Sign up for startup roles" },
  { id: "internshala", name: "Internshala", domain: "internshala.com", category: "India / Early Career", authHint: "Login / Register with Google or Email" },
  { id: "indeed", name: "Indeed", domain: "indeed.com", category: "Global & India", authHint: "Sign in / Create account" },
  { id: "instahyre", name: "Instahyre", domain: "instahyre.com", category: "India Tech", authHint: "Login / Sign up for curated invites" },
  { id: "cutshort", name: "Cutshort", domain: "cutshort.io", category: "India Tech", authHint: "Login / Sign up with Email or LinkedIn" },
  { id: "greenhouse", name: "Greenhouse ATS", domain: "boards.greenhouse.io", category: "Direct Company ATS", authHint: "No account needed on most roles" },
  { id: "lever", name: "Lever ATS", domain: "jobs.lever.co", category: "Direct Company ATS", authHint: "No account needed on most roles" },
];

export const DEFAULT_VAULT = {
  phone: "",
  city: "",
  linkedin_url: "",
  github_url: "",
  portfolio_url: "",
  current_company: "",
  current_title: "",
  years_experience: "",
  current_ctc: "",
  expected_ctc: "",
  notice_period: "Immediate",
  degree: "",
  graduation_year: "",
  cover_pitch: "",
};

export function buildAutofillFields(vault = {}, profile = {}) {
  const name = (profile.candidate_name || "").trim();
  const [firstName, ...rest] = name.split(/\s+/).filter(Boolean);
  const lastName = rest.join(" ");

  return [
    { key: "full_name", label: "Full Name", value: name },
    { key: "first_name", label: "First Name", value: firstName || "" },
    { key: "last_name", label: "Last Name", value: lastName },
    { key: "email", label: "Email", value: (profile.candidate_email || "").trim() },
    { key: "phone", label: "Phone", value: (vault.phone || "").trim() },
    { key: "location", label: "City / Location", value: (vault.city || profile.target_location || "").trim() },
    { key: "linkedin", label: "LinkedIn URL", value: (vault.linkedin_url || "").trim() },
    { key: "github", label: "GitHub URL", value: (vault.github_url || "").trim() },
    { key: "portfolio", label: "Portfolio / Website", value: (vault.portfolio_url || "").trim() },
    { key: "current_company", label: "Current Company", value: (vault.current_company || "").trim() },
    { key: "current_title", label: "Current Role", value: (vault.current_title || profile.target_role || "").trim() },
    { key: "years_experience", label: "Experience (Years)", value: (vault.years_experience || "").trim() },
    { key: "current_ctc", label: "Current CTC / Salary", value: (vault.current_ctc || "").trim() },
    { key: "expected_ctc", label: "Expected CTC / Salary", value: (vault.expected_ctc || "").trim() },
    { key: "notice_period", label: "Notice Period", value: (vault.notice_period || profile.availability || "Immediate").trim() },
    { key: "college", label: "College / University", value: (profile.college || "").trim() },
    { key: "degree", label: "Degree", value: (vault.degree || "").trim() },
    { key: "graduation_year", label: "Graduation Year", value: (vault.graduation_year || "").trim() },
    { key: "work_auth", label: "Work Authorization", value: (profile.work_authorization || "").trim() },
    { key: "skills", label: "Skills", value: (profile.skills_summary || "").trim() },
    { key: "cover_pitch", label: "Why Hire Me / Summary", value: (vault.cover_pitch || "").trim() },
  ];
}

export function buildAutofillSheet(vault = {}, profile = {}) {
  return buildAutofillFields(vault, profile)
    .filter((f) => Boolean(f.value))
    .map((f) => `${f.label}: ${f.value}`)
    .join("\n");
}

/**
 * Generates a self-contained browser bookmarklet that fills non-password form fields on any
 * signed-in job portal or ATS page in 1 click without sending data to any external server.
 */
export function buildAutofillBookmarklet(vault = {}, profile = {}) {
  const fields = {};
  buildAutofillFields(vault, profile).forEach((f) => {
    if (f.value) fields[f.key] = f.value;
  });

  const payloadJson = JSON.stringify(fields);
  const script = `(function(){var d=${payloadJson};var m=[["first_name",/first.?name|given.?name/i],["last_name",/last.?name|family.?name|surname/i],["full_name",/full.?name|your.?name|^name$/i],["email",/e-?mail/i],["phone",/phone|mobile|tel|contact.?number|whatsapp/i],["linkedin",/linkedin/i],["github",/github/i],["portfolio",/portfolio|website|personal.?site|blog/i],["location",/city|location|address|current.?city/i],["current_company",/current.?company|employer|organization/i],["current_title",/current.?title|job.?title|designation|headline/i],["years_experience",/years?.?of.?exp|total.?exp/i],["current_ctc",/current.?ctc|current.?salary|current.?comp/i],["expected_ctc",/expected.?ctc|expected.?salary|desired.?salary|salary.?expect/i],["notice_period",/notice.?period|availability|start.?date|when.?can.?you.?start/i],["college",/college|university|school|institute/i],["degree",/degree|qualification|education/i],["graduation_year",/grad.?year|passing.?year|year.?of.?grad/i],["skills",/skills|tech.?stack|technologies/i],["cover_pitch",/cover.?letter|additional.?info|why.?you|summary|about.?you|pitch|message/i]];var els=document.querySelectorAll("input,textarea");var n=0;function setV(el,v){var proto=el.tagName==="TEXTAREA"?window.HTMLTextAreaElement.prototype:window.HTMLInputElement.prototype;var s=Object.getOwnPropertyDescriptor(proto,"value");if(s&&s.set){s.set.call(el,v);}else{el.value=v;}el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));}els.forEach(function(el){if(el.disabled||el.readOnly)return;var t=(el.type||"").toLowerCase();if(["password","hidden","file","submit","button","checkbox","radio"].indexOf(t)>=0)return;if(el.value&&el.value.trim().length>0)return;var lbl="";if(el.id){var l=document.querySelector('label[for="'+el.id+'"]');if(l)lbl=l.innerText||"";}if(!lbl&&el.closest){var p=el.closest("label");if(p)lbl=p.innerText||"";}var key=[el.name,el.id,el.placeholder,el.getAttribute("aria-label"),el.getAttribute("data-automation-id"),el.getAttribute("data-uxi-element-id"),el.getAttribute("autocomplete"),lbl].filter(Boolean).join(" ");for(var i=0;i<m.length;i++){var k=m[i][0];if(d[k]&&m[i][1].test(key)){setV(el,d[k]);n++;break;}}});var toast=document.createElement("div");toast.textContent="NeuralJobs Auto-Fill (Workday + ATS): Filled "+n+" field"+(n===1?"":"s")+" — review before submitting.";toast.style.cssText="position:fixed;bottom:20px;right:20px;z-index:2147483647;background:#0F172A;color:#fff;padding:12px 18px;border-radius:12px;font:600 13px system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3);border:1px solid rgba(16,185,129,.45);";document.body.appendChild(toast);setTimeout(function(){toast.remove();},4500);})();`;
  return `javascript:${encodeURIComponent(script)}`;
}

/**
 * Generates portal-specific copy, Q&A kits, and live search links for Hopin, Workday, Naukri, and LinkedIn.
 */
export function buildPortalBotKit(portalId, profile = {}, vault = {}, companyInput = "") {
  const mode = (portalId || "hopin").toLowerCase();
  const name = (profile.candidate_name || "Candidate").trim() || "Candidate";
  const role = (profile.target_role || vault.current_title || "Software Engineer").trim() || "Software Engineer";
  const loc = (vault.city || profile.target_location || "Bengaluru, India").trim() || "Bengaluru, India";
  const company = (companyInput || "").trim() || "Target Company";
  const hasExplicitCompany = Boolean((companyInput || "").trim());
  const college = (profile.college || "").trim();
  const availability = (vault.notice_period || profile.availability || "Immediate").trim();
  const workAuth = (profile.work_authorization || "Open to India, remote, or visa-sponsored roles").trim();
  const skills = (profile.skills_summary || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const topSkills = skills.slice(0, 5).join(", ") || role;
  const gUrl = (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;

  if (mode === "workday") {
    const screeningQa = [
      {
        q: "Work Authorization & Availability",
        a: `${workAuth} · Notice / Availability: ${availability} · City: ${loc}`,
      },
      {
        q: `Why ${company} (${role})?`,
        a: `I bring hands-on production skills across ${topSkills}${vault.years_experience ? ` (${vault.years_experience} yrs experience)` : ""} and can contribute from Day 1 with ${availability} availability.`,
      },
      {
        q: "Core Stack & Education Summary",
        a: `${skills.slice(0, 10).join(", ") || "Upload resume in Auto-Fill Vault to populate skills"}${college ? ` · ${college}` : ""}${vault.degree ? ` (${vault.degree})` : ""}`,
      },
    ];
    return {
      portal: "workday",
      title: "Workday ATS Auto-Fill Bot",
      subtitle: "Built for Workday myworkdayjobs.com forms (`data-automation-id` selectors + screening answers).",
      badges: ["Workday data-automation-id", "My Information", "Screening Q&A"],
      screeningQa,
      searchLinks: [
        { label: `Workday Portals (${hasExplicitCompany ? company : role})`, url: gUrl(`site:myworkdayjobs.com "${hasExplicitCompany ? company : role}" "${loc}"`) },
        { label: "India Workday Engineering Roles", url: gUrl(`site:myworkdayjobs.com "${role}" (Bengaluru OR Hyderabad OR Pune OR India)`) },
        { label: "Direct Workday Sign-In Pages", url: gUrl(`site:myworkdayjobs.com "${hasExplicitCompany ? company : "careers"}" "Sign In"`) },
      ],
      botPrompt: `Generate tailored Workday application answers and check requirements for ${role} at ${company}`,
    };
  }

  if (mode === "naukri") {
    const rawCity = loc.toLowerCase();
    const knownIndiaCities = ["bengaluru", "bangalore", "hyderabad", "pune", "mumbai", "delhi", "gurugram", "gurgaon", "noida", "chennai", "kolkata", "india"];
    const matchedCity = knownIndiaCities.find((c) => rawCity.includes(c));
    const citySlug = matchedCity || (loc.includes("&") || loc.includes("/") ? "india" : (loc.split(",")[0].trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") || "india"));
    const roleSlug = role.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "software-engineer";
    const headline = `${role} | ${skills.slice(0, 6).join(", ") || "Open to Opportunities"} | ${availability}${college ? ` | ${college}` : ""}`.slice(0, 250);
    const keySkills = skills.slice(0, 14).join(", ") || "Add skills or upload resume to populate Naukri Key Skills";
    const recruiterDm = [
      `Hi ${company} Hiring Team — reaching out regarding your ${role} opening in ${loc}.`,
      `Core skills: ${topSkills}.${vault.current_ctc ? ` Current: ${vault.current_ctc}.` : ""}${vault.expected_ctc ? ` Expected: ${vault.expected_ctc}.` : ""} Availability: ${availability}.`,
      `Happy to share my updated CV cleanly. Best regards, ${name}${profile.candidate_email ? ` (${profile.candidate_email})` : ""}`,
    ].join("\n");
    return {
      portal: "naukri",
      title: "Naukri India Recruiter Bot",
      subtitle: "India-first profile headline optimizer, key-skills string, city search links & recruiter outreach DM.",
      badges: ["India Hubs", "250c ATS Headline", "Recruiter DM"],
      headline,
      keySkills,
      recruiterDm,
      searchLinks: [
        { label: `Naukri ${role} in ${loc.split(",")[0]}`, url: `https://www.naukri.com/${roleSlug}-jobs-in-${citySlug}` },
        { label: "Naukri Fresh India Tech Hubs (X-Ray)", url: gUrl(`site:naukri.com "${role}" (Bengaluru OR Hyderabad OR Pune OR Gurugram OR Remote)`) },
        { label: `Naukri ${company} Openings`, url: gUrl(`site:naukri.com "${company}" "${role}"`) },
      ],
      botPrompt: `Optimize my Naukri profile headline and draft a recruiter outreach message for ${role} at ${company} in ${loc}`,
    };
  }

  if (mode === "linkedin") {
    const rawConn = `Hi! Connecting regarding ${role} at ${company}. My background covers ${topSkills}${college ? ` (${college})` : ""}, and I'd appreciate a quick referral chat if aligned. Thanks, ${name}!`;
    const connectionNote = rawConn.length <= 300 ? rawConn : `${rawConn.slice(0, 297).trim()}...`;
    const referralDm = `Hi there — I saw ${company} is hiring for ${role}. I build with ${topSkills} and can join ${availability}. If my profile matches what your team needs, would you be open to referring me or pointing me to the hiring manager? Thanks, ${name}!`;
    const peopleKw = [hasExplicitCompany ? company : "", role, college].filter(Boolean).join(" ").trim() || role;
    return {
      portal: "linkedin",
      title: "LinkedIn Referral & Networking Bot",
      subtitle: "1-click company insider/alumni lookup, <300-char connection note, referral DM & Easy Apply search.",
      badges: ["Insider / Alumni Finder", "<300c Connection Note", "Easy Apply"],
      connectionNote,
      referralDm,
      searchLinks: [
        { label: `LinkedIn ${hasExplicitCompany ? company : "Company"} Alumni & Insiders`, url: `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(peopleKw)}` },
        { label: "LinkedIn Active Hiring & Referral Posts", url: gUrl(`site:linkedin.com/posts ("we are hiring" OR "happy to refer" OR "#referral") "${role}" "${loc}"`) },
        { label: `LinkedIn Jobs (${hasExplicitCompany ? company : role})`, url: `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(hasExplicitCompany ? `${role} ${company}` : role)}&location=${encodeURIComponent(loc)}` },
      ],
      botPrompt: `Find referrals at ${company} for ${role} and write my LinkedIn connection note + follow-up DM`,
    };
  }

  const applySubject = `Application: ${role} at ${company} — ${name}`;
  const applyBody = `Hi ${company} Hiring Team,\n\nI am applying for ${role} (${loc}). My core skills include ${topSkills} with ${availability} availability.\n\nI have attached my resume and would welcome a brief conversation.\n\nBest regards,\n${name}`;
  return {
    portal: "hopin",
    title: "Hopin Express Apply & Referral Bot",
    subtitle: "Instant company ATS hunting paired with tailored Apply Email + Employee Referral notes.",
    badges: ["Fresh <24h ATS", "Paired Apply + Referral", "1-Click Queue"],
    applySubject,
    applyBody,
    searchLinks: [
      { label: `Direct ATS X-Ray (${hasExplicitCompany ? company : role})`, url: gUrl(`(site:boards.greenhouse.io OR site:jobs.lever.co OR site:jobs.ashbyhq.com) "${hasExplicitCompany ? company : role}" "${loc}"`) },
      { label: "India Fintech & Enterprise ATS Boards", url: gUrl(`(site:boards.greenhouse.io OR site:jobs.lever.co OR site:jobs.ashbyhq.com) (Razorpay OR Groww OR CRED OR Meesho OR MongoDB OR Rubrik) "${role}"`) },
    ],
    botPrompt: `Find fresh live ${role} openings${hasExplicitCompany ? ` at ${company}` : " at Razorpay or Stripe"} and queue Apply + Referral drafts`,
  };
}
