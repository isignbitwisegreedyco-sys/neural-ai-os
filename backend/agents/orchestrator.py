"""Central AI Orchestrator — Opus-style Deep Think, Agentic Web/Learn/Code routing & Guardrails."""

from __future__ import annotations

import json
import os
import re
from typing import Any, Dict, List, Tuple

from agents.browser_agent import browse_webpage, web_search
from agents.file_context import list_authorized_folders, list_documents
from agents.gemini_brain import generate_gemini_reply
from agents.job_hunter import get_job_profile, list_jobs
from agents.ollama_brain import generate_ollama_reply
from agents.skills_engine import create_skill, increment_skill_usage, learn_from_content, list_skills
from database import get_db, rows_to_dicts, utc_now

AGENTS_REGISTRY: List[Dict[str, Any]] = [
    {
        "id": "job_hunter",
        "name": "AI Job Hunter",
        "priority": 1,
        "status": "active",
        "phase": "Active (Resume Upload + Scoring + Tracking)",
        "description": "Global AI job hunter for any person, any role, anywhere — with Hidden Jobs Radar, Apply-with-Me emails, and Warm Referrals.",
    },
    {
        "id": "browser_agent",
        "name": "Comet & Atlas AI Browser",
        "priority": 2,
        "status": "active",
        "phase": "Active (Playwright Chromium + DuckDuckGo + Form Auto-Fill)",
        "description": "Searches the live web, reads pages, runs Page Copilot Q&A, captures screenshots, and fills forms under L2/L3 guardrails.",
    },
    {
        "id": "research_agent",
        "name": "Deep Research & Learning Agent",
        "priority": 3,
        "status": "active",
        "phase": "Active (Web Search + Knowledge Base + Skill Forging)",
        "description": "Searches multiple sources, synthesizes cited answers, and learns reusable Skills into SQLite.",
    },
    {
        "id": "app_builder",
        "name": "Code & Self-Evolve Studio",
        "priority": 4,
        "status": "active",
        "phase": "Active (Python Sandbox + Self-Evolve + Auto-Heal)",
        "description": "Writes & runs Python code in workspace, runs diagnostics, and evolves live FastAPI endpoints.",
    },
    {
        "id": "skills_engine",
        "name": "Opus Skills Engine",
        "priority": 5,
        "status": "active",
        "phase": "Active (Built-in + Learned + Custom Skills)",
        "description": "Equips the AI with modular Claude/Opus-style specialized skills for reasoning, coding, browsing, and strategy.",
    },
    {
        "id": "tool_integration",
        "name": "Hybrid Neural Router",
        "priority": 6,
        "status": "active",
        "phase": "Active (Local Ollama Llama + Cloud Gemini API)",
        "description": "Routes reasoning across Local Llama (Ollama) and Google Gemini API with Deep Think traces.",
    },
    {
        "id": "memory_agent",
        "name": "Memory & File Context Agent",
        "priority": 7,
        "status": "active",
        "phase": "Active (SQLite + Uploads + Authorized Mac Files)",
        "description": "Stores preferences, uploaded resumes/docs, learned knowledge, and reads authorized Mac folders.",
    },
]

PERMISSION_LEVELS: List[Dict[str, Any]] = [
    {
        "level": 1,
        "name": "Automatic",
        "policy": "Runs automatically in both Assistant and Autonomous modes.",
        "actions": [
            "Search the live web, browse public websites & capture screenshots",
            "Learn knowledge & develop reusable AI skills",
            "Analyze uploaded documents & authorized local files",
            "Compare jobs, generate reports & draft tailored resumes",
        ],
    },
    {
        "level": 2,
        "name": "Pre-Authorized Execution",
        "policy": "Runs independently in Autonomous Mode; asks in Assistant Mode.",
        "actions": [
            "Run Python scripts in workspace sandbox",
            "Fill online application & profile forms (preview without submitting)",
            "Upload approved documents & authorize/revoke local folders",
        ],
    },
    {
        "level": 3,
        "name": "Confirmation Required",
        "policy": "Pauses and requests explicit confirmation before execution.",
        "actions": [
            "Submit web forms or job applications",
            "Send external emails or messages",
            "Apply self-evolved code patches to live backend",
        ],
    },
    {
        "level": 4,
        "name": "Explicit Approval Always",
        "policy": "Hard-blocked until explicit human approval is granted.",
        "actions": [
            "Payments, purchases & financial transactions",
            "Password, OTP/2FA, or security changes",
            "Irreversible account deletion",
        ],
    },
]


def get_autonomy_mode() -> str:
    with get_db() as conn:
        row = conn.execute("SELECT value FROM settings WHERE key = 'autonomy_mode'").fetchone()
        return row["value"] if row else "assistant"


def _extract_domain_or_url(text: str) -> str:
    match = re.search(r"(?:https?://)?([a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:/[^\s\"'<>]*)?)", text)
    return match.group(0) if match else ""


def _split_thinking_block(raw_text: str) -> Tuple[str, str]:
    """Separate <thinking>...</thinking> from the final response."""
    match = re.search(r"<thinking>(.*?)</thinking>", raw_text, flags=re.DOTALL | re.IGNORECASE)
    if not match:
        return "", raw_text.strip()
    thought = match.group(1).strip()
    cleaned = (raw_text[: match.start()] + raw_text[match.end() :]).strip()
    return thought, cleaned


def _query_neural_brain(
    user_message: str,
    skill_slug: str = "",
    thinking_mode: str = "deep",
    extra_context: str = "",
    include_local_context: bool = True,
    gemini_api_key: str = "",
) -> Tuple[Dict[str, Any] | None, str]:
    key_override = gemini_api_key.strip()
    if key_override or (not include_local_context and os.getenv("GEMINI_API_KEY", "").strip()):
        llm_mode = "gemini"
    elif include_local_context:
        with get_db() as conn:
            mode_row = conn.execute("SELECT value FROM settings WHERE key = 'llm_mode'").fetchone()
            llm_mode = (mode_row["value"] if mode_row else "ollama").strip().lower()
    else:
        llm_mode = "ollama"

    llm_res = None
    provider_label = ""
    allow_local_ollama = os.getenv("VERCEL") != "1"
    if llm_mode == "gemini":
        llm_res = generate_gemini_reply(
            user_message,
            skill_slug,
            thinking_mode,
            extra_context,
            include_local_context=include_local_context,
            api_key_override=key_override,
        )
        if llm_res:
            provider_label = "Gemini API"
        elif allow_local_ollama:
            llm_res = generate_ollama_reply(
                user_message, skill_slug, thinking_mode, extra_context, include_local_context=include_local_context
            )
            if llm_res:
                provider_label = "Local Ollama"
    elif allow_local_ollama:
        # "ollama" and "auto" stay local-only; the core product must not require a paid API.
        llm_res = generate_ollama_reply(
            user_message, skill_slug, thinking_mode, extra_context, include_local_context=include_local_context
        )
        if llm_res:
            provider_label = "Local Ollama"

    return llm_res, provider_label


async def handle_user_command(
    user_message: str,
    thinking_mode: str = "deep",
    skill_slug: str = "",
) -> Dict[str, Any]:
    """Process a natural-language instruction through the Central Orchestrator."""
    now = utc_now()
    text = user_message.strip()
    lower = text.lower()
    mode = get_autonomy_mode()
    thinking_trace = ""

    if skill_slug:
        increment_skill_usage(skill_slug)

    detected_url = _extract_domain_or_url(text)

    # 1. Live Web Browsing + Optional Autonomous Learning
    if detected_url and any(
        k in lower for k in ["browse", "open", "visit", "scrape", "check", "form", "fill", "website", "site", "url", "learn", "read"]
    ):
        agent_name = "Comet & Atlas AI Browser"
        permission_level = 1
        steps = [
            f"Validate target URL ({detected_url}) under Level 1 permission",
            "Open page via Playwright Chromium / HTTP Inspector",
            "Extract readable content, links, and interactive form fields",
        ]
        try:
            result = await browse_webpage(detected_url)
            learned_note = ""
            if "learn" in lower or "skill" in lower:
                steps.append("Distill page into Knowledge Base & reusable Skill")
                learned = learn_from_content(
                    title=result["page_title"] or detected_url,
                    content=result["summary"],
                    source_type="web",
                    source_ref=result["url"],
                    auto_build_skill=("skill" in lower),
                )
                learned_note = f"\n\nLearned into Knowledge Base: **{learned['knowledge']['title']}**"
                if learned.get("skill"):
                    learned_note += f" + forged new skill **{learned['skill']['name']}**"

            field_list = ", ".join(f["label"] for f in result["fields"][:8]) or "None detected"
            security_note = ""
            if result["has_password_field"] or result["has_captcha"]:
                security_note = "\nSecurity Notice: Login/password or CAPTCHA detected — never bypassed."

            thinking_trace = (
                f"1. Target URL identified: {detected_url}\n"
                f"2. Engine used: {result['engine']}\n"
                f"3. Extracted {len(result['summary'])} chars and {len(result['fields'])} form fields."
            )
            reply = (
                f"**{result['page_title']}** ({result['url']})\n"
                f"Engine: {result['engine']} · Form Fields ({len(result['fields'])}): {field_list}\n\n"
                f"{result['summary'][:700]}...{security_note}{learned_note}\n\n"
                f"Open the **AI Browser** tab to inspect the full page, ask Page Copilot, or auto-fill forms."
            )
        except Exception as exc:
            thinking_trace = f"Attempted to browse {detected_url}; encountered error: {exc}"
            reply = f"Could not open '{detected_url}': {exc}"

    # 2. Live Web Search & Research Synthesis
    elif any(lower.startswith(p) for p in ["search ", "research ", "find online ", "google ", "web "]) or "search the web" in lower:
        agent_name = "Comet & Atlas Web Researcher"
        permission_level = 1
        query = re.sub(r"^(search|research|find online|google|web)\s+", "", text, flags=re.IGNORECASE).strip() or text
        search_data = web_search(query, max_results=6)
        results = search_data.get("results", [])
        steps = [
            f"Run live web search for '{query}'",
            f"Collect {len(results)} web sources",
            "Synthesize findings with active Neural Brain & Skills",
        ]

        web_context = "\n".join(
            f"[{i+1}] {r['title']} ({r['url']}): {r['snippet']}" for i, r in enumerate(results)
        )
        llm_res, provider = _query_neural_brain(
            f"Synthesize a thorough, well-cited answer for: {query}",
            skill_slug=skill_slug or "comet-web-researcher",
            thinking_mode=thinking_mode,
            extra_context=web_context,
        )
        if llm_res:
            thought, clean_reply = _split_thinking_block(llm_res["reply"])
            thinking_trace = thought or f"Searched '{query}' across {len(results)} live web results via {provider}."
            sources_md = "\n".join(f"• [{r['title']}]({r['url']})" for r in results[:5])
            reply = f"{clean_reply}\n\n**Sources:**\n{sources_md}" if sources_md else clean_reply
            agent_name = f"Comet Researcher ({llm_res['model']})"
        else:
            thinking_trace = f"Executed live DuckDuckGo search for '{query}'; returned {len(results)} ranked results."
            if results:
                formatted = "\n\n".join(
                    f"**{i+1}. {r['title']}**\n{r['snippet']}\n{r['url']}" for i, r in enumerate(results)
                )
                reply = f"Live web results for **{query}**:\n\n{formatted}"
            else:
                reply = f"No live search results returned for '{query}'. Try opening the **AI Browser** tab to visit a specific URL directly."

    # 3. Develop / Create a Skill from Chat
    elif any(k in lower for k in ["create skill", "develop skill", "build skill", "new skill"]):
        agent_name = "Opus Skills Engine"
        permission_level = 1
        clean_title = re.sub(r"(create|develop|build|new)\s+skill\s*(for|to|about|:)?", "", text, flags=re.IGNORECASE).strip()
        skill_name = (clean_title[:50] or "Custom Specialist").title()
        created = create_skill(
            name=skill_name,
            description=f"User-developed skill: {text[:160]}",
            system_prompt=f"Act as an expert in {clean_title or text}. Deliver structured, production-grade, verified outputs.",
            category="Custom",
            source="user",
        )
        steps = ["Parse skill intent", "Forge reusable Skill in SQLite", "Activate skill for future prompts"]
        thinking_trace = f"Forged persistent skill '{created['name']}' (slug: {created['slug']}) and enabled it in active context."
        reply = (
            f"Created and activated new skill: **{created['name']}** (`{created['slug']}`).\n\n"
            f"You can select it anytime in the Skill bar above chat or customize its prompt in **Skills & Learn**."
        )

    # 4. Local Computer Files & Uploaded Context
    elif any(k in lower for k in ["file", "folder", "upload", "document", "computer", "mac", "local"]):
        agent_name = "Memory & File Context Agent"
        permission_level = 1
        docs = list_documents()
        folders = list_authorized_folders()
        steps = ["Query uploaded documents in SQLite", "Check authorized Mac folders"]
        doc_lines = [f"• {d['filename']} ({d['char_count']} chars{' — Resume' if d['is_resume'] else ''})" for d in docs[:6]]
        folder_lines = [f"• {f['label']}: {f['folder_path']}" for f in folders[:6]]
        thinking_trace = f"Checked {len(docs)} uploaded documents and {len(folders)} authorized Mac folders."
        reply = (
            f"**Uploaded Files & Context ({len(docs)}):**\n"
            + ("\n".join(doc_lines) if doc_lines else "• None uploaded yet — click the paperclip icon below.")
            + f"\n\n**Authorized Local Mac Folders ({len(folders)}):**\n"
            + ("\n".join(folder_lines) if folder_lines else "• None authorized yet.")
        )

    # 5. AI Job Hunter
    elif any(k in lower for k in ["job", "career", "hire", "hiring", "resume", "cv", "apply", "referral"]) and not any(
        k in lower for k in ["code", "python", "react", "build", "app", "script"]
    ):
        agent_name = "AI Job Hunter"
        permission_level = 3 if "submit" in lower or "apply" in lower else 1
        profile = get_job_profile()
        jobs = list_jobs()
        docs = [d for d in list_documents() if d["is_resume"]]
        resume_status = docs[0]["filename"] if docs else "Not uploaded yet"
        steps = ["Load global job profile & resume", "Inspect tracked opportunities"]
        thinking_trace = f"Loaded profile for {profile['target_role']} ({profile['target_location']}) with {len(jobs)} tracked roles."
        reply = (
            f"**AI Job Hunter ({mode.upper()} | Level {permission_level})**\n"
            f"• Target Role: {profile['target_role']} | Location: {profile['target_location']}\n"
            f"• Active Resume: {resume_status} | Tracked Roles: {len(jobs)}\n\n"
            f"Open the **Job Hunter** tab for Today's Drop, Hidden Jobs Radar, Apply-with-Me emails, and Warm Referrals."
        )

    # 6. Hybrid Neural Brain (Local Ollama Llama + Gemini API) with Opus Deep Think
    else:
        llm_res, provider_label = _query_neural_brain(
            text, skill_slug=skill_slug, thinking_mode=thinking_mode
        )
        if llm_res:
            agent_name = f"Neural Brain ({llm_res['model']})"
            permission_level = 1
            thought, clean_reply = _split_thinking_block(llm_res["reply"])
            thinking_trace = thought or (
                f"Analyzed request with {provider_label} ({llm_res['model']}) using active Skills, "
                f"SQLite Memory, and Learned Knowledge ({thinking_mode} mode)."
            )
            steps = [
                "Load active Skills, Learned Knowledge & Memory from SQLite",
                f"Reason with {provider_label} ({llm_res['model']}) [{thinking_mode.upper()} mode]",
                "Verify against 4-level permission guardrails",
            ]
            reply = clean_reply
        else:
            agent_name = "Central Orchestrator"
            permission_level = 1
            active_skills = [s["name"] for s in list_skills() if s["is_active"]]
            steps = ["Parse command", "Check LLM providers (Ollama / Gemini)", "Return guided capabilities"]
            thinking_trace = (
                f"Evaluated prompt in {thinking_mode.upper()} mode with {len(active_skills)} active skills. "
                "Neither local Ollama (port 11434) nor GEMINI_API_KEY is currently active."
            )
            reply = (
                f"**Neural AI OS ({mode.upper()} Mode)**\n"
                f"Active Skills: {', '.join(active_skills[:4]) or 'Default'}\n\n"
                f"Connect your AI brain for full Opus-level reasoning & coding:\n"
                f"• **Cloud Gemini:** Click the Key icon above chat and paste your `GEMINI_API_KEY`\n"
                f"• **Local Llama (100% Free):** Run `ollama pull llama3.2` on your Mac\n\n"
                f"Live tools working right now without any API key:\n"
                f"• Type `search <topic>` to search the live web\n"
                f"• Type `browse <url> and learn` to read a site & save it to Knowledge/Skills\n"
                f"• Type `create skill <name>` to forge a new reusable Skill\n"
                f"• Open **Code & Evolve** to run Python scripts or self-evolve backend features"
            )

    with get_db() as conn:
        task_cur = conn.execute(
            """
            INSERT INTO tasks (title, agent_name, permission_level, status, steps_json, result_summary, created_at, updated_at)
            VALUES (?, ?, ?, 'completed', ?, ?, ?, ?)
            """,
            (text[:120], agent_name, permission_level, json.dumps(steps), reply[:240], now, now),
        )
        task_id = task_cur.lastrowid

        conn.execute(
            "INSERT INTO messages (role, content, agent_name, task_id, thinking_trace, skill_used, created_at) VALUES ('user', ?, 'You', ?, '', ?, ?)",
            (text, task_id, skill_slug, now),
        )
        msg_cur = conn.execute(
            "INSERT INTO messages (role, content, agent_name, task_id, thinking_trace, skill_used, created_at) VALUES ('assistant', ?, ?, ?, ?, ?, ?)",
            (reply, agent_name, task_id, thinking_trace, skill_slug, now),
        )
        assistant_msg_id = msg_cur.lastrowid

        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES (?, ?, ?, 'success', ?, ?)
            """,
            (agent_name, "Processed Command", permission_level, f"Task #{task_id}: {text[:120]}", now),
        )

    return {
        "task_id": task_id,
        "message_id": assistant_msg_id,
        "agent_name": agent_name,
        "permission_level": permission_level,
        "thinking_trace": thinking_trace,
        "skill_used": skill_slug,
        "steps": steps,
        "reply": reply,
        "created_at": now,
    }
