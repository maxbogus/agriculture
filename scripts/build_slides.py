#!/usr/bin/env python3
"""Сборка деки CP1: reveal.js (офлайн) + экспорт PDF.

Кит вендорен из донора `hackathons/product_factory/slides` (reveal.js 6.0.2,
локальные шрифты, тема), поэтому `node_modules` не нужен: дека открывается
как обычный `slides/index.html` без сети.

PDF собирается системным `python3` (в нём есть Playwright). Playwright задаёт
размер страницы 1280x720 px (16:9) явно и ждёт `.reveal.ready` — иначе
reveal.js печатается пустым.

Запуск:
    python3 scripts/build_slides.py --check   # проверить деку (без PDF)
    python3 scripts/build_slides.py           # собрать docs/checkpoints/cp1/slides.pdf
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HTML_PATH = ROOT / "slides" / "index.html"
PDF_PATH = ROOT / "docs" / "checkpoints" / "cp1" / "slides.pdf"

SLIDE_WIDTH_PX = 1280
SLIDE_HEIGHT_PX = 720
#: 1280x720 px при 96 dpi = 960x540 pt.
EXPECTED_PT = (SLIDE_WIDTH_PX * 72 / 96, SLIDE_HEIGHT_PX * 72 / 96)
PAGE_TOLERANCE_PT = 6.0


def count_sections(html: str) -> int:
    """Число слайдов = число тегов ``<section>``."""
    return len(re.findall(r"<section\b", html))


def check_html() -> bool:
    """Проверить, что дека на месте и содержит слайды."""
    if not HTML_PATH.is_file():
        print(f"[FAIL] нет деки: {HTML_PATH}", file=sys.stderr)
        return False
    sections = count_sections(HTML_PATH.read_text(encoding="utf-8"))
    print(f"[OK] дека {HTML_PATH.relative_to(ROOT)}: слайдов {sections}")
    return sections > 0


def _page_size_pt(pdf_bytes: bytes) -> tuple[float, float] | None:
    """Прочитать размер первой страницы PDF из ``/MediaBox``."""
    match = re.search(
        rb"/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]",
        pdf_bytes,
    )
    if not match:
        return None
    x1, y1, x2, y2 = (float(value) for value in match.groups())
    return abs(x2 - x1), abs(y2 - y1)


def export_pdf() -> bool:
    """Напечатать деку в PDF через Playwright, проверить размер страницы."""
    try:
        from playwright.sync_api import Error as PlaywrightError
        from playwright.sync_api import sync_playwright
    except ImportError:
        print(
            "[FAIL] нет playwright в этом интерпретаторе. "
            "Запустите `python3 scripts/build_slides.py` (системный Python).",
            file=sys.stderr,
        )
        return False
    if not check_html():
        return False

    PDF_PATH.parent.mkdir(parents=True, exist_ok=True)
    if PDF_PATH.exists():
        PDF_PATH.unlink()
    url = HTML_PATH.as_uri() + "?print-pdf"
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            page = browser.new_page(
                viewport={"width": SLIDE_WIDTH_PX, "height": SLIDE_HEIGHT_PX}
            )
            page.goto(url, wait_until="load")
            page.wait_for_selector(".reveal.ready", timeout=15_000)
            page.wait_for_timeout(800)
            page.emulate_media(media="print")
            page.pdf(
                path=str(PDF_PATH),
                width=f"{SLIDE_WIDTH_PX}px",
                height=f"{SLIDE_HEIGHT_PX}px",
                print_background=True,
                prefer_css_page_size=False,
                margin={"top": "0", "right": "0", "bottom": "0", "left": "0"},
            )
            browser.close()
    except PlaywrightError as error:
        print(f"[FAIL] Playwright: {error}", file=sys.stderr)
        return False

    data = PDF_PATH.read_bytes()
    size = _page_size_pt(data)
    if size is None:
        print("[FAIL] не удалось прочитать размер страницы PDF", file=sys.stderr)
        return False
    width, height = size
    ok = (
        abs(width - EXPECTED_PT[0]) <= PAGE_TOLERANCE_PT
        and abs(height - EXPECTED_PT[1]) <= PAGE_TOLERANCE_PT
    )
    print(
        f"[OK] PDF: {PDF_PATH.relative_to(ROOT)} "
        f"({len(data) // 1024} КБ, страница {width:.0f}x{height:.0f} pt)"
    )
    if not ok:
        print(
            f"[FAIL] страница не {EXPECTED_PT[0]:.0f}x{EXPECTED_PT[1]:.0f} pt",
            file=sys.stderr,
        )
        return False
    return True


def main(argv: list[str] | None = None) -> int:
    """Точка входа CLI."""
    parser = argparse.ArgumentParser(description="Дека CP1: reveal.js + PDF")
    parser.add_argument("--check", action="store_true", help="только проверить деку")
    args = parser.parse_args(argv)
    if args.check:
        return 0 if check_html() else 1
    return 0 if export_pdf() else 1


if __name__ == "__main__":
    sys.exit(main())
