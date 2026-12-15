# Traceability Matrix

> Бизнес-цели: **G-1** сократить время и риск выбора направления; **G-2** получить
> обоснование, воспроизводимое через год; **G-3** оценить устойчивость решения к
> изменению цен и бюджета. Требование без задачи и статуса не считается покрытым.

| Бизнес-цель | Требование | Спецификация | Критерий приёмки | Тест / компонент | Задача (T-*) | Коммит / тест | Статус |
|---|---|---|---|---|---|---|---|
| G-1 | BR-1 | FR-1 | AC-1 | data/loader.py | T-1 |  | draft |
| G-1 | BR-3 | FR-2 | AC-3 | engine/eligibility.py | T-2 |  | draft |
| G-1 | BR-1 | FR-3 | AC-5 | engine/scoring.py | T-3 |  | draft |
| G-1 | BR-1 | FR-4 | AC-7 | engine/scoring.py | T-4 |  | draft |
| G-1 | BR-2 | FR-5 | AC-9 | engine/scoring.py, app | T-5 |  | draft |
| G-1 | BR-4 | FR-6 | AC-11 | engine/portfolio.py | T-6 |  | draft |
| G-3 | BR-5 | FR-7 | AC-13 | engine/robustness.py | T-7 |  | draft |
| G-2 | BR-2 | FR-8 | AC-15 | llm/guardrails.py | T-8 |  | draft |
| G-2 | BR-6 | FR-9 | AC-17 | report/builder.py | T-9 |  | draft |
| G-2 | BR-10 | FR-10 | AC-19 | audit/journal.py | T-10 |  | draft |
| G-2 | BR-2 | FR-11 | AC-21 | app/cards.py | T-11 |  | draft |
| G-1 | BR-1 | FR-12 | AC-23 | llm/prompt.py | T-12 |  | draft |
| G-1 | BR-7 | — | AC-16 | llm/fallback | T-13 |  | draft |
| G-2 | BR-1 | — | AC-2 | tests/test_guardrails.py | T-14 |  | draft |
| G-1 | BR-8 | — | — | вне scope: платформа заказчика | — |  | superseded |
| G-1 | BR-9 | — | — | вне scope: roadmap | — |  | superseded |
| G-1 | BR-2 | NFR-4 | AC-2 | tests/test_payload_allowlist.py | T-14 |  | draft |
| G-1 | BR-10 | NFR-2 | AC-19 | tests/test_determinism.py | T-10 |  | draft |
| G-1 | BR-1 | NFR-1 | AC-14 | tests/bench_scoring.py | T-3 |  | draft |
| G-3 | BR-5 | NFR-8 | AC-13 | tests/test_reference_values.py | T-7 |  | draft |
| G-1 | BR-11 | FR-13 | AC-26 | engine/eligibility.py | T-15 |  | draft |
| G-2 | BR-11 | FR-13 | AC-27 | engine/eligibility.py, app/cards.py | T-15 |  | draft |
| G-1 | BR-12 | FR-14 | AC-28 | engine/scoring.py | T-16 |  | draft |
| G-2 | BR-12 | NFR-11 | AC-29 | data/reference, tests/test_cold_start.py | T-16 |  | draft |
| G-2 | BR-2 | FR-8 | AC-25 | llm/guardrails.py | T-8 |  | draft |

## Проверка полноты

- [x] у каждого требования есть бизнес-цель (`G-1`–`G-3`);
- [x] у каждого требования есть критерий приёмки (`AC-*`) или явная причина
      отсутствия (`BR-8`, `BR-9` — вне scope);
- [x] у каждого требования есть адресат (компонент или тест);
- [x] у каждого `FR-*` есть задача `T-*` и статус покрытия.

## Что станет известно после реализации

- фактическое покрытие `AC-*` автотестами (колонка «Коммит / тест»);
- сколько `FR-*` уйдёт в `verified` после пилота с заказчиком.
