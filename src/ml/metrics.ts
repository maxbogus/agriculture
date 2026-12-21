/**
 * Метрики качества классификации возражений (macro-F1, confusion) и калибровка
 * порогов эскалации zero-shot (ML-05). Чистые функции — без сети и состояния;
 * используются в офлайн-замерах и при подборе `ESCALATE_SCORE` / `ESCALATE_MARGIN`.
 */

export interface ClassPair {
  actual: string;
  predicted: string;
}

export interface ConfusionMatrix {
  classes: string[];
  /** matrix[actual][predicted] — число примеров. */
  matrix: number[][];
}

/** Confusion-матрица по списку (actual, predicted); классы — отсортированный союз. */
export function confusionMatrix(pairs: readonly ClassPair[]): ConfusionMatrix {
  const classes = [...new Set(pairs.flatMap((pair) => [pair.actual, pair.predicted]))].sort();
  const index = new Map(classes.map((name, i) => [name, i]));
  const matrix: number[][] = classes.map(() => classes.map(() => 0));
  for (const pair of pairs) {
    const actual = index.get(pair.actual);
    const predicted = index.get(pair.predicted);
    const row = actual === undefined ? undefined : matrix[actual];
    if (actual === undefined || predicted === undefined || row === undefined) continue;
    row[predicted] = (row[predicted] ?? 0) + 1;
  }
  return { classes, matrix };
}

export interface PerClassMetrics {
  precision: number | null;
  recall: number | null;
  f1: number | null;
}

/** Precision / recall / F1 по каждому классу матрицы. Пустая строка/столбец → null. */
export function perClassMetrics(cm: ConfusionMatrix): Record<string, PerClassMetrics> {
  const result: Record<string, PerClassMetrics> = {};
  const n = cm.classes.length;
  for (let i = 0; i < n; i += 1) {
    const name = cm.classes[i] ?? '';
    const tp = cm.matrix[i]?.[i] ?? 0;
    const actualSum = cm.matrix[i]?.reduce((sum, value) => sum + value, 0) ?? 0;
    const predictedSum = cm.matrix.reduce((sum, row) => sum + (row[i] ?? 0), 0);
    const precision = predictedSum === 0 ? null : tp / predictedSum;
    const recall = actualSum === 0 ? null : tp / actualSum;
    const f1 =
      precision === null || recall === null || precision + recall === 0
        ? null
        : (2 * precision * recall) / (precision + recall);
    result[name] = { precision, recall, f1 };
  }
  return result;
}

/** Macro-F1 — среднее F1 по классам с непустым F1; пусто → null. */
export function macroF1(cm: ConfusionMatrix): number | null {
  const perClass = perClassMetrics(cm);
  const f1s = Object.values(perClass)
    .map((item) => item.f1)
    .filter((value): value is number => value !== null);
  if (f1s.length === 0) return null;
  return Math.round((f1s.reduce((sum, value) => sum + value, 0) / f1s.length) * 1000) / 1000;
}

export interface ZeroShotRow {
  /** Топ-метка zero-shot (конкретный тип или «не классифицировано»). */
  topLabel: string;
  /** Уверенность топ-метки (0–1). */
  topScore: number;
  /** Отрыв от второй метки (0–1). */
  margin: number;
  /** Эталонная метка. */
  actual: string;
}

/**
 * Решение по порогам: принять топ-метку, если это конкретный тип и уверенность
 * выше `scoreThreshold` с отрывом ≥ `marginThreshold`; иначе — абстенция.
 */
export function decideThreshold(
  row: ZeroShotRow,
  scoreThreshold: number,
  marginThreshold: number,
): string {
  if (
    row.topLabel !== 'не классифицировано' &&
    row.topScore >= scoreThreshold &&
    row.margin >= marginThreshold
  ) {
    return row.topLabel;
  }
  return 'не классифицировано';
}

export interface ThresholdGrid {
  score: number[];
  margin: number[];
}

export interface CalibrationPoint {
  score: number;
  margin: number;
  macroF1: number;
}

/** Сетка порогов → macro-F1 (по убыванию). Для подбора порогов эскалации zero-shot. */
export function calibrateThresholds(
  rows: readonly ZeroShotRow[],
  grid: ThresholdGrid,
): CalibrationPoint[] {
  const points: CalibrationPoint[] = [];
  for (const score of grid.score) {
    for (const margin of grid.margin) {
      const pairs: ClassPair[] = rows.map((row) => ({
        actual: row.actual,
        predicted: decideThreshold(row, score, margin),
      }));
      const f1 = macroF1(confusionMatrix(pairs));
      if (f1 !== null) points.push({ score, margin, macroF1: f1 });
    }
  }
  return points.sort((a, b) => b.macroF1 - a.macroF1 || a.score - b.score || a.margin - b.margin);
}
