# Доноры

Прототип собран с опорой на существующие проекты (правило `12-donor-first-delivery`).

| Донор | Лицензия | Что взято | Что не взято |
|---|---|---|---|
| `thefeelingsdiary` | MIT | Архитектурный паттерн in-browser ML: `@huggingface/transformers`, compute-лестница WebGPU → WASM → правила, T0-правила как продукт, local-first IndexedDB, `models.manifest.json` (веса не в git), vitest-структура | PWA/service-worker, TipTap, бэкапы, реальные веса модели |
| `landings/lab_landing` | proprietary (без явной лицензии) | Паттерн статического хостинга под подпутём, локальные шрифты без CDN, подход к `base` | Код не копировался (Astro/Leaflet не нужны) |

Риск: низкий — код доноров не копировался целиком, взяты подходы; для `thefeelingsdiary`
сохранена совместимость с MIT (атрибуция в этом файле).
