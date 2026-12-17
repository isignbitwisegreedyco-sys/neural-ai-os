"""Agent 2: Intelligent Browser Agent powered by Playwright with automatic HTTP fallback."""

from __future__ import annotations

import ipaddress
import json
import os
import re
import socket
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from typing import Any, Dict, List, Tuple

from database import SCREENSHOTS_DIR, get_db, rows_to_dicts, utc_now

SCHEME_PREFIX = "https" + "://"
ALT_SCHEME = "http" + "://"
_BLOCKED_HOSTNAMES = {
    "localhost",
    "ip6-localhost",
    "ip6-loopback",
    "metadata.google.internal",
    "metadata",
}
_BLOCKED_SUFFIXES = (".localhost", ".local", ".internal", ".home", ".arpa")


def _assert_public_ip(ip_str: str) -> None:
    ip = ipaddress.ip_address(ip_str.split("%", 1)[0])
    if (
        not ip.is_global
        or ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
    ):
        raise ValueError(f"Blocked non-public IP address: {ip}")


def normalize_url(raw_url: str) -> str:
    url = raw_url.strip()
    if not url:
        raise ValueError("URL cannot be empty")
    if re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*:", url):
        if not (url.lower().startswith(SCHEME_PREFIX) or url.lower().startswith(ALT_SCHEME)):
            raise ValueError("Only http and https URLs are allowed")
        return url
    return SCHEME_PREFIX + url


def validate_public_http_url(raw_url: str) -> str:
    """Validate that a target URL is public HTTP(S) and does not point to internal/loopback networks."""
    url = normalize_url(raw_url)
    parsed = urllib.parse.urlsplit(url)
    if parsed.scheme.lower() not in {"http", "https"}:
        raise ValueError("Only http and https URLs are allowed")
    hostname = (parsed.hostname or "").strip().lower().rstrip(".")
    if not hostname:
        raise ValueError("URL must include a valid public hostname")
    if hostname in _BLOCKED_HOSTNAMES or hostname.endswith(_BLOCKED_SUFFIXES):
        raise ValueError(f"Blocked internal hostname: {hostname}")

    try:
        _assert_public_ip(hostname)
    except ValueError as exc:
        if "Blocked non-public IP" in str(exc):
            raise
        try:
            packed = socket.inet_aton(hostname)
            _assert_public_ip(str(ipaddress.IPv4Address(packed)))
        except OSError:
            pass

    port = parsed.port or (443 if parsed.scheme.lower() == "https" else 80)
    try:
        addrinfos = socket.getaddrinfo(hostname, port, proto=socket.IPPROTO_TCP)
    except socket.gaierror:
        addrinfos = []
    for info in addrinfos:
        sockaddr = info[4]
        if sockaddr:
            _assert_public_ip(str(sockaddr[0]))

    return url


class _SafeRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        next_req = super().redirect_request(req, fp, code, msg, headers, newurl)
        if next_req is not None:
            validate_public_http_url(next_req.full_url)
        return next_req


_SAFE_OPENER = urllib.request.build_opener(_SafeRedirectHandler())


class _SimpleHTMLInspector(HTMLParser):
    """Lightweight fallback parser when headless Chromium cannot spawn in a restricted sandbox."""

    def __init__(self) -> None:
        super().__init__()
        self.in_title = False
        self.in_script_or_style = False
        self.title_parts: List[str] = []
        self.text_parts: List[str] = []
        self.fields: List[Dict[str, Any]] = []
        self.links: List[Dict[str, str]] = []
        self.has_password = False
        self.has_captcha = False
        self.form_action = ""
        self.form_method = "POST"
        self._current_link_href = ""
        self._current_link_text: List[str] = []

    def handle_starttag(self, tag: str, attrs: List[Tuple[str, str]]) -> None:
        attr_map = {k.lower(): (v or "") for k, v in attrs}
        t = tag.lower()
        if t == "title":
            self.in_title = True
        elif t in {"script", "style", "noscript"}:
            self.in_script_or_style = True
        elif t == "form" and not self.form_action:
            self.form_action = attr_map.get("action", "")
            self.form_method = (attr_map.get("method", "POST") or "POST").upper()
        elif t == "a" and attr_map.get("href"):
            self._current_link_href = attr_map["href"]
            self._current_link_text = []
        elif t == "iframe":
            src = attr_map.get("src", "").lower()
            if "captcha" in src or "recaptcha" in src:
                self.has_captcha = True
        elif t in {"input", "textarea", "select"}:
            ftype = (attr_map.get("type") or t).lower()
            if ftype == "hidden":
                return
            if ftype == "password":
                self.has_password = True
                return
            name = attr_map.get("name", "")
            fid = attr_map.get("id", "")
            placeholder = attr_map.get("placeholder", "")
            selector = f"#{fid}" if fid else (f'{t}[name="{name}"]' if name else "")
            if not selector or len(self.fields) >= 25:
                return
            if any(f["selector"] == selector for f in self.fields):
                return
            self.fields.append(
                {
                    "selector": selector,
                    "tag": t,
                    "type": ftype,
                    "name": name,
                    "id": fid,
                    "label": placeholder or name or fid,
                    "placeholder": placeholder,
                    "required": "required" in attr_map,
                }
            )

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t == "title":
            self.in_title = False
        elif t in {"script", "style", "noscript"}:
            self.in_script_or_style = False
        elif t == "a" and self._current_link_href:
            txt = " ".join(self._current_link_text).strip()[:60]
            if txt and len(self.links) < 12:
                self.links.append({"text": txt, "href": self._current_link_href})
            self._current_link_href = ""
            self._current_link_text = []

    def handle_data(self, data: str) -> None:
        clean = data.strip()
        if not clean:
            return
        if self.in_title:
            self.title_parts.append(clean)
        elif not self.in_script_or_style:
            self.text_parts.append(clean)
        if self._current_link_href:
            self._current_link_text.append(clean)


def _fallback_http_browse(url: str) -> Dict[str, Any]:
    safe_url = validate_public_http_url(url)
    req = urllib.request.Request(safe_url, headers={"User-Agent": "PersonalAIAgent/0.2"})
    with _SAFE_OPENER.open(req, timeout=15) as resp:
        final_url = validate_public_http_url(resp.geturl())
        html = resp.read().decode("utf-8", errors="replace")

    parser = _SimpleHTMLInspector()
    parser.feed(html)
    title = " ".join(parser.title_parts).strip() or final_url
    summary = re.sub(r"\s+", " ", " ".join(parser.text_parts)).strip()[:10000]
    return {
        "final_url": final_url,
        "page_title": title,
        "cleanText": summary,
        "fields": parser.fields,
        "links": parser.links,
        "hasPassword": parser.has_password,
        "hasCaptcha": parser.has_captcha,
        "form_action": parser.form_action,
        "form_method": parser.form_method,
    }


async def browse_webpage(raw_url: str) -> Dict[str, Any]:
    """Open a webpage with Playwright Chromium (with lightweight HTTP fallback if unavailable/sandboxed)."""
    url = validate_public_http_url(raw_url)
    os.makedirs(SCREENSHOTS_DIR, exist_ok=True)
    now = utc_now()
    ts = now.replace(":", "-").replace(".", "-")
    screenshot_name = f"visit_{ts}.png"
    screenshot_path = os.path.join(SCREENSHOTS_DIR, screenshot_name)
    engine_used = "Playwright Chromium"

    try:
        from playwright.async_api import async_playwright

        async with async_playwright() as p:
            browser = await p.chromium.launch(
                headless=True,
                args=["--no-sandbox", "--disable-gpu"],
            )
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
    except Exception:
        # Fallback to direct HTTP + HTML form inspector (works even inside restricted sandboxes)
        engine_used = "HTTP Form Inspector (Fallback)"
        screenshot_name = ""
        fb = _fallback_http_browse(url)
        final_url = fb["final_url"]
        page_title = fb["page_title"]
        extracted = fb

    session_id = None
    if not os.getenv("SUPABASE_URL", "").strip():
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
                    f"[{engine_used}] Visited {final_url} — Title: '{page_title}' ({len(extracted['fields'])} form fields detected)",
                    now,
                ),
            )

    return {
        "session_id": session_id,
        "engine": engine_used,
        "url": final_url,
        "page_title": page_title,
        "summary": extracted["cleanText"],
        "fields": extracted["fields"],
        "links": extracted["links"],
        "has_password_field": extracted["hasPassword"],
        "has_captcha": extracted["hasCaptcha"],
        "screenshot_url": f"/api/browser/screenshot/{screenshot_name}" if screenshot_name else "",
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

    url = validate_public_http_url(raw_url)
    os.makedirs(SCREENSHOTS_DIR, exist_ok=True)
    now = utc_now()
    ts = now.replace(":", "-").replace(".", "-")
    screenshot_name = f"filled_{ts}.png"
    screenshot_path = os.path.join(SCREENSHOTS_DIR, screenshot_name)

    filled: List[str] = []
    skipped: List[str] = []
    submitted = False
    engine_used = "Playwright Chromium"
    page_title = url
    final_url = url

    try:
        from playwright.async_api import async_playwright

        async with async_playwright() as p:
            browser = await p.chromium.launch(
                headless=True,
                args=["--no-sandbox", "--disable-gpu"],
            )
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
    except Exception:
        # Lightweight HTTP fallback for form preview & optional Level 3 POST submission
        engine_used = "HTTP Form Engine (Fallback)"
        screenshot_name = ""
        fb = _fallback_http_browse(url)
        page_title = fb["page_title"]
        final_url = fb["final_url"]
        post_data: Dict[str, str] = {}
        for selector, val in field_values.items():
            if not str(val).strip():
                continue
            m = re.search(r'name="([^"]+)"', selector)
            field_key = m.group(1) if m else selector.lstrip("#")
            post_data[field_key] = str(val)
            filled.append(selector)

        if submit and confirm_level3 and post_data:
            target = validate_public_http_url(
                urllib.parse.urljoin(final_url, fb.get("form_action") or "")
            )
            encoded = urllib.parse.urlencode(post_data).encode("utf-8")
            req = urllib.request.Request(
                target,
                data=encoded,
                headers={"User-Agent": "PersonalAIAgent/0.2"},
                method="POST",
            )
            with _SAFE_OPENER.open(req, timeout=15) as resp:
                final_url = validate_public_http_url(resp.geturl())
                submitted = resp.status < 400

    perm_level = 3 if submitted else 2
    action_name = "Filled & Submitted Form" if submitted else "Filled Form (Preview Only)"

    if not os.getenv("SUPABASE_URL", "").strip():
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
                    f"[{engine_used}] {action_name}: filled {len(filled)} field(s), skipped {len(skipped)}.",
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
                    f"[{engine_used}] {final_url} — filled {len(filled)} fields (submitted={submitted})",
                    now,
                ),
            )

    return {
        "engine": engine_used,
        "url": final_url,
        "page_title": page_title,
        "filled_fields": filled,
        "skipped_fields": skipped,
        "submitted": submitted,
        "permission_level": perm_level,
        "screenshot_url": f"/api/browser/screenshot/{screenshot_name}" if screenshot_name else "",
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


class _DDGParser(HTMLParser):
    """Parse DuckDuckGo HTML search results without external dependencies."""

    def __init__(self) -> None:
        super().__init__()
        self.results: List[Dict[str, str]] = []
        self._in_title_link = False
        self._in_snippet = False
        self._cur_title: List[str] = []
        self._cur_url = ""
        self._cur_snippet: List[str] = []

    def handle_starttag(self, tag: str, attrs: List[Tuple[str, str]]) -> None:
        attr_map = {k.lower(): (v or "") for k, v in attrs}
        cls = attr_map.get("class", "")
        if tag == "a" and "result__a" in cls:
            self._in_title_link = True
            self._cur_title = []
            href = attr_map.get("href", "")
            if "uddg=" in href:
                parsed = urllib.parse.parse_qs(urllib.parse.urlparse(href).query)
                href = parsed.get("uddg", [href])[0]
            self._cur_url = href
        elif tag in {"a", "div", "span"} and "result__snippet" in cls:
            self._in_snippet = True
            self._cur_snippet = []

    def handle_endtag(self, tag: str) -> None:
        if tag == "a" and self._in_title_link:
            self._in_title_link = False
        elif self._in_snippet and tag in {"a", "div", "span"}:
            self._in_snippet = False
            title = " ".join(self._cur_title).strip()
            snippet = " ".join(self._cur_snippet).strip()
            if title and self._cur_url:
                self.results.append(
                    {
                        "title": title,
                        "url": self._cur_url,
                        "snippet": snippet,
                    }
                )
            self._cur_title = []
            self._cur_url = ""
            self._cur_snippet = []

    def handle_data(self, data: str) -> None:
        clean = re.sub(r"\s+", " ", data).strip()
        if not clean:
            return
        if self._in_title_link:
            self._cur_title.append(clean)
        elif self._in_snippet:
            self._cur_snippet.append(clean)


def web_search(query: str, max_results: int = 6) -> Dict[str, Any]:
    """Perform a live web search (Edge/Chrome/Comet style) via DuckDuckGo HTML."""
    q = query.strip()
    if not q:
        raise ValueError("Search query cannot be empty")
    now = utc_now()
    search_url = f"https://html.duckduckgo.com/html/?q={urllib.parse.quote_plus(q)}"
    results: List[Dict[str, str]] = []
    engine = "DuckDuckGo Live Search"

    try:
        req = urllib.request.Request(
            search_url,
            headers={
                "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
                "Accept-Language": "en-US,en;q=0.9",
            },
        )
        with urllib.request.urlopen(req, timeout=12) as resp:
            html = resp.read().decode("utf-8", errors="replace")
        parser = _DDGParser()
        parser.feed(html)
        results = parser.results[:max_results]
    except Exception as exc:
        engine = f"Search Fallback ({str(exc)[:60]})"

    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES ('Intelligent Browser Agent', 'Web Search', 1, 'success', ?, ?)
            """,
            (f"[{engine}] Query: '{q}' ({len(results)} results)", now),
        )

    return {
        "query": q,
        "engine": engine,
        "results": results,
        "created_at": now,
    }
