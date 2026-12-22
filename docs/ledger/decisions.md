# Ledger — доработки и решения

> Append-only журнал правок прототипа (`agriculture`). Каждая запись фиксирует:
> **что меняли** (доработки), **какое решение приняли и почему** (решения),
> **связанные задачи TaskHub**. Записи добавляются в конец файла, старые не редактируются.

## Формат записи

- `## YYYY-MM-DD — краткое название`
- `Контекст` — что подтолкнуло к правке.
- `Доработки` — изменения в коде/данных (файлы, функции, тесты).
- `Решения` — принятые решения и их обоснование.
- `Задачи` — external_id TaskHub (project://agriculture).

---

## 2026-12-18 — UX-аудит: декомпозиция и план правок

**Контекст.** UX-аудит текстового слепка (`docs/ux/2026-12-18/MERGED.md`, git `5b6246d`)
показал: интерфейс хорошо показывает отдельную рекомендацию (эффект, уверенность, срок,
стоимость, вклад факторов, причину отказа), но не доказывает, что направления выбираются
**вместе** в рамках мощностей (380 делянок), бюджета (12 млн ₽) и горизонта (10 лет).
Это главный риск для P-1: руководитель не может защитить выбор перед руководством.

**Доработки.** В код в этой сессии правки не вносились — выполнена декомпозиция аудита в
задачи. Подтверждено по коду:
- `src/engine/ranking.ts:96-98` — `evaluateDirection` сверяет каждое направление со
  статичным `profile.freePlots`/`freeCycleBudgetMln` (накопления нет) → C1/C3.
- `src/engine/ranking.ts:97` — проверяется только `termMin ≤ горизонт`, `termMax`
  (8–12 лет при горизонте 10) игнорируется → C4.
- `src/engine/ranking.ts:141-148` — `occupied` («ниша занята») только добавляет `note`,
  статус не меняет → C5.
- `src/engine/scenarios.ts` — `discoverDirections` перебирает весь каталог без
  дедупликации с портфелем/переадресациями → C2/C6.

**Решения.**
1. Главная правка — новый детерминированный движок совокупной аллокации
   `src/engine/allocation.ts` (делянки + бюджет + горизонт + ниша) вместо проверки против
   статичных лимитов (UX-1 — движок, UX-2 — интерактив с бегущим остатком).
2. Разделить «в работе» (уже занятые мощности) и «новые заявки»; дубли P01/P02/P05 и
   переадресации P03/P04 не учитывать как новые (UX-3).
3. Единая семантика статусов: заявка / рекомендация / решение; «Итог в заказ» → «Решение»
   (UX-4).
4. Приоритеты правок: P0 (аллокация/статусы/вход/горизонт/ниша) → TaskHub priority 1;
   P1 (понятность/фильтры/a11y/жаргон) → 2; P2 (грамматика/состояния/контраст/глоссарий) → 3.

**Задачи.** UX-1…UX-18 (project://agriculture), суммарная оценка ~54.5 ч.


---

## 2026-12-18 — UX-аудит: мелкие пункты по контексту + сортировка по RICE

**Контекст.** После декомпозиции остались мелкие пункты аудита без отдельной задачи.
Нужно было вписать их в существующие задачи (или завести новые) и переупорядочить UX-задачи по RICE.

**Доработки.** Вписаны по контексту в существующие задачи (новые не заводились):
- UX-3 — переименовать «Заявленный портфель: нужно 510» → «Новые заявки P03–P04: нужно 510» (PortfolioView.tsx).
- UX-4 — текст «Отложено» в finalLabel: «Вернуть в очередь, когда свободно ≥N; сейчас дефицит N».
- UX-5 — группировка демо-аккаунтов по компаниям + сворачиваемое «Что видит» (<details>) + пароль один раз с копированием.
- UX-10 — сортировка/фильтр 5 карточек портфеля (в работе / новые / отклонённые / переадресованные).

**Решения.**
- RICE для всех 18 UX-задач: R=100 (конвенция проекта), I=1–3, C=0.65–0.95, E=estimate_hours, score=(R×I×C)/E.
- Чтобы порядок в TaskHub реально стал RICE-desc: priority = RICE-категория (HIGH≥50→1, MEDIUM≥20→2, LOW→3), order_index = глобальный RICE-ранг (1..18). Исходный аудиторский P0/P1/P2 сохранён в meta.audit_priority.
- RICE-ранг (score): UX-6 126.67 · UX-14 95 · UX-4 85 · UX-11 85 · UX-7 80 · UX-5 72 · UX-9 64 · UX-8 56.67 · UX-15 56.67 · UX-18 56.67 · UX-12 53.33 · UX-16 50 · UX-3 48 · UX-1 45 · UX-2 45 · UX-13 45 · UX-17 43.33 · UX-10 25.
- Следствие RICE: дешёвые правки (UX-6/UX-14) вышли выше крупного движка аллокации (UX-1/UX-2/UX-3) из-за Effort=6/5; движок остаётся критической зависимостью, P0 сохранён в audit_priority.

**Задачи.** UX-1…UX-18 (meta.rice + priority + order_index обновлены).


---

## 2026-12-18 — UX-аудит (2-й проход, строгий): усиление UX-2, новые задачи, топ-5 по RICE

**Контекст.** Второй строгий UX-аудит (F-01…F-30, 6 линз, тест аудитории) добавил количественные
доказательства (Σ включённых 7 610 > 380; Σ геномного анализа 54,05 млн > 12; Сибирь «в работе»
1 040 > 260) и новые находки вне UX-1…UX-18.

**Доработки.**
- Усилена UX-2 — рычаг решения: кнопки «Включить / Исключить / Переопределить» (F-04/F-06),
  липкая сводка «Свободно 380; выбрано 830; дефицит 450», «Переопределить» пишет актора.
- Усилены фактами: UX-1 (Σ7610/54,05 эталоны), UX-3 (единый статус пары), UX-7 (диапазон срока
  и ниша-таблица), UX-9 (формула/легенды, «Уверенность: высокая»).
- Добавлены 7 новых задач: UX-19 (изоляция данных компаний), UX-20 (экономика-нетто/кратность),
  UX-21 (журнал/версии/снапшот/экспорт), UX-22 (полный предикат отбора/переадресации+тренд),
  UX-23 (RBAC ₽/демо/менеджер), UX-24 (IA навигации), UX-25 (релевантность статистики/бейдж маркеров).

**Решения (гибрид, утверждён пользователем).**
- RICE пересчитан (R=100, I, C, E=estimate, score=(R×I×C)/E), порядок — по RICE-рангу 1..25.
- Топ-5 по RICE помечены meta.top_5=true: UX-6 (126.67), UX-14 (95), UX-4 (85), UX-11 (85), UX-7 (80).
- Must-do P0 помечены meta.must_do=true и подняты в priority=1: UX-1, UX-2, UX-3, UX-5, UX-7, UX-19 —
  чтобы критическое ядро (движок аллокации + рычаг) не терялось за RICE-сортом.
- Приоритеты: priority=1 для RICE-HIGH + must-do P0; priority=2 для остальных MEDIUM; order_index=глобальный RICE-ранг.

**Задачи.** UX-1…UX-25 (meta.rice, priority, order_index, флаги обновлены).


---

## 2026-12-18 — Реализация топ-5 по RICE (UX-6, UX-14, UX-4, UX-11, UX-7)

**Контекст.** Выбран топ-5 по RICE; реализация в коде прототипа.

**Доработки.**
- UX-6: journey.ts cjm шага scenario «Вход»→«Сценарий»; App.tsx ML-статус через mlStatusLabel (человеко-читаемо) + кнопка «Загрузить ML-модель в браузере» + технические детали в <details>; ml/client.ts + mlStatusLabel.
- UX-14: новый engine/format.ts (yearsWord/yearsLabel/yearsRangeLabel) + тесты; DirectionCard «3–4 года», ranking «цикл N года»; убран мягкий перенос U+00AD (T023 «соевой») в catalog.json/effects.json.
- UX-4: scenarios.ts finalLabel («включено»/«не включено»/возврат с дефицитом), recommendationLabel, orderStatusLabel; TraceCard — три поля «Статус заявки / Рекомендация / Решение», заголовок «Итог в заказ»→«Решение».
- UX-11: scenarios.ts portfolioCommitments (в работе 1040 дел., 5.09 млн); App.tsx шапка: регионы профиля, «Занято в работе», «Бюджет: использовано 5.09 из 12 млн».
- UX-7: ranking.ts termRisk (termMax>горизонт) + бейдж «риск: до N при горизонте H» + заметка; ниша → фактор −0.2 (понижение ранга) + «возможно замещение»; причина срока цитирует диапазон.

**Верификация.** make type-check — OK; make test — 17 файлов / 100 тестов зелёные; make build — OK (86 модулей).

**Задачи.** UX-6, UX-14, UX-4, UX-11, UX-7 → review.


---

## 2026-12-18 — UX-1: движок совокупной аллокации

**Контекст.** P0-ядро аудита: без накопительного расчёта ограничений интерфейс не доказывает, что план влезает в мощности и бюджет.

**Доработки.** Новый модуль src/engine/allocation.ts — allocate(candidates, profile, options): последовательный бегущий остаток remainingPlots/remainingBudgetMln; вердикт included/deferred/excluded; точные дефициты делянок и бюджета; опция blockOccupiedNiche. Тесты src/engine/allocation.test.ts (5): T008+T004+T011+T016=830 → включено 270 до 380; T005×ЮГ 11,16 млн не проходит при остатке 0.84 (дефицит 10.32); exclude-эффект; ниша-блокер; инвариант Σ≤лимита.

**Верификация.** make type-check OK; make test — 18 файлов / 105 тестов; make build OK.

**Задачи.** UX-1 → review. (UI-интеграция рычага/сводки — в UX-2.)


---

## 2026-12-18 — UX-2: рычаг решения и липкая сводка плана

**Контекст.** UI-интеграция аллокации: без рычага решения ЛПР только смотрит; нужна сводка «свободно/выбрано/дефицит» и запрет «включено» при превышении.

**Доработки.**
- Новый слой src/engine/plan.ts: buildPlan(candidates, profile, userDecisions) — бегущий остаток с рычагом include/exclude/override; override допускает системно исключённый, но лимит не пробивается; summary {свободно, выбрано, дефицит, включено, осталось}; planVerdictLabel.
- Тесты src/engine/plan.test.ts (5): сводка 380/830/450; per-card вердикты; exclude убирает из сводки; override включает exclude-кандидата; override не пробивает лимит.
- UI: PlanSummaryBar.tsx (липкая сводка, aria-live=polite); TraceCard — рычаг «Включить/Исключить/Переопределить» + вердикт аллокации в «Решении»; DiscoverView/PortfolioView принимают plan/onDecide; App — состояние planDecisions, buildPlan, handleDecide/recordOverride (override пишет актора в журнал через appendObjection), сброс при смене компании; styles.css (.plan-summary sticky, .lever, .status--warn).

**Верификация.** make type-check OK; make test — 19 файлов / 110 тестов; make build OK.

**Задачи.** UX-2 → review.

---

## 2026-12-18 — UX-5: вход — таблица демо-аккаунтов и доступность

**Контекст.** Находка C8 + a11y UX-аудита: в `AuthPanel.tsx` `<thead>` 4 колонки против 5 ячеек `<tbody>` (кнопка «Подставить» без заголовка), 5 кнопок с одинаковым доступным именем, поля без `name`/`autocomplete`, ошибка не в `role="alert"` и без `aria-describedby`.

**Доработки.**
- `src/auth/accounts.ts`: `AccountGroup` + `groupAccountsByCompany()` (группировка по видимой компании → 3 группы: АгроГен, Сибирь, Платформа) + `accountButtonLabel()` (уникальный `aria-label` «Подставить логин {login} — {role}, {company}»).
- `src/ui/AuthPanel.tsx`: `<caption className="sr-only">Демо-аккаунты</caption>`, 5 колонок с `scope="col"` (включая «Действие»), группировка по компаниям (`<tbody>` на группу + `<th scope="rowgroup" colSpan={5}>`), «Что видит» → `<details>`, пароль один раз + кнопка «Скопировать» (clipboard + `aria-live`), поля `name`/`autoComplete="username"|"current-password"`, ошибка в `<p role="alert" id="auth-error">` + `aria-describedby`.
- `src/auth/accounts.test.ts`: 2 теста — 3 группы и их логины; уникальность и состав `aria-label`.
- `src/ui/styles.css`: `.sr-only`, `.auth__password`, `.auth__group th`.
- `scripts/ux-snapshot.py`: `login_as()` кликает `row.get_by_role("button")` (aria-label перекрывает текст «Подставить»).

**Верификация.** `make type-check` OK; `make test` — 19 файлов / 112 тестов; `make build` OK (88 модулей, node 24.22.0).

**Задачи.** UX-5 → review.

---

## 2026-12-18 — UX-9: легенды и единицы (эффект, уверенность, спрос, итоговый балл)

**Контекст.** Аудит UX: «Эффект 0.85 (прибавка)», «Уверенность: высокий», «Спрос (индекс 0–1)» без источника и «прозрачный балл» без порога — по интерфейсу нельзя было предсказать статус.

**Доработки.**
- `src/engine/legends.ts` (новый): шкала эффекта −1…+1 (±0.15 — нейтрально; лист 02), критерии уверенности (высокая/средняя/низкая, reqs.md §5), спрос (источник — лист 06 «Рынок и спрос», период — тренд за 3 года, шкала 0–1), формула «эффект×1 + спрос×0,5 + скорость×0,5», порядок ворот (эффект>0 → срок≤горизонт → Σ делянки → Σ бюджет → ранг), пример 1.41 (T004×ЦЧР) vs 0.31 (T023×ПВЛ); хелперы confidenceLabel, effectScaleLabel/effectIndexLabel, scoreBreakdownLabel, demandNote.
- `src/engine/ranking.ts`: примечание спроса → `demandNote(...)` = «лист 06 «Рынок и спрос», тренд за 3 года: …».
- `src/ui/DirectionCard.tsx`: «Индекс эффекта +0.85 (−1…+1) — прибавка»; «Уверенность» в женском роде; заголовок «прозрачный балл» → «Итоговый балл»; строка «Балл = 0.85+0.43+0.13 · формула: …».
- `src/ui/LegendsPanel.tsx` (новый): сворачиваемая «Легенда и единицы»; встроена в DiscoverView и PortfolioView.
- `src/ui/styles.css`: `.legend`, `.legend__body p`, `.legend__list`.
- `src/engine/legends.test.ts` (4 теста): шкала/знак эффекта; женский род + 3 критерия; источник+период спроса; раскладка «Балл = 0.85+0.43+0.13» и 1.41/0.31.

**Верификация.** make type-check OK; make test — 20 файлов / 116 тестов; make build OK (88 модулей, node 24.22.0).

**Задачи.** UX-9 → review.

---

## 2026-12-18 — UX-22: полный предикат переадресации + тренд в формуле

**Контекст.** Аудит: переадресация предлагалась только по «эффекту > 0» и могла вести в регион, отклонённый по горизонту/мощностям/бюджету/занятой нише; тренд спроса не был помечен как справочный.

**Доработки.**
- `src/engine/scenarios.ts`: `AlternativeRegion` расширен (`available`, `reasons`, `occupied`); `alternativesFor` валидирует цель полным предикатом — эффект>0, срок≤горизонта, делянки≤свободно, бюджет≤свободно, ниша свободна; иначе `available:false` + причины. `deriveFinal` ведёт переадресацию только в `available`-цель.
- `src/engine/economics.ts`: перенос — только в `available`-цель.
- `src/ui/TraceCard.tsx`: «Переадресация: …» или «Переадресация недоступна: … — причины».
- `src/engine/legends.ts`: `DEMAND_META.trendNote = 'справочно, в балл не входит'`; `demandNote` включает пометку; `NICHE_RULE` (понижение −0.2; блок для переадресации).
- `src/ui/LegendsPanel.tsx`: тренд-пометка и правило ниши.
- Тесты: `scenarios.test.ts` +3 (P04→ЮГ доступна; P05→ЗСБ(0.42) в Сибири недоступна — горизонт 6 + ниша занята, финал rejected; тренд справочный); обновлены `legends.test.ts` и P04-альтернативы.

**Верификация.** make type-check OK; make test — 20 файлов / 119 тестов; make build OK (88 модулей, node 24.22.0).

**Задачи.** UX-22 → review.

---

## 2026-12-18 — UX-8: блок «Почему такое решение» в карточке

**Контекст.** Карточка показывала цифры, но не отвечала «почему» — нужна короткая причина статуса, собранная из полей оценки.

**Доработки.**
- `src/engine/reason.ts` (новый): `decisionReason(evaluation, alternative?)` собирает фразу из полей `DirectionEvaluation` (не хардкод): recommend — «эффект +0,85, уверенность высокая, ниша свободна, влезает в 140 делянок и 0,39 млн ₽, срок 4–5 лет в горизонте 10 лет»; exclude — «эффект −0,89 (потеря потенциала)» + «Альтернатива: ПВЛ, +0,29» (только доступная); defer — дефицит и параметры; русские запятые/знаки.
- `src/ui/DirectionCard.tsx`: блок «Почему такое решение» с классом `why why--{status}`; проп `alternative?`.
- `src/ui/TraceCard.tsx`: передаёт в карточку доступную альтернативу.
- `src/ui/styles.css`: `.why` + цвета по статусу.
- `src/engine/reason.test.ts` (4): recommend (T004×ЦЧР), exclude+альтернатива (T006×ЮГ→ПВЛ), exclude без альтернативы, defer (T020×ЗСБ).

**Верификация.** make type-check OK; make test — 21 файл / 123 теста; make build OK (node 24.22.0).

**Задачи.** UX-8 → review.

---

## 2026-12-18 — UX-26: верхние вкладки CJM/Журнал/Доступы, раннее намерение, глобальный ассистент

**Контекст.** IA: Журнал и Доступы были зарыты в линейном CJM (шаги 5–6), «Намерение агронома» стояло шагом 4 (после обоснования), диалог ассистента жил только в одном шаге, а select сценария на шаге 1 + «Назад/Далее» давали ложный мастер.

**Доработки.**
- `src/ui/journey.ts`: `APP_TABS` (CJM/Журнал/Доступы) + `visibleTabs(role)`; плоские `JOURNEY_STEPS` ['intent','prioritize','justify','data'] с `branch` («Намерение агронома» — вход только ветки «Подбор»); `visibleSteps(role, branch)`.
- `src/App.tsx`: верхние вкладки (гейт RBAC: Журнал→journal.*, Доступы→access/audit); развилка Портфель/Подбор как табы на экране контента (убран select на шаге 1); Журнал → вкладка, Доступы → матрица+аудит, дефекты остались в CJM («Данные»); глобальная кнопка «Ассистент» в шапке (оверлей, гейт ASSISTANT); AssistantPanel получает profile.
- `src/ui/JourneyStepper.tsx`: плоская навигация без мастера (без «Назад/Далее» и прогресса).
- `src/ui/AssistantChat.tsx`: колбэк `onMatch` для распознанного намерения.
- `src/ui/AssistantPanel.tsx`: результат намерения показывает `DirectionCard` (карточка направления).
- `src/ui/styles.css`: `.tabs`, `.tab`, `.scenario-tabs`, `.assistant-overlay`, `.intent-result`.
- `src/ui/journey.test.ts` (7): вкладки, плоские шаги, видимость по ролям/веткам.

**Верификация.** make type-check OK; make test — 21 файл / 125 тестов; make build OK (node 24.22.0).

**Задачи.** UX-26 → review.

---

## 2026-12-18 — UX-15: одна строка переадресации с причиной

**Контекст.** В TraceCard переадресация дублировалась: `переадресовано в ПВЛ (0.29)` (finalLabel) и `Переадресация: ПВЛ (0.29).` (note); к тому же `decisionText` выводился и в `<dl>`, и в `trace__final`.

**Доработки.**
- `src/engine/reason.ts`: экспортирован `signedEffect`; добавлен `redirectLabel(evaluation, alternative)` — доступная цель: «Переадресация: в ЮГ эффект −0,89; в ПВЛ +0,29.»; недоступная: «Переадресация недоступна: … — причины».
- `src/ui/TraceCard.tsx`: убран дубль `trace__final` (решение выводится один раз в `<dl>`); redirect-строка одна — через `redirectLabel`; при `final.kind==='redirected'` без плана решение — «переадресовано» (без повтора региона/эффекта).
- `src/engine/reason.test.ts` (+2): доступная цель (T006×ЮГ→ПВЛ), недоступная (Сибирь P05→ЗСБ) с причинами.
- `src/ui/styles.css`: удалён неиспользуемый `.trace__final`.

**Верификация.** make type-check OK; make test — 21 файл / 127 тестов; make build OK (node 24.22.0).

**Задачи.** UX-15 → review.

---

## 2026-12-18 — UX-18: Глоссарий для P-4 в раскрывающемся блоке

**Контекст.** Роль P-4 (менеджер платформы) — внутренний стейкхолдер; ей нужно объяснение терминов (T0/T1/T2, WASM, WebGPU, in-browser, CJM, Итоговый балл, h², маркеры). После UX-26 шаг «Данные и аудит» стал «Данные» (вкладка CJM), «прозрачный балл» переименован в «Итоговый балл» (UX-9).

**Доработки.**
- `src/auth/permissions.ts`: новая секция `SECTIONS.GLOSSARY = 'glossary'`; выдана `director` и `platform-manager` (не `breeder` — внешний агроном). Инвариант «director видит все секции» сохранён.
- `src/ui/AccessMatrixPanel.tsx`: лейбл `[SECTIONS.GLOSSARY]: 'Глоссарий'` в `SECTION_LABELS`.
- `src/ui/glossary.ts` (новый): `GlossaryTerm` + `GLOSSARY_TERMS` (8 терминов).
- `src/ui/GlossaryPanel.tsx` (новый): `<details className="glossary">` с `<dl>` по `GLOSSARY_TERMS`.
- `src/App.tsx`: на шаге «Данные» (`data`) рядом с `DataDefectsPanel` добавлен `GlossaryPanel` под `RequireSection section={SECTIONS.GLOSSARY}`.
- `src/ui/styles.css`: `.glossary`, `.glossary summary`, `.glossary__list` (grid dt/dd).
- Тесты: `src/ui/glossary.test.ts` (+3) — обязательные термины, непустые определения, «Итоговый балл» вместо «прозрачный балл»; `src/auth/permissions.test.ts` — `platform-manager` GLOSSARY=true, `breeder` GLOSSARY=false.

**Верификация.** make type-check OK; make test — 22 файла / 130 тестов; make build OK (node 24.22.0).

**Задачи.** UX-18 → review.

## 2026-12-18 — UX-3: разделение «в работе» и «новые заявки», дедупликация переадресаций

**Контекст.** Числа в интерфейсе противоречили друг другу: в портфеле «выбрано 1040» = «занято 1040» (заказы «в работе» считались новой аллокацией), в подборе «выбрано 26590» — весь каталог без дедупликации. C2/C6: P05/T013×ЦЧР в портфеле «в работе, включено», но в подборе «отложено дефицит 300»; P01/P02 дублировались как новые; переадресации P03/P04 повторялись в подборе как новые рекомендации.

**Доработки.**
- `src/engine/ranking.ts`: в `EvaluateOptions`/`DirectionEvaluation` добавлен флаг `inWork`; для «в работе» дефицит не считается новой аллокацией — заметка «занято: N делянок» вместо «заказ уже в работе».
- `src/engine/scenarios.ts`: `FinalOutcome` дополнен `{ kind: 'inWork', plots }`; `finalLabel` → «занимает N, изменить нельзя»; `recommendationLabel` для «в работе» → «занято»; `prioritizePortfolio` для «в работе» ставит `final.inWork` и не считает переадресации; новый `committedDirections(profile, portfolio)` + `commitmentLabel` (направления «в работе» + цели переадресаций заявок); `discoverDirections` исключает занятые направления из кандидатов и возвращает их в `result.committed`.
- `src/engine/journal.ts`: `PositionStatus` дополнен «в работе»; `statusToPosition` берёт `evaluation.inWork`; в markdown-экспорте секция «В работе (занято)», заголовок «## Заявленный портфель» → «## Новые заявки».
- `src/ui/PortfolioView.tsx`: «Заявленный портфель: нужно 510» → «Новые заявки P03–P04: нужно 510».
- `src/ui/DirectionCard.tsx`: для «в работе» поле «Делянок» → «занято: N» без слова «дефицит».
- `src/ui/DiscoverView.tsx`: список занятых портфелем направлений (с меткой «уже в работе»/«из переадресации Pxx»).
- `src/App.tsx`: план строится только по новым заявкам (`planCandidates`), «в работе» не участвуют в аллокации и не получают рычаг решения.
- Тесты: `src/engine/scenarios.test.ts` (+7, эталоны UX-3: final.inWork P01/P02/P05, committedDirections, дедупликация подбора); `src/engine/reason.test.ts` — недоступная переадресация теперь через P03 (заявлен), а не P05 («в работе»).

**Решения.** «в работе» = занятые обязательства (делянки не участвуют в новой аллокации, «изменить нельзя»); «новые заявки» = только status «заявлен» (P03/P04). Единый статус пары: «в работе» → «занято: 680» без «дефицита» на всех экранах.

**Верификация.** make type-check OK; make test — 22 файла / 137 тестов; make build OK (node 24.22.0).

**Задачи.** UX-3 → review.

## 2026-12-18 — UX-19: изоляция и валидация данных компаний

**Контекст.** Сибирь видела АгроГен-портфель: «в работе» 1 040 при ёмкости 260, бюджет 5.09 из 4 млн; заказы ЦЧР/ЮГ/ПВЛ при профиле ЗСБ/УРЛ. Баланс АгроГен «занято 1 020» vs «в работе» 1 040 не сходился.

**Доработки.**
- `src/engine/validation.ts` (новый): `validatePortfolio(profile, portfolio)` — регион∈профиль (`invalidOrders`), Σ«в работе»≤ёмкость (`impossible`), баланс всего/занято/свободно/заявлено/план + `discrepancies`, `issues`.
- `src/engine/scenarios.ts`: `prioritizePortfolio` фильтрует заказы по регионам профиля (изоляция контуров); `resolveRegionCode` для нормализации.
- `src/ui/PortfolioValidationPanel.tsx` (новый): impossible-баннер (`role="alert"`), таблица баланса, список расхождений.
- `src/ui/PortfolioView.tsx`: рендер `PortfolioValidationPanel`; `src/App.tsx`: `validation = validatePortfolio(profile)`.
- Тесты: `src/engine/validation.test.ts` (+4) — Сибирь 1040>260 impossible; ЦЧР/ЮГ/ПВЛ не проходят валидацию; АгроГен занято 1020 vs «в работе» 1040; баланс сходится. `scenarios.test.ts` — изоляция портфеля Сибири (пуст); `reason.test.ts` — недоступная переадресация через сконструированную альтернативу (не зависит от чужого портфеля).

**Решения.** Изоляция — фильтр по регионам профиля в `prioritizePortfolio`; валидация — отдельный слой, который считает по сырому портфелю и подсвечивает невозможность/расхождения (не прячет). Баланс: всего = занято + свободно; заявлено = план + дефицит.

**Верификация.** make type-check OK; make test — 23 файла / 141 тест; make build OK (node 24.22.0).

**Задачи.** UX-19 → review.

## 2026-12-18 — UX-12: доступность (aria-live, фокус на h2, caption, aria-label шагов)

**Контекст.** Аудит P1.5 (a11y): шаги stepper без позиционного aria-label, при смене шага фокус не переходит на заголовок, таблицы факторов без `<caption>`, вложенные `<article>` рекомендаций вместо `<section aria-labelledby>`.

**Доработки.**
- `src/ui/JourneyStepper.tsx`: `aria-label="Шаг N из M: {label}"` на каждом шаге (M — фактическое число видимых шагов; после UX-26 stepper плоский, шагов 4, не 6).
- `src/App.tsx`: стабильный ref-колбэк `focusStepHeading` на `.step` (focus на первый h2 при смене шага); h2 (`tabIndex=-1`) для шагов intent/justify/data; `activeStepLabel`.
- `src/ui/PortfolioView.tsx`, `src/ui/DiscoverView.tsx`: h2 получили `tabIndex={-1}` (фокусируемы).
- `src/ui/DirectionCard.tsx`: `<article>` → `<section aria-labelledby="direction-T{N}-{REGION}">` (id на `<strong>`); `<caption>Вклад факторов для T{N}</caption>` у таблицы факторов; `scope="col"` уже был.
- Тесты: `src/ui/a11y.test.tsx` (+2, `renderToStaticMarkup`) — aria-label шагов; section aria-labelledby + caption + scope=col, нет вложенного article. `aria-live` уже в `PlanSummaryBar`.

**Решения.** «из 6» из аудита заменено на фактическое `steps.length` (после UX-26 шагов 4 и видимость зависит от роли/ветки). Фокус на h2 — через ref-колбэк на `.step` с ключом `activeStepId` (перемонтируется при смене шага), стабильный `useCallback([])`, чтобы не дёргать фокус на обычных ре-рендерах. Проверка axe/скринридером — по возможности (в CI нет DOM-окружения; статическая разметка проверена юнит-тестом).

**Верификация.** make type-check OK; make test — 24 файла / 143 теста; make build OK (node 24.22.0).

**Задачи.** UX-12 → review.


## 2026-12-19 — UX-27/13/16/23: лендинг с видео, жаргон, ML-состояния, RBAC ₽

**Контекст.** Закрытие хвостов бэклога: видео-лендинг перед входом, замена оставшегося жаргона, состояния загрузки ML, консистентность ₽ и демо-бейдж.

**Доработки.**
- UX-27: `src/ui/LandingScreen.tsx` (видео `public/videos/agrotech-wow.mp4`, autoPlay muted playsInline, кнопка «Пропустить», офлайн-фолбэк); `App.tsx` ветка `user === null` → лендинг → `AuthPanel`; стили `.landing*`; тест `landing.test.tsx`.
- UX-13: `journey.ts` label «CJM» → «Путь решения»; `JourneyStepper` aria-label «Шаги пути решения»; `mlStatusLabel` без «(T0)»/«WASM/WebGPU».
- UX-16: `src/ui/MlStatus.tsx` (role=status при загрузке, role=alert при ошибке); `ml` инициализируется `detectMlTier()` (без «проверка…»); кнопка disabled + «Загрузка…»; тест `mlStatus.test.tsx`.
- UX-23: `showMoney` (по `SECTIONS.ECONOMICS`) проброшен в `DirectionCard`/`PlanSummaryBar`/`TraceCard`/`PortfolioView`/`DiscoverView` — ₽ маскируется «скрыто» (включая `decisionReason`); демо-бейдж «Демо-режим, данные вымышлены»; `SECTIONS.SUMMARY_EXPORT` + `engine/summary.ts` (экспорт сводки менеджеру «Клиент: … (демо)»); доки: разделены UX-гейт и контроль доступа (`permissions.ts`).
- Тесты: `landing`, `mlStatus`, `money`, `summary`, `permissions` (SUMMARY_EXPORT); обновлены `client.test.ts`, `journey.test.ts`.

**Верификация.** make type-check OK; make test — 28 файлов / 153 теста; make build OK.

**Задачи.** UX-27, UX-13, UX-16, UX-23 → review.


## 2026-12-19 — UX-20: экономика — нетто «высвобождено − использовано» и кратность ×

**Контекст.** F-09/F-10: колонка «% свободных» показывала >100% (300%/125% на малом центре),
а «высвобождается» и «без роста затрат» считали один и тот же ресурс — двойной счёт 1.32 млн
(P03 0.9 + P04 0.42 совпадал с переадресациями тех же заказов).

**Доработки.**
- `src/engine/economics.ts`: `EconomicsSavings.freedPlotsShareOfFreePct` → `freedPlotsMultiple`
  (делянок/свободных); новый `EconomicsNet` (`freedPlotsGross`, `freedGenomicGrossMln`,
  `usedPlots`, `usedGenomicMln`, `freedPlotsNet`, `freedGenomicNetMln`) + `EconomicsReport.net`;
  нетто = брутто − переиспользованное переадресацией (пересечение `orderId` savings∩transfers);
  убран неиспользуемый `round1`.
- `src/engine/format.ts`: `multipleLabel` («3,0×», «1,25×»).
- `src/ui/EconomicsPanel.tsx`: заголовок «Не потребуется при отказе»; колонка
  «Делянок/свободных (×)»; нетто-таблица «Нетто: высвобождено − использовано» с пояснением,
  что переадресация переиспользует те же ресурсы.
- `src/engine/summary.ts`: агрегаты менеджера → нетто.
- Тесты: `economics.test.ts` (+2: кратность 0.95/0.39; нетто 510−510=0 / 1.32−1.32=0),
  `format.test.ts` (+1: multipleLabel), `ui/economicsPanel.test.tsx` (рендер: заголовок,
  колонка ×, нетто, 0,95×).

**Решения.** Двойной счёт снят нетто-вычитанием переиспользованных переадресацией ресурсов
(один `orderId` в savings и transfers → `used`). Кратность вместо процента: `plots/freePlots`
(3,0× = 300%, 1,25× = 125%), чтобы не было метрики >100%.

**Верификация.** make type-check OK; make test — 32 файла / 180 тестов; make build OK.

**Задачи.** UX-20 → review.


## 2026-12-19 — Изоляция портфеля по компании (company-scoped данные)

**Контекст.** После UX-19 `validatePortfolio` читал общий `PORTFOLIO` без фильтра: на экране
«Сибирь-Агро» (ёмкость 260) показывалось «Невозможно: „в работе“ 1040 > 260» и «заявлено 510»
— это данные АгроГен. А `committedDirections` для «в работе» не проверял регион → в «Подбор»
Сибири попадали чужие «занято» (T004×ЦЧР, T007×ЮГ, T013×ЦЧР).

**Доработки (TDD: сначала тесты, потом данные/код).**
- `src/engine/types.ts`: `ClientCompany = 'agrogen' | 'sibir'`; `ClientProfile.company`,
  `PortfolioOrder.company`.
- `src/data/profiles.json`, `src/data/portfolio.json`: поле `company`;
  `scripts/extract_case_data.py` добавляет `company` (профиль — по названию, портфель — `agrogen`).
- `src/engine/data.ts`: `portfolioForCompany(company)`.
- `src/engine/scenarios.ts`: дефолты `prioritizePortfolio`/`discoverDirections`/
  `committedDirections` → `portfolioForCompany(profile.company)`; в `committedDirections`
  «в работе» проверяет регион профиля.
- `src/engine/validation.ts`: дефолт `validatePortfolio` → `portfolioForCompany(profile.company)`.
- Тесты: `src/engine/data.test.ts` (новый: company-поля, `portfolioForCompany`),
  `validation.test.ts` (Сибирь — пустой портфель, без «невозможно 1040»; АгроГен — свои 1040/510/130),
  `scenarios.test.ts` (+2: `committedDirections(Сибирь)`/`discover.committed` пусты).

**Решения.** Компания определяется аккаунтом (`user.company` → профиль с `company`), портфель
и всё производное (приоритизация, подбор, валидация, экономика, журнал, шапка) — по
`profile.company`. Сибирь-Агро — новый клиент без портфеля → `portfolioForCompany('sibir') = []`.
Глобальные справочники (каталог, эффекты, рынок, госреестр, климат, импорт, фито) — общие.

**Верификация.** make type-check OK; make test — 33 файла / 185 тестов; make build OK.

**Задачи.** Новая задача TaskHub (изоляция портфеля по компании) → done.

## 2026-12-22 — фидбек по прототипу: RBAC-рычаг, сводка, ML-эскалация, веса, замер

**Контекст.** Ревью прототипа: агроном мог включать/исключать/переопределять направления;
у «Сибирь-Агро» в сводке «выбрано 3990» при нулевом включении; ML-модель не показать
(не загружена); спросят про коэффициенты 1 / 0,5 / 0,2; нужен замер времени плана.

**Доработки.**
- RBAC: новое право `decide` (только `director`, `src/auth/permissions.ts`); рычаг в
  `TraceCard` скрыт без `onDecide`, в `App.handleDecide/recordOverride` — гейт по `canDecide`
  (скрытие кнопки ≠ защита). У агронома карточка показывает «Решение принимает руководитель».
  `AccessMatrixPanel` и `reqs.md §19` дополнены `decide`.
- Сводка (`PlanSummaryBar`): «включено {includedPlots}» главным, «запрошено {requestedPlots}
  (суммарно)», «дефицит»; при `included=0 & requested>0` — пояснение «ни одно не влезает».
- Ранжирование: веса вынесены в `WEIGHTS` (`src/engine/ranking.ts`) с обоснованием
  «порядковые приоритеты, статус решают ворота»; блок «Почему 1 / 0,5 / 0,5» в `LegendsPanel`
  (`SCORE_WEIGHTS_NOTE` в `legends.ts`).
- Замер: `src/engine/timing.ts` (`measure`, `p95`), micro-bench `timing.test.ts`
  (p95 ранжирования/плана по обоим профилям, NFR-1), `make bench`; «расчёт плана: X мс»
  в сводке (обёртка `buildPlan` в `measure`).
- ML: реальная zero-shot модель `MoritzLaurer/mDeBERTa-v3-base-mnli-xnli` (ONNX q8,
  мультиязычная, MIT) вместо сентимент-заглушки. `src/ml/model.ts` — эскалация
  `classifyObjectionEscalated` (T0 → модель при «не классифицировано», `multi_label=true`,
  русский `hypothesis_template`, порог `MIN_MODEL_SCORE=0.5`). `client.ts` грузит
  `zero-shot-classification` `dtype:'q8'` и держит pipeline (`getZeroShotPipeline`).
  `scripts/fetch-model.mjs` (`make ml-fetch`, веса в `public/models/intent/`, gitignored),
  `scripts/ml-smoke.mjs` (`make ml-smoke`). Манифест обновлён. В `App.handleAddObjection`
  override помечается «(ML-модель, уверенность …)».
- Golden-пример (валидирован смоуком): «У нас на опытной площадке фитофтора уже
  появлялась» → T0 «не классифицировано», модель → «локальный факт вне данных» (0.63).
  Также верно: «На нашей опытной станции эта болезнь уже встречалась» (0.67),
  «Данные по осадкам выглядят сомнительно» → оспаривание данных (0.89),
  «Главное — уборка до суховеев, а не потенциал» → переопределение цели (0.85).
  Честная оговорка: zero-shot шумит на коротких фразах → тип принимается только при
  уверенности ≥ порога; для продакшена нужна дообученная модель.

**Верификация.** make type-check OK; make test — 36 файлов / 197 тестов; make build OK;
make bench — p95: АгроГен портфель 0.46 / подбор 3.02 мс, Сибирь 0 / 2.03 мс;
make ml-fetch — 343 МБ весов (в git не идут); make ml-smoke — 4/4 golden ✓.

## 2026-12-22 — сравнение local ML vs PlusVibe (офлайн-харнесс, методика mock DS)

**Контекст.** Нужно сравнить две реализации ассистента (локальная ML на T0+zero-shot и
простая AI-модель PlusVibe) и обосновать выбор метриками из mock DS №1
(`career/mock_sobes/Богуславский Максим/Собеседование_1/`). PlusVibe — OpenAI-совместимый
агрегатор (`https://plusvibeapi.ru/v1`, `POST /chat/completions`, `Bearer sk-pv-…`);
ключи в `.env` у `thefeelingsdiary`, `frameworks/idea-to-spec-framework`, `books`.

**Решения.** Только офлайн-харнесс (dev/CLI): ключ из env, в браузерный бандл не идёт,
чат остаётся local-first (NFR-3/4, §8). Модель по умолчанию `:free` (0 ₽), `temperature 0`,
`reasoning_effort=none`.

**Доработки.**
- `src/ml/rubric.ts` — шкала 0–4: двуслойка (качество 50% + операции 50%), грейды
  Junior/Middle/Middle+/Senior, seniorGate, шкала реакции на ловушку, маппинги
  accuracy/latency/cost → 0–4.
- `src/ml/__fixtures__/qa-golden.json` — эталон 26 кейсов (intent-normal 10,
  objection-normal 5, trap 6, noise 4); метки зафиксированы прогоном T0.
- `src/ml/llm.ts` — PlusVibe-адаптер (payload, парсинг JSON/прозы, fromEnv без ключа).
- `src/ml/backend.ts` — `ChatBackend` + `createLocalBackend` (T0 + zero-shot) +
  `createPlusVibeBackend` (с кэшем ответов).
- `src/ml/compare.ts` — `runBackend` / `buildReport` / `evaluateBackend` /
  `renderCompareReport` (слои, грейд, гейт, матрица промахов).
- Тесты: `rubric.test.ts`, `llm.test.ts`, `compare.test.ts` (офлайн, 224 теста),
  `compare.live.test.ts` (skip без ключа, кэш `eval-cache/`).
- `.env.example`, `make llm-eval`, `docs/llm-compare.md`, `.gitignore += eval-cache/`.

**Результат (snapshot 2026-12-22, deepseek-v4-flash-0731:free).**
local (T0+zero-shot): Слой1 2.75, Слой2 3.50, итог 3.13, грейд Senior, гейт FAIL (слой1<3);
intent 100%, objection 100%, traps 83%, noise 50%, p95 110.7 мс, local-free.
PlusVibe: Слой1 2.25, Слой2 1.75, итог 2.00, грейд Middle, гейт FAIL (слой1<3, слой2<3,
приватность 0); intent 80%, objection 80%, traps 67%, noise 100%, p95 3194.8 мс, hosted-free.
Наблюдение: zero-shot эскалация local склонна достраивать тип на шуме (нет класса
«не классифицировано» в кандидатах) — направление улучшения.

**Верификация.** make type-check OK; make test — 39 файлов + 1 skip / 223 passed + 1 skip;
make build OK; make llm-eval — прогон 55.9 с, отчёт `docs/llm-compare.md`.

## 2026-12-22 — qwen reasoning как фоллбек на высоком шуме (улучшение качества)

**Контекст.** Слабое место local (T0+zero-shot): noise acc 50% (zero-shot не умеет
«не классифицировано» и достраивает тип на шуме: «Просто сомневаюсь» → 0.70
«оспаривание данных»). Идея — локальный reasoning `qwen3:8b` (Ollama, loopback,
без сети/секретов) как нижняя ступень эскалации на низкой уверенности.

**Доработки.**
- `src/ml/ollama.ts` — OllamaClient (loopback 127.0.0.1:11434), промпт с явным
  «не классифицировано», `think: true`, temperature/seed 0; `classifyObjection`,
  `isAvailable`, `fromEnv` (OLLAMA_* в .env).
- `src/ml/backend.ts` — `createLocalQwenBackend`: T0 → zero-shot (уверенно при
  top ≥ 0.8 и отрыве ≥ 0.15 — `ESCALATE_SCORE/MARGIN`) → qwen reasoning на низкой
  уверенности/шуме; `source` += `qwen`; экспортирован `OBJECTION_OVERRIDES`.
- Тесты `src/ml/ollama.test.ts` (11): клиент/payload/доступность + сценарии фоллбека.
- `src/ml/compare.live.test.ts` — три бэкенда (local, local+qwen, PlusVibe);
  детерминизм и реальная latency PlusVibe/qwen меряются пробой (2 текста × 2 прогона).
- `.env.example` — OLLAMA_BASE_URL/MODEL/THINK.

**Результат (snapshot 2026-12-22).**
local+qwen: Слой1 3.50, Слой2 3.00, итог 3.25, Senior, **гейт PASS**; intent 100%,
objection 100%, traps 83%, noise 100%, p95 16.9 с (reasoning ~13–17 с/вызов), local-free.
local (без qwen): 3.25, гейт FAIL (слой1 2.75), noise 50%.
PlusVibe: 2.25, Middle+, гейт FAIL (приватность 0, слой1/2 2.25).
Промах local+qwen — trap-01 (намерение; qwen не улучшил, фоллбек только для возражений).
Наблюдение: qwen3 reasoning нестабилен между прогонами (trap-03 ловился/промахивался);
`think:false` ~0.4–1.5 с, но слабее (trap-06). Варианты улучшения качества — в
`docs/llm-compare.md`.

**Верификация.** make type-check OK; make test — 40 файлов + 1 skip / 234 passed + 1 skip;
make build OK; make llm-eval — прогон 158 с (с qwen reasoning), отчёт `docs/llm-compare.md`.


## 2026-12-22 — ML-01…ML-06: абстенция, гибрид, лексикон, намерение, метрики, детерминизм

**Контекст.** Разбор фидбека по qwen-fallback на 8 задач (ML-01…ML-08). Реализованы
первые семь (слайд ML-08 — отдельно). Цель — закрыть слабые места local+qwen без
потери гейта Senior=PASS и снизить p95.

**Доработки.**
- ML-01 (абстенция): `src/ml/model.ts` — `ABSTAIN_LABEL` как нулевой класс zero-shot
  (кандидаты + обработка «модель отказалась»); `backend.ts` — абстенция без qwen.
- ML-02 (гибрид): `backend.ts` — `LocalQwenOptions.fastReasoner` (think:false) перед
  reasoning (think:true); reasoning только на трудных.
- ML-03 (лексикон): `rules.ts` — парафразы `повалило`/`полег` → T012 (trap-01).
- ML-04 (намерение): `ollama.ts` — `buildOllamaIntentPrompt`/`classifyIntent`;
  `backend.ts` — `IntentReasoner` + эскалация намерения при T0-промахе (не на ambiguous).
- ML-05 (метрики): `src/ml/metrics.ts` — confusion/macro-F1/`calibrateThresholds`;
  `compare.ts` — `objectionMacroF1` в отчёте.
- ML-06 (детерминизм + эталон): `src/ml/determinism.ts` — `measureDeterminism`/
  `determinismScore`; `qa-golden.json` 25 → 34 кейса; live-харнесс на гибрид + намерение.

**Результат.** make type-check OK; make test — 42 файла + 1 skip / 254 passed + 1 skip
(было 234). Эталон: intent-normal 13 / objection-normal 7 / trap 8 / noise 6. ML-07 —
ROI-оценка в `docs/ml-07-roi.md` (go после пилота). ML-08 (слайд) — отдельно.


### Перезамер ML-01…ML-06 на расширенном эталоне (34 кейса, live 2026-12-22)

`make llm-eval` (ключ из `.env`, `qwen3:8b` в Ollama), 163 с:
- **local**: Senior 3.25, **гейт PASS** (слой1 3.00, слой2 3.50), traps 88%, noise 50%,
  macro-F1 0.824, p95 107 мс.
- **local+qwen**: Senior 2.88, гейт FAIL (слой2 2.00 — детерминизм 0 + p95 17.4 с), noise 100%,
  macro-F1 0.942.
- **PlusVibe**: Middle 1.88, гейт FAIL (слой1 1.75, приватность 0), intent 62%,
  objection 57%, traps 50%.
Слайд `why-not-ai-16x9.png` обновлён (колонка local+qwen, 34 кейса). live-тест расцеплен
от ключа (`QA_EVAL_LIVE=1`, local/local+qwen без PlusVibe; PlusVibe — при ключе).

## 2026-12-22 — UX-32: «Доступы» скрыты от клиентских ролей (только менеджер платформы)

**Контекст.** Фидбек по прототипу (демо под ролью руководителя): «Есть доступ, который
можно посмотреть… для этого типа роли нормально его показывать. Вообще, надо его,
конечно, скрывать». Вкладка «Доступы» (RBAC-матрица и журнал доступа) — внутренний
инструмент платформы; клиентским ролям её показывать не нужно.

**Доработки.**
- `src/auth/permissions.ts`: у `director` и `breeder` убраны `SECTIONS.ACCESS` и `SECTIONS.AUDIT`;
  «Доступы» остаются только у `platform-manager`.
- `src/ui/journey.ts`: без изменений — вкладка «Доступы» гейтится секциями ACCESS/AUDIT
  и исчезает из навигации автоматически (`visibleTabs`).
- `docs/reqs.md §19`: строки access/audit → только `platform-manager` + пояснение.
- `ux-snapshot.config.json`: `role_tabs` director → `["journal"]`, breeder → `[]`.
- `scripts/ux-screenshots.py`: скриншот «Доступы» снимается под менеджером платформы.
- Тесты: `permissions.test.ts` (director — все секции, кроме «Доступов»; breeder ACCESS=false;
  platform-manager ACCESS/AUDIT=true; отдельный тест «Доступы — только менеджеру»),
  `journey.test.ts` (вкладки director/breeder без access).

**Верификация.** yarn type-check OK; yarn vitest run — 43 файла / 256 тестов passed;
yarn build OK.

**Задачи.** UX-32 → review.

## 2026-12-22 — UX-28: кнопка ассистента — глобальная плавающая (правый нижний угол)

**Контекст.** Фидбек по демо: «Мне пока не очень нравится, как сделана вот эта вот кнопка.
Я бы ее вынес бы сюда» — кнопка «Ассистент» тонула в шапке среди служебных элементов.

**Доработки.**
- `src/ui/AssistantLauncher.tsx` (новый): кнопка `.assistant-fab` с `aria-expanded` (открыто ли окно).
- `src/App.tsx`: кнопка убрана из шапки; `AssistantLauncher` рендерится вне `<main>` при
  `canAssistant` (director/breeder); подсказка шага «Намерение» больше не говорит «в шапке».
- `src/ui/styles.css`: `.assistant-fab` — fixed right/bottom 16px, z-index 19 (ниже окна
  `.assistant-overlay` — 20); `.app` нижний отступ 64→96px (в мобильном 48→96px), чтобы
  кнопка не перекрывала контент.
- `src/ui/AssistantWindow.tsx`: docstring обновлён.
- Тест: `src/ui/assistantLauncher.test.tsx` — `.assistant-fab`, `aria-expanded` false/true.

**Верификация.** yarn type-check OK; yarn vitest run — 44 файла / 257 тестов passed;
yarn build OK.

**Задачи.** UX-28 → review.

## 2026-12-22 — ML-09: тип запроса ассистента — эскалация на in-browser zero-shot

**Контекст.** Фидбек по демо: «модель классификации… это я не подключил» — zero-shot
(transformers.js, `public/models/intent/`) использовался только для возражений
(`classifyObjectionEscalated`); тип запроса ассистента (`classifyMessage`) был на
T0-эвристиках без эскалации.

**Доработки.**
- `src/ml/assistant.ts`: `MESSAGE_INTENT_LABELS` (закрытый набор фраз: намерение /
  толкование / помощь), `classifyMessageEscalated` (T0 → zero-shot при fallback →
  порог `MIN_MODEL_SCORE` + абстенция `ABSTAIN_LABEL` → T0-fallback),
  `respondWithModel` (async-ветка; `respond` = T0, общий dispatcher `replyForMessageIntent`).
- `src/ui/AssistantChat.tsx`: `send` → `respondWithModel(text, context, getZeroShotPipeline())`
  (модель загружена — эскалация; не загружена — T0).
- Тесты: `assistant.test.ts` (+5): T0 не вызывает модель; fallback → модель → intent;
  null → T0-fallback; низкая уверенность → T0; respondWithModel.

**Верификация.** yarn type-check OK; yarn vitest run — 44 файла / 262 теста passed;
yarn build OK; node scripts/ml-smoke.mjs — 4/4 golden.

**Задачи.** ML-09 → review.

## 2026-12-22 — UX-29: намерение агронома — явный ввод в интерфейсе «Подбора»

**Контекст.** Фидбек по демо: «Есть ещё вторая ветка — это подбор. Там агроном через ассистент
указывает своё намерение. Надо ставить намерение агронома и здесь в интерфейсе». Шаг
«Намерение агронома» показывал лишь подсказку «нажмите Ассистент».

**Доработки.**
- `src/ui/intentForm.ts` (новый): `resolveIntentInput(text, profile, pipeline)` — тот же
  контракт, что у ассистента (`respondWithModel` → тип запроса + `matchIntention` →
  `evaluateDirection` при полной паре признак×регион); второго парсера нет.
- `src/ui/IntentForm.tsx` (новый): форма — поле `aria-label="Намерение агронома"` + кнопка
  «Разобрать намерение»; вывод ответа (`aria-live`) и `DirectionCard` при полной паре.
- `src/App.tsx`: на шаге `intent` вместо панели-подсказки — `<IntentForm profile={profile} />`
  под `RequireSection ASSISTANT`.
- `src/ui/styles.css`: `.intent-form__reply`.
- Тесты: `src/ui/intentForm.test.tsx` (4) — форма; результат совпадает с `replyForIntent`
  (T006 × ЮГ, конфликт, карточка); неполное намерение — без карточки; fallback T0.

**Верификация.** yarn type-check OK; yarn vitest run — 45 файлов / 266 тестов passed;
yarn build OK.

**Задачи.** UX-29 → review.

## 2026-12-22 — RS-1: маломощные центры — только выполнимые эксперименты

**Контекст.** У селекционного центра с дефицитом делянок (Сибирь-Агро, 120 свободных,
минимум 200 у T011) «Подбор» по умолчанию показывал стену из 22 карточек «Отложено» с
условием возврата — ни одного выполнимого. RS-1 меняет дефолт: показываем только
выполнимые (влезающие в мощности), а невыполнимые помечаем причиной «не имеет смысла»
и скрываем из списка по умолчанию.

**Декомпозиция (TaskHub, RICE).** RS-1 (35) → RS-1.1 движок (180), RS-1.2 UI (120),
RS-1.3 тесты с метриками (120), RS-1.4 документация (90).

**Доработки.**
- `src/engine/ranking.ts`: причина `defer` → «не имеет смысла: не влезает в мощности
  (нужно X делянок, свободно Y)»; `capacity.deficit` сохранён (G2).
- `src/engine/scenarios.ts`: `infeasibleReason(evaluation)` (причина «не имеет смысла»
  для `defer`, иначе `null`); `finalLabel`/`recommendationLabel` для `defer` → «не имеет смысла».
- `src/engine/reason.ts`: `decisionReason` ветка `defer` → «Не имеет смысла: … не влезает
  в мощности (нужно X, свободно Y, дефицит N)».
- `src/ui/discoverFilters.ts`: `defaultDiscoverFilters(hasCapacityDeficit)` — при дефиците
  статус-фильтр `recommend` (выполнимые).
- `src/ui/DiscoverView.tsx`: дефолтный фильтр выполнимых; статус-опция `defer` →
  «Не имеет смысла»; empty-state с числом (мин. потребность при свободных).
- `src/ui/DirectionCard.tsx`: `STATUS_LABEL.defer` → «Не имеет смысла».

**Метрики / жёсткие гейты (TDD).**
- G1: 100% `defer` несут причину «не имеет смысла»; G2: `capacity.deficit = нужно − свободно`;
  G3: дефолт-фильтр при дефиците отдаёт только `recommend`; G4: регресса M1/M2 нет.
- M1: `recommended` 0 у Сибири / >0 у АгроГен; M2: min 200 > 120; M4: числа причины совпадают
  с `capacity`; M5: `filterDirections(defaultDiscoverFilters(true))` ⇒ все `recommend`.
- Тесты: `scenarios.test.ts` (+7), `reason.test.ts` (defer), `discoverFilters.test.ts` (+3),
  `discoverView.test.tsx` (новый, empty-state).

**Верификация.** yarn type-check OK; yarn vitest run — 45 файлов (+1 skip) / 276 тестов passed;
yarn build OK (node 24.22.0). Красные до имплементации: 9 падений в 4 файлах.

**Правки по метрикам.** (1) пустой «Подбор» Сибири объяснён числом, а не пустотой;
(2) дефицит не теряется (журнал/`returnCondition`); (3) RS-2 (корректировка числа делянок)
становится блокером пользы малого клиента — поднять приоритет.

**Задачи.** RS-1 + RS-1.1…RS-1.4 → review.

## 2026-12-22 — ML-12: модель в браузере — allowLocalModels + веса со статикой

**Контекст.** При нажатии «Загрузить ML-модель» — ошибка transformers.js: «both
local and remote models are disabled. Fix by setting env.allowLocalModels or
env.allowRemoteModels to true». `client.ts` ставил `allowRemoteModels=false`, но не
`allowLocalModels=true`; плюс `deploy.yml` не звал `ml-fetch` → веса не попадали в
`dist/` и не выкладывались со статикой (как в thefeelingsdiary).

**Доработки.**
- `src/ml/client.ts`: `env.allowLocalModels = true`, `allowRemoteModels = false`,
  `localModelPath = ${BASE_URL}models/`, `useBrowserCache = true`;
  `pipeline(..., { dtype:'q8', local_files_only:true })`.
- `.github/workflows/deploy.yml`: шаг `make ml-fetch` до `yarn build` → Vite копирует
  `public/models/` в `dist/models/` (веса едут со статикой).
- Тесты: `client.test.ts` (+1, mock transformers: флаги и аргументы pipeline);
  `deployModel.test.ts` (новый: deploy.yml зовёт ml-fetch до сборки).

**Верификация.** yarn type-check OK; yarn vitest run — 49 файлов / 290 тестов passed;
yarn build OK.

**Риск.** mDeBERTa q8 ~338 МБ на GitHub Pages (лимит файла/сайта). При отказе — сменить
модель на лёгкую.

**Задачи.** ML-12 → review.

## 2026-12-22 — UX-30: граф кнопок ассистента, FSM и дедупликация

**Контекст.** Кнопки ассистента задваивались: на шаге «Намерение» инлайн-форма (UX-29)
+ окно ассистента в режиме intent; подсказки чата дублировались; при смене контекста
окно сохраняло старую карточку/историю; входы не были перечислены как единый граф.

**Доработки.**
- `src/ui/assistantActions.ts` (новый): `assistantEntryPoints(state)` — массив входов с
  дедупом по id (шаг intent → только `intent-inline`; иначе → только `assistant-fab`;
  роль без ASSISTANT → []); `uniqueButtons` — дедуп подсказок.
- `src/ui/assistantState.ts` (новый): FSM `closed | open{mode, contextKey}`, reducer
  toggle/close/context; `assistantContextKey`.
- `src/App.tsx`: `useReducer(assistantReducer)` вместо boolean; `assistantEntryPoints`
  для FAB/окна (на шаге intent FAB/окно скрыты и закрываются); `AssistantWindow
  key={contextKey}` (сброс matched/истории при смене контекста); закрытие при смене
  пользователя/роли.
- `src/ui/AssistantChat.tsx`: подсказки/предложения через `uniqueButtons` (нет
  одинаковых кнопок, дедуп между рядами).
- Тесты: `assistantActions.test.ts` (матрица состояний, G1), `assistantState.test.ts`
  (переходы FSM).

**Метрики.** G1: ≤1 вход намерения в любом состоянии; ровно 1 вход для ролей с
ASSISTANT; дедуп подсказок; сброс состояния по смене контекста.

**Верификация.** yarn type-check OK; yarn vitest run — 49 файлов / 290 тестов passed;
yarn build OK.

**Задачи.** UX-30 + UX-30.1…UX-30.4 → review.

## 2026-12-22 — RS-2: корректировка числа делянок (исследование, ADR-7)

**Контекст.** После RS-1 «Подбор» малого центра (Сибирь-Агро, 120 свободных) пуст:
минимум T011=200, дефицит 80. Гипотеза: делянок не хватает «чуть-чуть» — можно ли
скорректировать требуемое число делянок?

**Вывод.** Пересборка портфеля/приоритеты/отказы не помогают (портфель Сибири пуст,
200 > 120). Снижение возможно как конструируемое допущение для моногенных/олигогенных
признаков с известными маркерами (маркер-опосредованная преселекция); для
полигенных/без маркеров снижения нет.

**Формула.** `adjusted = max(50, round(base × k))`, `k = clamp(h²−0.4, 0.25, 1)`
(моногенный) / `clamp(h²−0.2, 0.5, 1)` (олигогенный) при `markersKnown`, иначе `1`.

**Пример 110→120.** T011 (моногенный, h²=0.95): 200 → ×0.55 = 110 ≤ 120 → влезает.
T020 (олигогенный, h²=0.9): 210 → ×0.7 = 147 > 120 → нет.

**Доработки.**
- `src/engine/plotAdjustment.ts` (новый): `plotReductionFactor`, `adjustPlots`,
  `MIN_ADJUSTED_PLOTS=50`.
- `src/engine/plotAdjustment.test.ts` (новый): 4 теста (110→120, 147, factor=1, порог).
- `docs/rs-2-plot-adjustment.md` (новый): ADR-исследование; ADR-7 в `docs/reqs.md §16`.

**Верификация.** yarn type-check OK; yarn vitest run — 49 файлов / 290 тестов passed;
yarn build OK.

**Задачи.** RS-2 + RS-2.1, RS-2.2 → review.
