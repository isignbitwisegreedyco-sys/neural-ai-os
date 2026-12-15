"""Agent 2: Intelligent Browser Agent powered by Playwright (Phase 3)."""

from __future__ import annotations

import json
import os
from typing import Any, Dict, List

from playwright.async_api import async_playwright

from database import SCREENSHOTS_DIR, get_db, rows_to_dicts, utc_now

SCHEME_PREFIX = "https" + "://"
ALT_SCHEME = "http" + "://"


def normalize_url(raw_url: str) -> str:
    url = raw_url.strip()
    if not url:
        raise ValueError("URL cannot be empty")
    if not (url.startswith(SCHEME_PREFIX) or url.startswith(ALT_SCHEME)):
        url = SCHEME_PREFIX + url
    return url


async def browse_webpage(raw_url: str) -> Dict[str, Any]:
    """Open a webpage in headless Chromium, extract content, detect form fields, and capture a screenshot."""
    url = normalize_url(raw_url)
    os.makedirs(SCREENSHOTS_DIR, exist_ok=True)
    now = utc_now()
    ts = now.replace(":", "-").replace(".", "-")
    screenshot_name = f"visit_{ts}.png"
    screenshot_path = os.path.join(SCREENSHOTS_DIR, screenshot_name)

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 1280, "height": 800})
        page = await context.new_page()
        try:
            await page.goto(url, wait_until="domcontentloaded", timeout=25000)
            await page.wait_for_timeout(1200)

            page_title = await page.title()
            final_url = page.url

            extracted = await page.evaluate(
                """() => {
                    const bodyText = (document.body && document.body.innerText) ? document.body.innerText : "";
                    const cleanText = bodyText.replace(/\\s+/g, " ").trim().slice(0, 3000);

                    const inputs = Array.from(document.querySelectorAll("input, textarea, select"));
                    const fields = [];
                    let hasPassword = false;

                    for (const el of inputs) {
                        const type = (el.getAttribute("type") || el.tagName.toLowerCase()).toLowerCase();
                        if (type === "hidden") continue;
                        if (type === "password") {
                            hasPassword = true;
                            continue;
                        }
                        const name = el.getAttribute("name") || "";
                        const id = el.getAttribute("id") || "";
                        const placeholder = el.getAttribute("placeholder") || "";
                        let labelText = "";
                        if (id) {
                            const lbl = document.querySelector(`label[for="${CSS.escape(id)}"]`);
                            if (lbl) labelText = lbl.innerText.trim();
                        }
                        if (!labelText && el.closest("label")) {
                            labelText = el.closest("label").innerText.trim();
                        }
                        const selector = id
                            ? `#${id}`
                            : (name ? `${el.tagName.toLowerCase()}[name="${name}"]` : "");
                        if (!selector) continue;

                        fields.push({
                            selector,
                            tag: el.tagName.toLowerCase(),
                            type,
                            name,
                            id,
                            label: labelText || placeholder || name || id,
                            placeholder,
                            required: !!el.required
                        });
                        if (fields.length >= 25) break;
                    }

                    const hasCaptcha = !!document.querySelector('iframe[src*="captcha"], iframe[src*="recaptcha"], .g-recaptcha, .h-captcha');
                    const links = Array.from(document.querySelectorAll("a[href]"))
                        .map(a => ({ text: (a.innerText || "").trim().slice(0, 60), href: a.href }))
                        .filter(l => l.text && l.href)
                        .slice(0, 12);

                    return { cleanText, fields, hasPassword, hasCaptcha, links };
                }"""
            )

            await page.screenshot(path=screenshot_path, full_page=False)
        finally:
            await browser.close()

    with get_db() as conn:
        cur = conn.execute(
            """
            INSERT INTO browser_sessions
                (url, page_title, extracted_summary, detected_fields_json, screenshot_filename, status, created_at)
            VALUES (?, ?, ?, ?, ?, 'completed', ?)
            """,
            (
                final_url,
                page_title,
                extracted["cleanText"],
                json.dumps(extracted["fields"]),
                screenshot_name,
                now,
            ),
        )
        session_id = cur.lastrowid
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES ('Intelligent Browser Agent', 'Browsed Webpage', 1, 'success', ?, ?)
            """,
            (
                f"Visited {final_url} — Title: '{page_title}' ({len(extracted['fields'])} form fields detected)",
                now,
            ),
        )

    return {
        "session_id": session_id,
        "url": final_url,
        "page_title": page_title,
        "summary": extracted["cleanText"],
        "fields": extracted["fields"],
        "links": extracted["links"],
        "has_password_field": extracted["hasPassword"],
        "has_captcha": extracted["hasCaptcha"],
        "screenshot_url": f"/api/browser/screenshot/{screenshot_name}",
        "created_at": now,
    }


async def fill_form_on_webpage(
    raw_url: str,
    field_values: Dict[str, str],
    submit: bool = False,
    confirm_level3: bool = False,
) -> Dict[str, Any]:
    """Fill detected form fields on a webpage (Level 2) and optionally submit only with Level 3 approval."""
    if submit and not confirm_level3:
        raise PermissionError(
            "Level 3 Confirmation Required: Submitting a web form requires explicit user approval."
        )

    url = normalize_url(raw_url)
    os.makedirs(SCREENSHOTS_DIR, exist_ok=True)
    now = utc_now()
    ts = now.replace(":", "-").replace(".", "-")
    screenshot_name = f"filled_{ts}.png"
    screenshot_path = os.path.join(SCREENSHOTS_DIR, screenshot_name)

    filled: List[str] = []
    skipped: List[str] = []
    submitted = False

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 1280, "height": 800})
        page = await context.new_page()
        try:
            await page.goto(url, wait_until="domcontentloaded", timeout=25000)
            await page.wait_for_timeout(1000)

            for selector, val in field_values.items():
                if not str(val).strip():
                    continue
                try:
                    el = page.locator(selector).first
                    input_type = (await el.get_attribute("type") or "").lower()
                    if input_type == "password":
                        skipped.append(f"{selector} (blocked: password field)")
                        continue
                    tag = await el.evaluate("e => e.tagName.toLowerCase()")
                    if tag == "select":
                        await el.select_option(label=str(val))
                    elif input_type in {"checkbox", "radio"}:
                        if str(val).lower() in {"true", "yes", "1", "checked"}:
                            await el.check()
                    else:
                        await el.fill(str(val))
                    filled.append(selector)
                except Exception as exc:
                    skipped.append(f"{selector} ({str(exc)[:60]})")

            if submit and confirm_level3:
                submit_btn = page.locator(
                    'button[type="submit"], input[type="submit"], button:has-text("Submit")'
                ).first
                if await submit_btn.count() > 0:
                    await submit_btn.click()
                    await page.wait_for_timeout(1500)
                    submitted = True

            page_title = await page.title()
            final_url = page.url
            await page.screenshot(path=screenshot_path, full_page=False)
        finally:
            await browser.close()

    perm_level = 3 if submitted else 2
    action_name = "Filled & Submitted Form" if submitted else "Filled Form (Preview Only)"

    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO browser_sessions
                (url, page_title, extracted_summary, detected_fields_json, screenshot_filename, status, created_at)
            VALUES (?, ?, ?, '[]', ?, ?, ?)
            """,
            (
                final_url,
                page_title,
                f"{action_name}: filled {len(filled)} field(s), skipped {len(skipped)}.",
                screenshot_name,
                "submitted" if submitted else "filled_preview",
                now,
            ),
        )
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES ('Intelligent Browser Agent', ?, ?, 'success', ?, ?)
            """,
            (
                action_name,
                perm_level,
                f"{final_url} — filled {len(filled)} fields (submitted={submitted})",
                now,
            ),
        )

    return {
        "url": final_url,
        "page_title": page_title,
        "filled_fields": filled,
        "skipped_fields": skipped,
        "submitted": submitted,
        "permission_level": perm_level,
        "screenshot_url": f"/api/browser/screenshot/{screenshot_name}",
        "created_at": now,
    }


def list_browser_sessions() -> List[Dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM browser_sessions ORDER BY id DESC LIMIT 20"
        ).fetchall()
        results = rows_to_dicts(rows)
        for r in results:
            try:
                r["fields"] = json.loads(r.get("detected_fields_json") or "[]")
            except Exception:
                r["fields"] = []
            r["screenshot_url"] = (
                f"/api/browser/screenshot/{r['screenshot_filename']}"
                if r.get("screenshot_filename")
                else ""
            )
        return results
