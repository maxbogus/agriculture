#!/usr/bin/env python3
"""ux-screenshots.py — PNG-скриншоты ключевых экранов agriculture → docs/screenshots/."""
from __future__ import annotations

import asyncio
import socket
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

PROJECT_ROOT = Path(__file__).parent.parent.resolve()
DIST = PROJECT_ROOT / "dist"
OUT = PROJECT_ROOT / "docs" / "screenshots"


def find_free_port() -> int:
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = int(s.getsockname()[1])
    s.close()
    return p


def start_static_server(dist_dir: Path, port: int) -> subprocess.Popen:
    proc = subprocess.Popen(
        [sys.executable, "-m", "http.server", str(port), "--directory", str(dist_dir)],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    url = f"http://localhost:{port}/"
    for _ in range(100):
        try:
            with urllib.request.urlopen(url, timeout=1) as r:
                if r.status == 200:
                    return proc
        except Exception:
            time.sleep(0.15)
    proc.terminate()
    raise RuntimeError("static server did not start")


async def login_as(page, login: str) -> None:
    code = page.get_by_text(login, exact=True)
    row = code.locator("xpath=ancestor::tr")
    await row.get_by_role("button").click()
    await page.get_by_role("button", name="Войти").click()


async def main() -> None:
    from playwright.async_api import async_playwright

    OUT.mkdir(parents=True, exist_ok=True)
    port = find_free_port()
    server = start_static_server(DIST, port)
    base_url = f"http://localhost:{port}"
    vp = {"width": 1440, "height": 900}
    try:
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(
                headless=True,
                args=["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
            )
            # 01 — вход (демо-аккаунты по компаниям)
            ctx = await browser.new_context(viewport=vp, locale="ru-RU")
            page = await ctx.new_page()
            await page.goto(base_url, wait_until="domcontentloaded", timeout=30000)
            await page.wait_for_selector("table", timeout=15000)
            await page.screenshot(path=str(OUT / "01-login.png"))
            await ctx.close()

            # Директор АгроГен — экраны кабинета
            ctx = await browser.new_context(viewport=vp, locale="ru-RU")
            page = await ctx.new_page()
            await page.goto(base_url, wait_until="domcontentloaded", timeout=30000)
            await login_as(page, "rukovoditel")
            await page.wait_for_selector(".stepper", timeout=15000)
            await page.wait_for_timeout(1200)

            await page.screenshot(path=str(OUT / "02-portfolio.png"))

            await page.locator(".scenario-tabs").get_by_role("button", name="Подбор").click()
            await page.wait_for_timeout(350)
            await page.screenshot(path=str(OUT / "03-discover.png"))

            await page.locator(".stepper__step", has_text="Намерение агронома").first.click()
            await page.wait_for_timeout(350)
            await page.screenshot(path=str(OUT / "04-intent.png"))

            await page.locator(".stepper__step", has_text="Обоснование").first.click()
            await page.wait_for_timeout(350)
            await page.screenshot(path=str(OUT / "05-justify.png"))

            await page.locator(".stepper__step", has_text="Данные").first.click()
            await page.wait_for_timeout(350)
            await page.screenshot(path=str(OUT / "06-data.png"))

            await page.locator("nav.tabs").get_by_role("button", name="Журнал").first.click()
            await page.wait_for_timeout(350)
            await page.screenshot(path=str(OUT / "07-journal.png"))
            await ctx.close()

            # 08 — Доступы (RBAC-матрица + журнал доступа): только менеджер платформы (UX-32)
            ctx = await browser.new_context(viewport=vp, locale="ru-RU")
            page = await ctx.new_page()
            await page.goto(base_url, wait_until="domcontentloaded", timeout=30000)
            await login_as(page, "manager")
            await page.wait_for_timeout(1200)
            await page.locator("nav.tabs").get_by_role("button", name="Доступы").first.click()
            await page.wait_for_timeout(350)
            await page.screenshot(path=str(OUT / "08-access.png"))

            await ctx.close()
            await browser.close()
    finally:
        server.terminate()
    for f in sorted(OUT.glob("*.png")):
        print(f.name, f.stat().st_size)


if __name__ == "__main__":
    asyncio.run(main())
