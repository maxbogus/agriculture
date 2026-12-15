# Требования проекта (specs)

Артефакты созданы фреймворком
`~/Repositories/frameworks/idea-to-spec-framework` в режиме `auto`.
Прогон: **`agri-001`**.

## Что это

Проверяемый набор требований к модулю приоритизации селекционных программ
(кейс «Пластилин»): бриф, персоны, JTBD, бизнес- и функциональные требования,
нефункциональные требования, спецификация с ADR, трассируемость, риски,
human oversight, validation report и диаграммы.

Ключевая развилка зафиксирована в `agri-001/spec.md §10`:

| ADR | Решение |
|---|---|
| ADR-1 | Модуль приоритизации программ (культура × признак × регион), а не агрономический рекомендер культур |
| ADR-2 | Ядро — уравнение селекционера и экономика, а не обученный классификатор |
| ADR-3 | LLM только для текста: numeric lock, кэш, шаблонный fallback |
| ADR-4 | VAE/генеративные модели — вне MVP; скрытые связи через факторный анализ корреляций |
| ADR-5 | Портфель: жадный алгоритм + DP-проверка, без MILP-солвера |
| ADR-6 | Реализация: библиотека движка + CLI + Streamlit (разбор — `docs/ARCHITECTURE-OPTIONS.md`) |
| ADR-7 | Контракт данных: файловая выгрузка за адаптером, API — вторая реализация |
| ADR-8 | Справочники: версионированные YAML/CSV с `source` и `confidence` |
| ADR-9 | Граница раскрытия: клиенту — факторы, источники и агрегаты; внутренние веса — ноу-хау |

## Состав

| Файл | Что внутри |
|---|---|
| `agri-001/brief.md` | вопрос, цель, контур, ограничения, доступные данные |
| `agri-001/personas.md` | P-1–P-4, все синтетические |
| `agri-001/jtbd.md` | J-1–J-5 |
| `agri-001/business-requirements.md` | BR-1–BR-12, MoSCoW, SM-1–SM-3 |
| `agri-001/use-cases.md` | UC-1–UC-7 |
| `agri-001/functional-requirements.md` | FR-1–FR-14 с BDD и негативными сценариями |
| `agri-001/nonfunctional-requirements.md` | NFR-1–NFR-11 с порогами и методами проверки |
| `agri-001/spec.md` | §1–§18, §9 архитектура, §10 ADR |
| `agri-001/traceability-matrix.md` | BR → FR → AC → T-1–T-14 |
| `agri-001/plan.json` | план работ: T-1–T-14 в 5 WBS, оценки, зависимости, DoD |
| `agri-001/risk-register.md` | R-1–R-8 |
| `agri-001/human-oversight-plan.md` | кто что утверждает и какие логи остаются |
| `agri-001/validation-report.md` | подтверждено / допущения / противоречия / вердикты гейтов |
| `agri-001/hallucination-log.md` | 6 находок: что придумано и как помечено |
| `agri-001/open-questions.md` | Q-1–Q-12: 5 открытых, 7 сняты допущением |
| `agri-001/run-report.md` | отчёт прогона, метрики, диаграммы, DoR |
| `agri-001/diagrams/` | use-case, sequence, c4-context, c4-container (+ PNG) |

## Как перепроверить

```bash
cd ~/Repositories/frameworks/idea-to-spec-framework

OUT=/home/maxbogus/Repositories/agriculture/specs
make check-run   RUN=agri-001 OUT_ROOT=$OUT
make check-dor   RUN=agri-001 OUT_ROOT=$OUT PROFILE=base
make check-policy RUN=agri-001 OUT_ROOT=$OUT
make check-gate  FILE=$OUT/agri-001/validation-report.md
make analytics   RUN=agri-001 OUT_ROOT=$OUT
make render      RUN=agri-001 OUT_ROOT=$OUT
```

Текущий статус: `check-run: OK` (включая `plan.json`: T-1…T-14),
`check-dor: OK (profile=base, 4 из 4)`,
`check-policy: OK`, `check-gate: OK`.

## Документы решений

| Файл | Что внутри |
|---|---|
| `docs/ARCHITECTURE-OPTIONS.md` | сравнение пяти вариантов по критериям K-1…K-8 |
| `docs/DATA_CONTRACT.md` | 21 колонка, коды ошибок, пример, дефолты |
| `docs/ECONOMICS.md` | формулы, эталонные значения, политика допущений |
| `docs/CLIENT-QUESTIONS.md` | Q-1, Q-4, Q-5 с развилками и дефолтами |

## Что дальше

1. Валидировать у заказчика контракт выгрузки (`Q-1`, `Q-4`) и экономические
   параметры (`Q-5`) — это единственные данные, без которых расчёт остаётся на
   синтетике.
2. Выбрать архитектуру реализации на основе `spec.md §9`, ADR-1–ADR-5 и
   ограничений `NFR-1`, `NFR-2`, `NFR-4`, `NFR-9`.
3. План `T-1–T-14` собран (`plan.json`); остаётся завести репозиторий и начать
   `T-1…T-3` по TDD.
