#!/usr/bin/env python3
"""Извлечь детерминированные данные кейса из ``data.xlsx`` в ``src/data/*.json``.

``data.xlsx`` и ``Кейс_Агро.txt`` — источники правды. JSON — производный артефакт,
который читает прототип. Скрипт идемпотентен: один и тот же xlsx даёт один и тот
же результат (порядок строк сохраняется, пустые строки отброшены).

Запуск:
    python3 scripts/extract_case_data.py
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
XLSX = ROOT / "data.xlsx"
OUT_DIR = ROOT / "src" / "data"

#: Пустая интерпретация эффекта = культура в регионе не возделывается.
NOT_CULTIVATED = "культура не возделывается"

#: Компания-владелец профиля (лист 03 не содержит колонки компании — по названию).
_COMPANY_BY_NAME = {
    "Селекционный центр «АгроГен-Поволжье»": "agrogen",
    "Селекционный центр «Сибирь-Агро»": "sibir",
}

#: Портфель кейса (лист 04) принадлежит АгроГен-Поволжью.
_PORTFOLIO_COMPANY = "agrogen"


def _is_empty(value: Any) -> bool:
    return value is None or (isinstance(value, str) and value.strip() == "")


def _s(value: Any) -> str:
    return "" if value is None else str(value).strip()


def _num(value: Any) -> int | float | None:
    """Привести ячейку к числу; целые float -> int. Пусто/нечисло -> None."""
    if _is_empty(value) or isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return int(value) if float(value).is_integer() else float(value)
    text = str(value).strip().replace(",", ".")
    try:
        number = float(text)
    except ValueError:
        return None
    return int(number) if number.is_integer() else number


def _rows(ws) -> list[list[Any]]:
    """Все непустые строки листа (хвостовые пустые отбрасываются)."""
    rows: list[list[Any]] = []
    for row in ws.iter_rows(values_only=True):
        cells = list(row)
        if all(_is_empty(c) for c in cells):
            continue
        rows.append(cells)
    return rows


def _table(ws) -> list[dict[str, Any]]:
    """Разобрать лист с шапкой в первой строке в список dict-строк."""
    rows = _rows(ws)
    if not rows:
        return []
    header = rows[0]
    shift = 0
    while shift < len(header) and _is_empty(header[shift]):
        shift += 1
    headers = [_s(h) for h in header[shift:]]
    out: list[dict[str, Any]] = []
    for row in rows[1:]:
        cells = row[shift:]
        if all(_is_empty(c) for c in cells):
            continue
        width = max(len(headers), len(cells))
        out.append(
            {
                (headers[i] if i < len(headers) else f"col{i}"): (
                    cells[i] if i < len(cells) else None
                )
                for i in range(width)
            }
        )
    return out


def _dump(name: str, payload: Any) -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    path = OUT_DIR / name
    path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    count = len(payload) if isinstance(payload, list) else "obj"
    print(f"  {name}: {count}")


def extract_catalog(ws) -> list[dict[str, Any]]:
    out = []
    for row in _rows(ws)[1:]:
        trait_id = _s(row[0])
        if not trait_id:
            continue
        marker_count = _num(row[4])
        out.append(
            {
                "traitId": trait_id,
                "culture": _s(row[1]),
                "trait": _s(row[2]),
                "architecture": _s(row[3]),
                "markerCount": marker_count,
                "markersKnown": marker_count is not None,
                "heritability": _num(row[5]),
                "cycleYears": _num(row[6]),
                "termMin": _num(row[7]),
                "termMax": _num(row[8]),
                "analysisCostUnits": _num(row[9]),
                "genomicCostMln": _num(row[10]),
                "fieldCostMlnPerYear": _num(row[11]),
                "plotsPerCycle": _num(row[12]),
            }
        )
    return out


def extract_effects(ws) -> list[dict[str, Any]]:
    out = []
    for row in _rows(ws)[1:]:
        trait_id = _s(row[0])
        if not trait_id:
            continue
        effect = _num(row[5])
        interpretation = _s(row[6])
        if not interpretation:
            interpretation = NOT_CULTIVATED if effect is None else ""
        out.append(
            {
                "traitId": trait_id,
                "culture": _s(row[1]),
                "trait": _s(row[2]),
                "regionName": _s(row[3]),
                "regionCode": _s(row[4]),
                "effect": effect,
                "interpretation": interpretation,
                "cultivated": interpretation != NOT_CULTIVATED,
            }
        )
    return out


#: «Человеческое» название параметра профиля -> ключ в JSON.
_PROFILE_KEYS = {
    "Название": "name",
    "Тип организации": "orgType",
    "Масштаб": "scale",
    "Годовой бюджет на геномный анализ, млн ₽": "annualGenomicBudgetMln",
    "Свободный бюджет на новый цикл, млн ₽": "freeCycleBudgetMln",
    "Ключевые регионы сбыта": "keyRegionsRaw",
    "Горизонт планирования, лет": "planningHorizonYears",
    "Приоритет стратегии": "strategyPriority",
    "Толерантность к длинным циклам": "longCycleTolerance",
    "Опыт работы с платформой": "platformExperience",
    "Делянок доступно на цикл": "plotsTotal",
    "Камеро-мест ускоренной селекции": "growthChambers",
    "Селекционеров в штате": "breeders",
    "Свободных делянок под новые заказы": "freePlots",
    "Свободных камеро-мест": "freeGrowthChambers",
}

_PROFILE_NUMERIC = {
    "annualGenomicBudgetMln",
    "freeCycleBudgetMln",
    "planningHorizonYears",
    "plotsTotal",
    "growthChambers",
    "breeders",
    "freePlots",
    "freeGrowthChambers",
}


def extract_profiles(ws) -> list[dict[str, Any]]:
    """Лист 03 — вертикальная таблица «Параметр|Значение» с двумя блоками."""
    profiles: list[dict[str, Any]] = []
    current: dict[str, Any] = {}
    for row in _rows(ws):
        key = _s(row[0])
        value = row[1] if len(row) > 1 else None
        if key == "Параметр":
            continue
        if key == "Название" and current:
            profiles.append(current)
            current = {}
        mapped = _PROFILE_KEYS.get(key)
        if mapped is None:
            continue
        current[mapped] = _num(value) if mapped in _PROFILE_NUMERIC else _s(value)
    if current:
        profiles.append(current)
    for profile in profiles:
        profile["company"] = _COMPANY_BY_NAME.get(profile.get("name", ""), "")
    return profiles


def extract_portfolio(ws) -> list[dict[str, Any]]:
    out = []
    for row in _rows(ws)[1:]:
        order_id = _s(row[0])
        if not order_id:
            continue
        out.append(
            {
                "orderId": order_id,
                "culture": _s(row[1]),
                "traitName": _s(row[2]),
                "status": _s(row[3]),
                "targetRegionCode": _s(row[4]),
                "cycleYears": _num(row[5]),
                "costRelative": _s(row[6]),
                "comment": _s(row[7]),
                "company": _PORTFOLIO_COMPANY,
            }
        )
    return out


def extract_regions(ws) -> list[dict[str, Any]]:
    out = []
    for row in _rows(ws)[1:]:
        code = _s(row[1])
        if not code:
            continue
        out.append(
            {
                "regionName": _s(row[0]),
                "regionCode": code,
                "droughtIndex": _num(row[2]),
                "heatStress": _num(row[3]),
                "waterlogging": _num(row[4]),
                "deltaGtk": _num(row[5]),
                "deltaHotDays": _num(row[6]),
                "gtkVolatility": _num(row[7]),
                "seasonLengthDays": _num(row[8]),
            }
        )
    return out


def _generic(ws, mapping: dict[str, str]) -> list[dict[str, Any]]:
    """Разобрать лист по соответствию «исходный заголовок -> ключ JSON»."""
    out = []
    for row in _table(ws):
        item = {}
        for src, dst in mapping.items():
            raw = row.get(src)
            number = _num(raw)
            item[dst] = number if number is not None else _s(raw)
        if any(v not in ("", None) for v in item.values()):
            out.append(item)
    return out


def main() -> None:
    wb = openpyxl.load_workbook(XLSX, read_only=True, data_only=True)
    print(f"Извлечение из {XLSX.name}:")
    _dump("catalog.json", extract_catalog(wb["01_Каталог достижимости"]))
    _dump("effects.json", extract_effects(wb["02_Эффект признак×регион"]))
    _dump("profiles.json", extract_profiles(wb["03_Профиль клиента"]))
    _dump("portfolio.json", extract_portfolio(wb["04_Портфель заказов"]))
    _dump("regions.json", extract_regions(wb["05_Климат риск-индекс"]))
    _dump(
        "market.json",
        _generic(
            wb["06_Рынок и спрос"],
            {
                "Культура": "culture",
                "Регион": "regionName",
                "Код": "regionCode",
                "Индекс спроса (0-1)": "demandIndex",
                "Премия за качество, %": "qualityPremiumPct",
                "Тренд спроса 3 года": "demandTrend",
            },
        ),
    )
    _dump(
        "external_climate.json",
        _generic(
            wb["07_Внеш. климат ряды"],
            {
                "Регион": "regionName",
                "Код": "regionCode",
                "Год": "year",
                "Ср. годовая t, °C": "avgTempC",
                "Осадки, мм": "precipMm",
                "Число дней с t>30°C": "hotDays",
                "ГТК (гидротермич. коэфф.)": "gtk",
            },
        ),
    )
    _dump(
        "sown_yield.json",
        _generic(
            wb["08_Внеш. посевы урож."],
            {
                "Культура": "culture",
                "Регион": "regionName",
                "Код": "regionCode",
                "Год": "year",
                "Посевная площадь, тыс. га": "sownAreaKha",
                "Урожайность, ц/га": "yieldChHa",
            },
        ),
    )
    _dump(
        "phytosanitary.json",
        _generic(
            wb["09_Внеш. фитосанитария"],
            {
                "Патоген/вредитель": "pest",
                "Культура": "culture",
                "Регион": "regionCode",
                "Распространённость": "prevalence",
                "Динамика": "dynamics",
            },
        ),
    )
    _dump(
        "gosregister.json",
        _generic(
            wb["10_Внеш. госреестр"],
            {
                "Культура": "culture",
                "Сорт/гибрид": "variety",
                "Год допуска": "admissionYear",
                "Регионы допуска": "admittedRegions",
                "Заявитель": "applicant",
                "Ключевой признак": "keyTrait",
            },
        ),
    )
    _dump(
        "imports.json",
        _generic(
            wb["11_Внеш. импорт"],
            {
                "Культура": "culture",
                "Доля импортных семян, %": "importSharePct",
                "Ср. цена импорта, ₽/п.е.": "importPriceRub",
                "Ср. цена отеч., ₽/п.е.": "domesticPriceRub",
                "Цель замещения к 2030, %": "substitutionGoalPct",
                "Активные тендеры (шт.)": "activeTenders",
                "Примечание": "note",
            },
        ),
    )


if __name__ == "__main__":
    main()
