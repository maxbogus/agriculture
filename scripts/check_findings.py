#!/usr/bin/env python3
"""Машинная проверка реестра находок «противоречия».

Зачем. Промпт требует дословную цитату с адресом, но текстовая инструкция не
мешает модели сочинить `file:line`. Эта проверка закрывает разрыв: адрес обязан
существовать, цитата — находиться в файле в окрестности указанной строки, а ID
реестра — совпадать по тексту с уже заведённой записью `C-*`. Находка без
подтверждённой цитаты не проходит.

Использование:
    python3 scripts/check_findings.py docs/research/findings/accepted-2026-12-07.json
    python3 scripts/check_findings.py <файл> [<файл> ...] [--repo DIR] [--register FILE]

Коды возврата: 0 — все находки подтверждены, 1 — есть ошибки.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

#: Допустимые оси расхождения.
AXES = {
    "направление",
    "величина",
    "метод/выборка",
    "состав/период",
    "статус/уверенность",
    "время/версия",
}

#: Допустимые уровни критичности.
SEVERITIES = {"blocker", "major", "minor"}

#: Допустимые области находки: обе стороны из новой партии или против артефакта.
SCOPES = {"new-vs-old", "intra-new", "new-vs-artifact"}

#: Обязательные поля находки.
REQUIRED = (
    "id",
    "status",
    "where",
    "axis",
    "quote_new",
    "quote_old",
    "why",
    "fix",
    "severity",
    "owner",
    "register_id",
    "verify",
)

#: Формулировки, которые промпт запрещает (вывод из отсутствия данных).
FORBIDDEN = ("никто не делает", "никто не умеет")

#: Окно поиска цитаты вокруг указанной строки.
WINDOW = 2


def norm(text: str) -> str:
    """Привести текст к сравнимому виду.

    Args:
        text: Исходная строка (цитата, строка файла, якорь).

    Returns:
        Строка без регистра, лишних пробелов, кавычек и различий тире.
    """
    text = text.casefold().replace("ё", "е")
    text = re.sub(r"[«»\"“”'`]", "", text)
    text = re.sub(r"[‐‑‒–—−]", "-", text)
    return re.sub(r"\s+", " ", text).strip()


def file_lines(path: Path) -> list[str]:
    """Прочитать текстовый файл построчно.

    Args:
        path: Путь к файлу.

    Returns:
        Список строк; пустой список, если файл не читается.
    """
    try:
        return path.read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return []


def docx_lines(path: Path) -> list[str]:
    """Извлечь текст `.docx` через pandoc.

    Args:
        path: Путь к документу.

    Returns:
        Список строк; при ошибке pandoc — пустой список.
    """
    try:
        done = subprocess.run(
            ["pandoc", "-t", "plain", "--wrap=none", str(path)],
            capture_output=True,
            text=True,
            check=True,
        )
    except (OSError, subprocess.CalledProcessError):
        return []
    return done.stdout.splitlines()


def build_corpus(repo: Path) -> str:
    """Собрать нормализованный текст репозитория для поиска цитат.

    Args:
        repo: Корень репозитория.

    Returns:
        Одна строка с содержимым всех `.md` и извлечённых `.docx`.
    """
    parts: list[str] = []
    for pattern in ("docs/**/*.md", "specs/**/*.md"):
        for path in sorted(repo.glob(pattern)):
            parts.append("\n".join(file_lines(path)))
    for path in sorted((repo / "docs" / "raw").glob("*.docx")):
        parts.append("\n".join(docx_lines(path)))
    return norm("\n".join(parts))


def check_manifest(finding: dict, repo: Path, corpus: str, errors: list[str]) -> None:
    """Проверить манифест `verify` и наличие цитат в репозитории.

    Args:
        finding: Одна находка из JSON.
        repo: Корень репозитория.
        corpus: Нормализованный текст репозитория.
        errors: Список ошибок (дополняется на месте).
    """
    fid = finding.get("id", "?")
    entries = finding.get("verify")
    if not isinstance(entries, list) or not entries:
        errors.append(f"{fid}: нет манифеста проверки `verify` — цитату нечем подтвердить")
    else:
        for entry in entries:
            rel = entry.get("file", "")
            must = norm(entry.get("must_contain", ""))
            path = repo / rel
            if not rel or not path.exists():
                errors.append(f"{fid}: файл из манифеста не найден — {rel or '<пусто>'}")
                continue
            if not must:
                errors.append(f"{fid}: пустой `must_contain` для {rel}")
                continue
            lines = docx_lines(path) if path.suffix == ".docx" else file_lines(path)
            if not lines:
                errors.append(f"{fid}: не удалось прочитать {rel}")
                continue
            line_no = entry.get("line")
            if isinstance(line_no, int):
                if line_no < 1 or line_no > len(lines):
                    errors.append(
                        f"{fid}: {rel}:{line_no} — строка вне файла (всего {len(lines)})"
                    )
                    continue
                window = "\n".join(
                    lines[max(0, line_no - 1 - WINDOW) : line_no + WINDOW]
                )
                if must not in norm(window):
                    errors.append(
                        f"{fid}: {rel}:{line_no} — цитата "
                        f"«{entry['must_contain'][:60]}» не найдена в окне ±{WINDOW} строк"
                    )
            elif must not in norm("\n".join(lines)):
                errors.append(
                    f"{fid}: {rel} — цитата «{entry['must_contain'][:60]}» не найдена"
                )

    for key in ("quote_new", "quote_old"):
        quote = norm(finding.get(key, ""))
        if quote and quote not in corpus:
            errors.append(
                f"{fid}: {key} дословно не встречается ни в одном файле репозитория"
            )


def find_register_line(register: Path, rid: str) -> str:
    """Найти строку реестра `C-*`.

    Args:
        register: Путь к файлу реестра (`docs/raw/raw.md`).
        rid: Идентификатор вида `C-40`.

    Returns:
        Текст строки реестра или пустая строка.
    """
    pattern = re.compile(rf"^(?:-|\|)\s*{re.escape(rid)}\b")
    for line in file_lines(register):
        if pattern.match(line.strip()):
            return line
    return ""


def check_register(finding: dict, register: Path, errors: list[str]) -> None:
    """Проверить, что `register_id` не переиспользован под другую тему.

    Args:
        finding: Одна находка из JSON.
        register: Путь к файлу реестра.
        errors: Список ошибок (дополняется на месте).
    """
    fid = finding.get("id", "?")
    rid = str(finding.get("register_id", "")).strip()
    if not rid or rid == "new":
        return
    line = find_register_line(register, rid)
    if not line:
        errors.append(f"{fid}: register_id {rid} отсутствует в реестре")
        return
    anchor = norm(finding.get("register_anchor", ""))
    if not anchor:
        errors.append(
            f"{fid}: нет `register_anchor` — нечем подтвердить, что {rid} про это же"
        )
    elif anchor not in norm(line):
        errors.append(
            f"{fid}: {rid} занят другой темой — якорь "
            f"«{finding.get('register_anchor')}» не найден в строке реестра"
        )


def check_payload(payload: dict, repo: Path, register: Path) -> list[str]:
    """Проверить весь JSON-ответ промпта.

    Args:
        payload: Разобранный JSON с полями `findings` и `verdict`.
        repo: Корень репозитория.
        register: Путь к файлу реестра `C-*`.

    Returns:
        Список ошибок.
    """
    errors: list[str] = []
    findings = payload.get("findings")
    if not isinstance(findings, list) or not findings:
        return ["в JSON нет непустого списка `findings`"]
    if not isinstance(payload.get("verdict"), dict):
        errors.append("в JSON нет объекта `verdict`")

    corpus = build_corpus(repo)
    for finding in findings:
        if not isinstance(finding, dict):
            errors.append("находка не является объектом")
            continue
        fid = finding.get("id", "?")
        missing = [key for key in REQUIRED if key not in finding]
        if missing:
            errors.append(f"{fid}: нет обязательных полей {missing}")
        axis = norm(str(finding.get("axis", ""))).replace(" ", "")
        if axis not in AXES:
            errors.append(f"{fid}: ось «{finding.get('axis')}» не из списка")
        if finding.get("severity") not in SEVERITIES:
            errors.append(f"{fid}: severity «{finding.get('severity')}» не из списка")
        if not str(finding.get("owner", "")).strip():
            errors.append(f"{fid}: не указан владелец")
        scope = finding.get("scope")
        if scope is not None and scope not in SCOPES:
            errors.append(f"{fid}: scope «{scope}» не из списка")
        text = norm(
            " ".join(str(finding.get(key, "")) for key in ("quote_new", "quote_old", "why"))
        )
        for phrase in FORBIDDEN:
            if phrase in text:
                errors.append(f"{fid}: запрещённая формулировка «{phrase}»")
        check_manifest(finding, repo, corpus, errors)
        check_register(finding, register, errors)
    return errors


def main(argv: list[str]) -> int:
    """Точка входа.

    Args:
        argv: Аргументы командной строки без имени программы.

    Returns:
        Код возврата: 0 — успех, 1 — есть ошибки.
    """
    repo_default = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(description="Проверка находок «противоречия»")
    parser.add_argument("files", nargs="+", type=Path)
    parser.add_argument("--repo", type=Path, default=repo_default)
    parser.add_argument("--register", type=Path, default=None)
    args = parser.parse_args(argv)
    repo: Path = args.repo.resolve()
    register = args.register or repo / "docs" / "raw" / "raw.md"

    failed = False
    for path in args.files:
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as error:
            print(f"{path}: не читается как JSON ({error})")
            failed = True
            continue
        errors = check_payload(payload, repo, register)
        count = len(payload.get("findings") or [])
        if errors:
            failed = True
            print(f"{path}: находок {count}, ошибок {len(errors)}")
            for item in errors:
                print(f"  - {item}")
        else:
            print(f"{path}: находок {count}, ошибок 0 — OK")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))


