# Сравнение: local ML vs local+qwen vs PlusVibe (LLM)

> Snapshot 2026-12-22 (перезамер на расширенном эталоне). Эталон
> `src/ml/__fixtures__/qa-golden.json` — 34 кейса (intent-normal 13 · objection-normal 7 ·
> trap 8 · noise 6).
> - **local** — T0-правила + in-browser zero-shot (`MoritzLaurer/mDeBERTa-v3-base-mnli-xnli`,
>   q8) с классом абстенции «не классифицировано» (ML-01).
> - **local+qwen** — то же + локальный гибрид `qwen3:8b` (Ollama, loopback): `think:false` →
>   reasoning на трудных (ML-02), эскалация намерения (ML-04).
> - **PlusVibe** — `deepseek-v4-flash-0731:free` через OpenAI-совместимый агрегатор
>   (temperature 0, `reasoning_effort=none`).
> Методика — адаптация mock DS №1: два слоя 0–4, пороги грейда, гейт «Senior = прод».

| Метрика | local (T0 + zero-shot) | local (T0 + zero-shot + qwen reasoning) | PlusVibe (deepseek-v4-flash-0731:free) |
|---|---:|---:|---:|
| Слой1 качество | 3.00 | 3.75 | 1.75 |
| Слой2 операции | 3.50 | 2.00 | 2.00 |
| Итог (0–4) | 3.25 | 2.88 | 1.88 |
| Грейд | Senior | Senior | Middle |
| Гейт «Senior = прод» | PASS | FAIL | FAIL |
| intent acc | 100% | 100% | 62% |
| objection acc | 100% | 100% | 57% |
| traps acc | 88% | 88% | 50% |
| noise acc | 50% | 100% | 100% |
| objection macro-F1 | 0.824 | 0.942 | 0.713 |
| p95 латентность, мс | 107.4 | 17401.5 | 1910.8 |
| стоимость | local-free | local-free | hosted-free |

## Гейты

- **local (T0 + zero-shot)**: гейт пройден (слой1 3.00, слой2 3.50, детерминизм 4).
- **local (T0 + zero-shot + qwen reasoning)**: не пройден — слой2 2.00 < 3.0;
  детерминизм 0 < 4 (reasoning qwen3 нестабилен между прогонами).
- **PlusVibe**: не пройден — слой1 1.75 < 3.0; слой2 2.00 < 3.0; P0 basics (намерение) 1 < 3;
  P0 econ (возражение) 1 < 3; приватность 0 < 4 (данные покидают контур).

## Промахи (id)

- **local**: noise-03, noise-04, trap-07, noise-06
- **local+qwen**: trap-06
- **PlusVibe**: intent-01, intent-07, obj-01, trap-01, trap-02, intent-11, intent-12,
  intent-13, obj-06, obj-07, trap-07, trap-08

## Что изменилось после ML-01…ML-06 (vs срез 26 кейсов)

- **local впервые прошёл гейт** (слой1 2.75 → 3.00): ML-03 (лексикон) поднял traps 83% → 88%
  (trap-01 «повалило ветром» теперь ловится T0).
- **local+qwen**: слой1 3.50 → 3.75 (ML-01/04), но слой2 3.00 → 2.00 — детерминизм 0
  (qwen3 reasoning нестабилен) + p95 17.4 с. Гейт FAIL.
- **noise у local всё ещё 50%** (3/6): класс абстенции zero-shot не сработал на
  noise-03/04/06; qwen reasoning чинит (100%).
- **PlusVibe просел** на 34 кейсах: intent 62%, objection 57%, traps 50%, Middle 1.88.
