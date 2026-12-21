#!/usr/bin/env node
/**
 * Smoke: прогон zero-shot модели (локальные веса из public/models/intent) на
 * примерах возражений, которые T0-правила НЕ распознают (golden-набор).
 * Показывает, что модель срабатывает там, где правила промахнулись.
 *
 * Запуск: `make ml-fetch && make ml-smoke`.
 */
import { join } from 'node:path';
import { env, pipeline } from '@huggingface/transformers';

env.allowRemoteModels = false;
env.localModelPath = join(process.cwd(), 'public', 'models');

const LABELS = [
  'локальный факт вне данных',
  'переопределение цели',
  'оспаривание данных',
  'ресурсное ограничение',
];
const TEMPLATE = 'Это пример: {}.';

// Все фразы ниже НЕ покрываются T0-правилами (проверено по списку hints в rules.ts).
const EXAMPLES = [
  { text: 'У нас на опытной площадке фитофтора уже появлялась', expected: 'локальный факт вне данных' },
  { text: 'На нашей опытной станции эта болезнь уже встречалась', expected: 'локальный факт вне данных' },
  { text: 'Данные по осадкам выглядят сомнительно', expected: 'оспаривание данных' },
  { text: 'Главное — уборка до суховеев, а не потенциал', expected: 'переопределение цели' },
];

async function main() {
  console.log('Загрузка zero-shot-classification (alias intent)…');
  const pipe = await pipeline('zero-shot-classification', 'intent', { dtype: 'q8' });
  for (const { text, expected } of EXAMPLES) {
    const output = await pipe(text, LABELS, {
      multi_label: true,
      hypothesis_template: TEMPLATE,
    });
    const top = output.labels
      .slice(0, 2)
      .map((label, index) => `${(output.scores[index] ?? 0).toFixed(2)} ${label}`);
    const ok = output.labels[0] === expected ? '✓' : '✗';
    console.log(`\n${ok} «${text}»\n  ${top.join('\n  ')}`);
  }
}

main().catch((error) => {
  console.error(`Smoke не прошёл: ${error.message}`);
  console.error('Сначала выполните `make ml-fetch` (нужны локальные веса в public/models/intent).');
  process.exit(1);
});
