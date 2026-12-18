#!/usr/bin/env python3
"""ux-snapshot.py — текстовые UX-слепки всех экранов → MERGED.md.

Драйвер Playwright для SPA без роутов: поднимает статику из dist/, входит за
каждый демо-аккаунт, кликает шаги CJM и снимает текстовый слепок (skeletal DOM +
content map) функциями очистки из mcp-servers/ux-snapshot-mcp/snapshotter.py.

Результат: docs/ux/<дата>/MERGED.md — первоначальная задача + Customer Journey +
экраны (user story + CJM + слепок) и симлинк docs/ux/latest.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import os
import socket
import subprocess
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).parent.parent.resolve()
SNAPSHOTTER_DIR = Path(
    os.environ.get(
        "UX_SNAPSHOTTER_DIR",
        str(Path.home() / "Repositories" / "mcp-servers" / "ux-snapshot-mcp"),
    )
)
if not (SNAPSHOTTER_DIR / "snapshotter.py").exists():
    raise SystemExit(f"snapshotter.py не найден в {SNAPSHOTTER_DIR} (задайте UX_SNAPSHOTTER_DIR)")
sys.path.insert(0, str(SNAPSHOTTER_DIR))

from snapshotter import build_content_map, clean_html  # type: ignore[import-not-found]

ORIGINAL_TASK_MD = """Модуль приоритизации направлений «культура × признак × регион» для геномной селекции
(кейс компании «Пластилин», селекционные центры).

**Проблема.** При планировании нового цикла руководитель выбирает, какие направления
запустить вместе, опираясь на опыт; оценки достижимости подключаются после выбора.
В план попадают направления с сомнительной пользой для региона и работы, на которые
вместе не хватит мощностей; основания выбора не восстанавливаются.

**Данные кейса.**
- АгроГен-Поволжье (крупный центр): 380 свободных делянок из 1400, бюджет 12 млн ₽,
  3 региона (ПВЛ, ЦЧР, ЮГ). Заявлены P03 (T006×ЮГ, −0.89 «потеря потенциала»,
  360 делянок) и P04 (T023×ПВЛ, −0.11 «нейтрально», 150) → 510 > 380, дефицит 130.
- Сибирь-Агро (малый центр): 120 из 260 делянок, бюджет 4 млн ₽, горизонт 6 лет;
  ни одна пара с положительным эффектом не влезает — нужен непустой ответ с
  дефицитом и условием возврата.

**Границы ИИ (reqs.md §4).** ИИ не производит чисел; T0-правила — основной предикат
(намерение → пара каталога; возражение → переопределение), модель — эскалация по
согласию. Расчёт полностью в браузере (local-first, IndexedDB).

**Источники.** `Кейс_Агро.txt` (Блок 1–5), `reqs.md` (дизайн решения, 19 разделов),
`data.xlsx` (12 листов), `src/data/*.json`."""


# --------------------------------------------------------------------------- #
# Static server
# --------------------------------------------------------------------------- #


def find_free_port() -> int:
    sock = socket.socket()
    sock.bind(("127.0.0.1", 0))
    port = int(sock.getsockname()[1])
    sock.close()
    return port


def start_static_server(dist_dir: Path, port: int) -> subprocess.Popen:
    proc = subprocess.Popen(
        [sys.executable, "-m", "http.server", str(port), "--directory", str(dist_dir)],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    url = f"http://localhost:{port}/"
    for _ in range(100):
        try:
            with urllib.request.urlopen(url, timeout=1) as resp:
                if resp.status == 200:
                    return proc
        except Exception:
            time.sleep(0.15)
    proc.terminate()
    raise RuntimeError("static server did not start")


# --------------------------------------------------------------------------- #
# Playwright capture
# --------------------------------------------------------------------------- #


async def login_as(page: Any, login: str) -> None:
    code = page.get_by_text(login, exact=True)
    row = code.locator("xpath=ancestor::tr")
    await row.get_by_role("button").click()
    await page.get_by_role("button", name="Войти").click()


async def click_step(page: Any, label: str) -> None:
    await page.locator(".stepper__step", has_text=label).first.click()
    await page.wait_for_timeout(250)


async def set_view(page: Any, view_label: str) -> None:
    await page.locator(".scenario-tabs").get_by_role("button", name=view_label).click()
    await page.wait_for_timeout(150)


async def click_tab(page: Any, label: str) -> None:
    await page.locator("nav.tabs").get_by_role("button", name=label).first.click()
    await page.wait_for_timeout(250)


async def capture_screen(page: Any, meta: dict[str, Any]) -> dict[str, Any]:
    raw_html = await page.content()
    skeletal_dom = clean_html(raw_html)
    content_map = build_content_map(raw_html)
    line = f"  • {meta.get('step_label')}"
    if meta.get("view"):
        line += f" · {meta['view']}"
    print(line + f" ({len(skeletal_dom)} байт)", flush=True)
    return {
        **meta,
        "skeletal_dom": skeletal_dom,
        "content_map": content_map,
    }


async def capture_account(page: Any, account: dict[str, Any], cfg: dict[str, Any]) -> list[dict[str, Any]]:
    steps_by_id = {s["id"]: s for s in cfg["steps"]}
    role_steps = cfg["role_steps"][account["role"]]
    results: list[dict[str, Any]] = []
    for step_id in role_steps:
        step = steps_by_id[step_id]
        views = step.get("views") or [None]
        for view in views:
            if view is not None:
                await set_view(page, view)
            await click_step(page, step["label"])
            meta = {
                "account": account,
                "step": step["id"],
                "step_label": step["label"],
                "view": view,
                "cjm": step["cjm"],
                "user_story": step["user_story"],
            }
            results.append(await capture_screen(page, meta))

    tabs_by_id = {t["id"]: t for t in cfg.get("tabs", [])}
    for tab_id in cfg.get("role_tabs", {}).get(account["role"], []):
        tab = tabs_by_id[tab_id]
        await click_tab(page, tab["label"])
        meta = {
            "account": account,
            "step": tab_id,
            "step_label": tab["label"],
            "view": None,
            "cjm": tab["cjm"],
            "user_story": tab["user_story"],
        }
        results.append(await capture_screen(page, meta))
    return results


async def run_capture(cfg: dict[str, Any], base_url: str) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    from playwright.async_api import async_playwright

    viewport = cfg["viewports"][0]
    vp = {"width": viewport["width"], "height": viewport["height"]}
    all_results: list[dict[str, Any]] = []
    login_screen: dict[str, Any] = {}

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(
            headless=True,
            args=["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
        )
        try:
            # 1) экран входа (отдельный контекст до авторизации)
            ctx = await browser.new_context(viewport=vp, locale="ru-RU")
            page = await ctx.new_page()
            await page.goto(base_url, wait_until="domcontentloaded", timeout=30000)
            await page.wait_for_selector("table", timeout=15000)
            login_meta = {
                "account": None,
                "step": "login",
                "step_label": cfg["login"]["heading"],
                "view": None,
                "cjm": cfg["login"]["cjm"],
                "user_story": cfg["login"]["user_story"],
            }
            print("Экран входа:", flush=True)
            login_screen = await capture_screen(page, login_meta)
            await ctx.close()

            # 2) каждый аккаунт в своём контексте (чистый IndexedDB)
            for account in cfg["accounts"]:
                print(f"\nАккаунт: {account['login']} ({account['company']} · {account['roleLabel']})", flush=True)
                ctx = await browser.new_context(viewport=vp, locale="ru-RU")
                page = await ctx.new_page()
                await page.goto(base_url, wait_until="domcontentloaded", timeout=30000)
                await login_as(page, account["login"])
                await page.wait_for_selector(".stepper", timeout=15000)
                await page.wait_for_timeout(1200)  # авто-версия журнала
                all_results.extend(await capture_account(page, account, cfg))
                await ctx.close()
        finally:
            await browser.close()

    return login_screen, all_results


# --------------------------------------------------------------------------- #
# Markdown merge
# --------------------------------------------------------------------------- #


def screen_section(screen: dict[str, Any], cfg: dict[str, Any]) -> list[str]:
    out: list[str] = []
    account = screen.get("account")
    if account:
        heading = (
            f"### {account['company']} · {account['roleLabel']} "
            f"({account['label']}, {account['persona']}) — {screen['step_label']}"
        )
        if screen.get("view"):
            heading += f" · {screen['view']}"
    else:
        heading = f"### Вход — {cfg['login']['heading']}"
    out.append(heading)
    out.append("")
    out.append(f"**User Story:** {screen['user_story']}")
    out.append("")
    out.append(f"**CJM:** {screen['cjm']}")
    out.append("")
    out.append("#### Skeletal DOM")
    out.append("")
    out.append("```html")
    out.append(screen["skeletal_dom"])
    out.append("```")
    out.append("")
    out.append("#### Content Map")
    out.append("")
    content_map = screen.get("content_map") or []
    if content_map:
        out.append("| Selector | Text |")
        out.append("|---|---|")
        for entry in content_map:
            text = str(entry.get("text", "")).replace("|", "\\|")
            out.append(f"| {entry.get('selector', '')} | {text} |")
    else:
        out.append("*(нет извлекаемого контента)*")
    out.append("")
    out.append("---")
    out.append("")
    return out


def build_merged_md(
    cfg: dict[str, Any],
    login_screen: dict[str, Any],
    results: list[dict[str, Any]],
    date_str: str,
    git_sha: str,
    base_url: str,
) -> str:
    lines: list[str] = []
    lines.append(f"# UX Snapshot — agriculture · {date_str}")
    lines.append("")
    lines.append(
        f"> git: `{git_sha}` · base_url: `{base_url}` · экранов: {1 + len(results)} (текстовые слепки)"
    )
    lines.append("")

    lines.append("## 1. Первоначальная задача")
    lines.append("")
    lines.append(ORIGINAL_TASK_MD)
    lines.append("")

    lines.append("## 2. Customer Journey")
    lines.append("")
    lines.append("### Персоны")
    lines.append("")
    for persona in cfg["personas"]:
        lines.append(f"- **{persona['id']}** — {persona['title']}: {persona['role']}")
    lines.append("")
    lines.append("### Шаги CJM")
    lines.append("")
    lines.append("| Шаг | CJM | User Story |")
    lines.append("|---|---|---|")
    for step in cfg["steps"]:
        story = step["user_story"].replace("|", "\\|")
        lines.append(f"| {step['label']} | {step['cjm']} | {story} |")
    lines.append("")

    lines.append("## 3. Экраны (текстовые слепки)")
    lines.append("")
    lines.extend(screen_section(login_screen, cfg))
    for screen in results:
        lines.extend(screen_section(screen, cfg))
    return "\n".join(lines)


# --------------------------------------------------------------------------- #
# Entry point
# --------------------------------------------------------------------------- #


def git_sha() -> str:
    try:
        return subprocess.check_output(
            ["git", "rev-parse", "--short", "HEAD"], cwd=PROJECT_ROOT, stderr=subprocess.DEVNULL
        ).decode().strip()
    except Exception:
        return "unknown"


def main() -> None:
    parser = argparse.ArgumentParser(description="Текстовые UX-слепки всех экранов agriculture → MERGED.md")
    parser.add_argument("--config", default="ux-snapshot.config.json")
    parser.add_argument("--date", default=datetime.now(timezone.utc).strftime("%Y-%m-%d"))
    parser.add_argument("--port", type=int, default=0, help="Порт статики (0 — свободный)")
    args = parser.parse_args()

    date_str = args.date
    dist_dir = PROJECT_ROOT / "dist"
    if not (dist_dir / "index.html").exists():
        raise SystemExit("dist/index.html не найден — сначала выполните `yarn build`")

    cfg_path = PROJECT_ROOT / args.config if not Path(args.config).is_absolute() else Path(args.config)
    cfg = json.loads(cfg_path.read_text(encoding="utf-8"))

    port = args.port or find_free_port()
    server = start_static_server(dist_dir, port)
    base_url = f"http://localhost:{port}"
    print(f"\nСтатика: {base_url} (dist/)", flush=True)
    try:
        login_screen, results = asyncio.run(run_capture(cfg, base_url))
    finally:
        server.terminate()

    content = build_merged_md(cfg, login_screen, results, date_str, git_sha(), base_url)
    out_base = PROJECT_ROOT / cfg.get("output_dir", "docs/ux")
    out_dir = out_base / date_str
    out_dir.mkdir(parents=True, exist_ok=True)
    merged = out_dir / "MERGED.md"
    merged.write_text(content, encoding="utf-8")

    latest = out_base / "latest"
    if latest.is_symlink() or latest.exists():
        latest.unlink()
    latest.symlink_to(date_str, target_is_directory=True)

    print(f"\n✅ Готово: {merged}")
    print(f"   Экранов: {1 + len(results)} · размер: {len(content)} байт")
    print(f"   Симлинк: {out_base / 'latest'} -> {date_str}/")


if __name__ == "__main__":
    main()
