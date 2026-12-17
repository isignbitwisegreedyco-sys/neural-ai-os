/**
 * Portal Sign-In & One-Click Auto-Fill Engine
 * Zero passwords stored. Users complete sign-in / sign-up / OTP / CAPTCHA safely in their own
 * browser session, then confirm here to unlock 1-click form auto-fill via the local bookmarklet
 * or 1-click copy chips.
 */

export const DEFAULT_JOB_PORTALS = [
  { id: "linkedin", name: "LinkedIn", domain: "linkedin.com", category: "Global & India", authHint: "Sign in / Join with Google or Email" },
  { id: "naukri", name: "Naukri.com", domain: "naukri.com", category: "India", authHint: "Login / Register with Email or OTP" },
  { id: "wellfound", name: "Wellfound", domain: "wellfound.com", category: "Startups", authHint: "Log in / Sign up for startup roles" },
  { id: "internshala", name: "Internshala", domain: "internshala.com", category: "India / Early Career", authHint: "Login / Register with Google or Email" },
  { id: "indeed", name: "Indeed", domain: "indeed.com", category: "Global & India", authHint: "Sign in / Create account" },
  { id: "instahyre", name: "Instahyre", domain: "instahyre.com", category: "India Tech", authHint: "Login / Sign up for curated invites" },
  { id: "cutshort", name: "Cutshort", domain: "cutshort.io", category: "India Tech", authHint: "Login / Sign up with Email or LinkedIn" },
  { id: "greenhouse", name: "Greenhouse ATS", domain: "boards.greenhouse.io", category: "Direct Company ATS", authHint: "No account needed on most roles" },
  { id: "lever", name: "Lever ATS", domain: "jobs.lever.co", category: "Direct Company ATS", authHint: "No account needed on most roles" },
  { id: "workday", name: "Workday ATS", domain: "myworkdayjobs.com", category: "Enterprise ATS", authHint: "Create account per company portal" },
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
  const script = `(function(){var d=${payloadJson};var m=[["first_name",/first.?name|given.?name/i],["last_name",/last.?name|family.?name|surname/i],["full_name",/full.?name|your.?name|^name$/i],["email",/e-?mail/i],["phone",/phone|mobile|tel|contact.?number|whatsapp/i],["linkedin",/linkedin/i],["github",/github/i],["portfolio",/portfolio|website|personal.?site|blog/i],["location",/city|location|address|current.?city/i],["current_company",/current.?company|employer|organization/i],["current_title",/current.?title|job.?title|designation|headline/i],["years_experience",/years?.?of.?exp|total.?exp/i],["current_ctc",/current.?ctc|current.?salary|current.?comp/i],["expected_ctc",/expected.?ctc|expected.?salary|desired.?salary|salary.?expect/i],["notice_period",/notice.?period|availability|start.?date|when.?can.?you.?start/i],["college",/college|university|school|institute/i],["degree",/degree|qualification|education/i],["graduation_year",/grad.?year|passing.?year|year.?of.?grad/i],["skills",/skills|tech.?stack|technologies/i],["cover_pitch",/cover.?letter|additional.?info|why.?you|summary|about.?you|pitch|message/i]];var els=document.querySelectorAll("input,textarea");var n=0;function setV(el,v){var proto=el.tagName==="TEXTAREA"?window.HTMLTextAreaElement.prototype:window.HTMLInputElement.prototype;var s=Object.getOwnPropertyDescriptor(proto,"value");if(s&&s.set){s.set.call(el,v);}else{el.value=v;}el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));}els.forEach(function(el){if(el.disabled||el.readOnly)return;var t=(el.type||"").toLowerCase();if(["password","hidden","file","submit","button","checkbox","radio"].indexOf(t)>=0)return;if(el.value&&el.value.trim().length>0)return;var lbl="";if(el.id){var l=document.querySelector('label[for="'+el.id+'"]');if(l)lbl=l.innerText||"";}if(!lbl&&el.closest){var p=el.closest("label");if(p)lbl=p.innerText||"";}var key=[el.name,el.id,el.placeholder,el.getAttribute("aria-label"),lbl].filter(Boolean).join(" ");for(var i=0;i<m.length;i++){var k=m[i][0];if(d[k]&&m[i][1].test(key)){setV(el,d[k]);n++;break;}}});var toast=document.createElement("div");toast.textContent="Neural Career OS: Filled "+n+" field"+(n===1?"":"s")+" — review before submitting.";toast.style.cssText="position:fixed;bottom:20px;right:20px;z-index:2147483647;background:#111;color:#fff;padding:12px 18px;border-radius:12px;font:600 13px system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3);";document.body.appendChild(toast);setTimeout(function(){toast.remove();},4500);})();`;
  return `javascript:${encodeURIComponent(script)}`;
}
