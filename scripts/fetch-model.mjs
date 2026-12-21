#!/usr/bin/env node
/**
 * Скачивает ONNX-веса zero-shot модели (возражение → тип) в public/models/intent/.
 *
 * Веса в git не хранятся (см. .gitignore: models/, *.onnx). Запуск: `make ml-fetch`.
 * Источник — публичный репозиторий на Hugging Face (лицензия MIT, см. models.manifest.json).
 */
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const REPO = 'MoritzLaurer/mDeBERTa-v3-base-mnli-xnli';
const ALIAS = 'intent';
const OUT_ROOT = join(process.cwd(), 'public', 'models', ALIAS);
const FILES = [
  'config.json',
  'tokenizer.json',
  'tokenizer_config.json',
  'special_tokens_map.json',
  'added_tokens.json',
  'spm.model',
  'onnx/model_quantized.onnx',
];

async function existsNonEmpty(filePath) {
  try {
    const info = await stat(filePath);
    return info.size > 0;
  } catch {
    return false;
  }
}

async function download(file) {
  const target = join(OUT_ROOT, file);
  if (await existsNonEmpty(target)) {
    console.log(`  = ${file} (уже есть)`);
    return;
  }
  const url = `https://huggingface.co/${REPO}/resolve/main/${file}`;
  const response = await fetch(url, { redirect: 'follow' });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} для ${file}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, buffer);
  console.log(`  + ${file} (${(buffer.length / 1e6).toFixed(1)} МБ)`);
}

async function main() {
  console.log(`Модель ${REPO} → public/models/${ALIAS}/`);
  for (const file of FILES) {
    await download(file);
  }
  console.log(
    'Готово. Запустите `yarn dev`, войдите как руководитель и нажмите «Загрузить ML-модель в браузере».',
  );
}

main().catch((error) => {
  console.error(`Ошибка загрузки модели: ${error.message}`);
  process.exit(1);
});
