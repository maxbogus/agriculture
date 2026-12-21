/**
 * Сравнение двух реализаций ассистента на эталоне (`qa-golden.json`) по
 * методике mock DS №1: два слоя 0–4 (качество + операционные), грейд, гейт.
 */
import { p95 } from '@/engine/timing';
import type { ChatBackend, IntentAnswer, ObjectionAnswer } from './backend';
import {
  LAYER1_COMPETENCIES,
  LAYER2_COMPETENCIES,
  accuracyScore,
  clamp04,
  costScore,
  gradeOf,
  latencyScore,
  layerScore,
  seniorGate,
  totalScore,
} from './rubric';
import type { CostTier, GateResult, Grade, Score04 } from './rubric';
import { confusionMatrix, macroF1 } from './metrics';
import type { ClassPair } from './metrics';

export type ItemBucket = 'intent-normal' | 'objection-normal' | 'trap' | 'noise';
export type ItemTask = 'intent' | 'objection';

export interface IntentExpected {
  traitId: string | null;
  regionCode?: string | null;
  conflict?: boolean;
  ambiguous?: boolean;
}

export interface ObjectionExpected {
  type: string;
}

export interface QaItem {
  id: string;
  task: ItemTask;
  bucket: ItemBucket;
  text: string;
  expected: IntentExpected | ObjectionExpected;
}

export interface GradedItem {
  id: string;
  task: ItemTask;
  bucket: ItemBucket;
  correct: boolean;
  answered: boolean;
  latencyMs: number;
  answer: IntentAnswer | ObjectionAnswer;
}

export interface TaskStats {
  total: number;
  correct: number;
  accuracy: number | null;
}

export interface OperationalInput {
  latencyP95Ms: number;
  costTier: CostTier;
  determinism: number;
  privacy: number;
}

export interface BackendReport {
  backendId: string;
  label: string;
  layer1: number;
  layer2: number;
  total: number;
  grade: Grade;
  gate: GateResult;
  competencies: {
    intent: Score04;
    objection: Score04;
    traps: Score04;
    abstain: Score04;
    latency: Score04;
    cost: Score04;
    determinism: Score04;
    privacy: Score04;
  };
  stats: {
    intent: TaskStats;
    objection: TaskStats;
    trap: TaskStats;
    noise: TaskStats;
  };
  latencyP95Ms: number;
  costTier: CostTier;
  items: GradedItem[];
  metrics?: {
    objectionMacroF1: number | null;
    objectionConfusion: { classes: string[]; matrix: number[][] };
  };
}

function now(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

export function gradeIntentItem(expected: IntentExpected, answer: IntentAnswer): boolean {
  if (answer.traitId !== expected.traitId) return false;
  if ('regionCode' in expected && answer.regionCode !== expected.regionCode) return false;
  if ('conflict' in expected && answer.conflict !== expected.conflict) return false;
  if ('ambiguous' in expected && answer.ambiguous !== expected.ambiguous) return false;
  return true;
}

export function gradeObjectionItem(expected: ObjectionExpected, answer: ObjectionAnswer): boolean {
  return answer.type === expected.type;
}

/** Прогнать один бэкенд по эталону, замерив латентность каждого ответа. */
export async function runBackend(
  backend: ChatBackend,
  dataset: readonly QaItem[],
): Promise<GradedItem[]> {
  const items: GradedItem[] = [];
  for (const item of dataset) {
    const start = now();
    if (item.task === 'intent') {
      const answer = await backend.classifyIntent(item.text);
      const correct = gradeIntentItem(item.expected as IntentExpected, answer);
      items.push({
        id: item.id,
        task: 'intent',
        bucket: item.bucket,
        correct,
        answered: answer.traitId !== null || answer.ambiguous,
        latencyMs: Math.round((now() - start) * 100) / 100,
        answer,
      });
    } else {
      const answer = await backend.classifyObjection(item.text);
      const correct = gradeObjectionItem(item.expected as ObjectionExpected, answer);
      items.push({
        id: item.id,
        task: 'objection',
        bucket: item.bucket,
        correct,
        answered: answer.type !== 'не классифицировано',
        latencyMs: Math.round((now() - start) * 100) / 100,
        answer,
      });
    }
  }
  return items;
}
function statsFor(items: GradedItem[], bucket: ItemBucket): TaskStats {
  const subset = items.filter((item) => item.bucket === bucket);
  const correct = subset.filter((item) => item.correct).length;
  return {
    total: subset.length,
    correct,
    accuracy: subset.length === 0 ? null : Math.round((correct / subset.length) * 100) / 100,
  };
}

/** Собрать отчёт бэкенда из результатов прогона и операционных замеров. */
export function buildReport(
  backend: Pick<ChatBackend, 'id' | 'label'>,
  items: GradedItem[],
  operational: OperationalInput,
): BackendReport {
  const stats = {
    intent: statsFor(items, 'intent-normal'),
    objection: statsFor(items, 'objection-normal'),
    trap: statsFor(items, 'trap'),
    noise: statsFor(items, 'noise'),
  };

  const layer1Scores = {
    intent: accuracyScore(stats.intent.accuracy),
    objection: accuracyScore(stats.objection.accuracy),
    traps: accuracyScore(stats.trap.accuracy),
    abstain: accuracyScore(stats.noise.accuracy),
  };
  const measuredP95 = p95(items.map((item) => item.latencyMs));
  const latencyP95Ms = operational.latencyP95Ms > 0 ? operational.latencyP95Ms : measuredP95;
  const layer2Scores = {
    latency: latencyScore(latencyP95Ms),
    cost: costScore(operational.costTier),
    determinism: clamp04(operational.determinism),
    privacy: clamp04(operational.privacy),
  };

  const layer1 = layerScore(layer1Scores, LAYER1_COMPETENCIES);
  const layer2 = layerScore(layer2Scores, LAYER2_COMPETENCIES);
  const total = totalScore(layer1, layer2);
  const gate = seniorGate({
    layer1,
    layer2,
    intent: layer1Scores.intent,
    objection: layer1Scores.objection,
    privacy: layer2Scores.privacy,
    determinism: layer2Scores.determinism,
  });

  return {
    backendId: backend.id,
    label: backend.label,
    layer1,
    layer2,
    total,
    grade: gradeOf(total),
    gate,
    competencies: {
      intent: layer1Scores.intent,
      objection: layer1Scores.objection,
      traps: layer1Scores.traps,
      abstain: layer1Scores.abstain,
      latency: layer2Scores.latency,
      cost: layer2Scores.cost,
      determinism: layer2Scores.determinism,
      privacy: layer2Scores.privacy,
    },
    stats,
    latencyP95Ms: Math.round(latencyP95Ms * 100) / 100,
    costTier: operational.costTier,
    items,
  };
}

/** Прогнать бэкенд и сразу собрать отчёт. */
export async function evaluateBackend(
  backend: ChatBackend,
  dataset: readonly QaItem[],
  operational: OperationalInput,
): Promise<BackendReport> {
  const items = await runBackend(backend, dataset);
  const report = buildReport(backend, items, operational);
  report.metrics = computeObjectionMetrics(dataset, items);
  return report;
}

/** Macro-F1 и confusion по возражениям (actual = expected.type, predicted = answer.type). */
export function computeObjectionMetrics(
  dataset: readonly QaItem[],
  items: readonly GradedItem[],
): { objectionMacroF1: number | null; objectionConfusion: { classes: string[]; matrix: number[][] } } {
  const byId = new Map(items.map((item) => [item.id, item]));
  const pairs: ClassPair[] = [];
  for (const item of dataset) {
    if (item.task !== 'objection') continue;
    const graded = byId.get(item.id);
    if (!graded) continue;
    pairs.push({
      actual: (item.expected as ObjectionExpected).type,
      predicted: (graded.answer as ObjectionAnswer).type,
    });
  }
  const confusion = confusionMatrix(pairs);
  return { objectionMacroF1: macroF1(confusion), objectionConfusion: confusion };
}

function pct(value: number | null): string {
  return value === null ? '—' : `${(value * 100).toFixed(0)}%`;
}

/** Markdown-таблица сравнения бэкендов (в стиле docs/METRICS.md). */
export function renderCompareReport(reports: readonly BackendReport[]): string {
  const lines: string[] = [];
  lines.push('# Сравнение реализаций ассистента (эталон qa-golden)');
  lines.push('');
  lines.push(`| Метрика | ${reports.map((r) => r.label).join(' | ')} |`);
  lines.push(`|---|${reports.map(() => '---:').join('|')}|`);
  const rows: Array<[string, (r: BackendReport) => string]> = [
    ['Слой1 качество', (r) => r.layer1.toFixed(2)],
    ['Слой2 операции', (r) => r.layer2.toFixed(2)],
    ['Итог (0–4)', (r) => r.total.toFixed(2)],
    ['Грейд', (r) => r.grade],
    ['Гейт «Senior = прод»', (r) => (r.gate.passed ? 'PASS' : 'FAIL')],
    ['intent acc', (r) => pct(r.stats.intent.accuracy)],
    ['objection acc', (r) => pct(r.stats.objection.accuracy)],
    ['traps acc', (r) => pct(r.stats.trap.accuracy)],
    ['noise acc', (r) => pct(r.stats.noise.accuracy)],
    ['objection macro-F1', (r) => (r.metrics?.objectionMacroF1 != null ? r.metrics.objectionMacroF1.toFixed(3) : '—')],
    ['p95 латентность, мс', (r) => r.latencyP95Ms.toFixed(1)],
    ['стоимость', (r) => r.costTier],
  ];
  for (const [label, cell] of rows) {
    lines.push(`| ${label} | ${reports.map((r) => cell(r)).join(' | ')} |`);
  }
  lines.push('');
  lines.push('## Гейты');
  lines.push('');
  for (const report of reports) {
    const verdict = report.gate.passed
      ? 'гейт пройден'
      : `гейт не пройден: ${report.gate.reasons.join('; ')}`;
    lines.push(`- **${report.label}**: ${verdict}`);
  }
  lines.push('');
  lines.push('## Промахи (id)');
  lines.push('');
  for (const report of reports) {
    const wrong = report.items.filter((item) => !item.correct).map((item) => item.id);
    lines.push(`- **${report.label}**: ${wrong.length === 0 ? '—' : wrong.join(', ')}`);
  }
  return lines.join('\n') + '\n';
}
