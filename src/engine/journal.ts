/** Слой 5 — журнал: решения, позиции, возражения, снапшот (append-only). */
import { CATALOG, EFFECTS } from './data';
import type { DirectionEvaluation } from './ranking';
import type { ClientProfile } from './types';

export type PositionStatus = 'включён' | 'отложен' | 'отклонён' | 'в работе';

export interface PositionRecord {
  traitId: string;
  regionCode: string;
  status: PositionStatus;
  reason: string;
  effect: number | null;
  interpretation: string;
  sourceRows: string[];
  /** Для отложенного: условие возврата в цифрах; иначе null. */
  returnCondition: string | null;
}

export interface ObjectionRecord {
  id: string;
  createdAt: string;
  text: string;
  type: string;
  override: string | null;
  author: string;
}

export interface DecisionRecord {
  id: string;
  createdAt: string;
  profileName: string;
  input: {
    regions: string[];
    freePlots: number;
    freeBudgetMln: number;
    planningHorizonYears: number;
    portfolioOrderIds: string[];
  };
  declaredCapacity: { required: number; free: number; fits: boolean; deficit: number };
  positions: PositionRecord[];
  objections: ObjectionRecord[];
  snapshot: string;
}

function djb2(input: string): string {
  let hash = 5381;
  for (let index = 0; index < input.length; index += 1) {
    hash = ((hash << 5) + hash + input.charCodeAt(index)) >>> 0;
  }
  return hash.toString(16);
}

/** Детерминированный токен снапшота данных (меняется при обновлении каталога). */
export function snapshotToken(): string {
  const payload = JSON.stringify({
    catalog: CATALOG.map((t) => `${t.traitId}:${t.heritability}:${t.plotsPerCycle}`),
    effects: EFFECTS.map((e) => `${e.traitId}:${e.regionCode}:${e.effect}:${e.interpretation}`),
  });
  return djb2(payload);
}

function statusToPosition(evaluation: DirectionEvaluation): PositionStatus {
  if (evaluation.inWork) return 'в работе';
  if (evaluation.status === 'recommend') return 'включён';
  if (evaluation.status === 'defer') return 'отложен';
  return 'отклонён';
}

export interface BuildDecisionParams {
  profile: ClientProfile;
  evaluations: DirectionEvaluation[];
  declaredCapacity: { required: number; free: number; fits: boolean; deficit: number };
  regions: string[];
  portfolioOrderIds?: string[];
  now?: string;
}

/** Стабильная подпись логического состояния решения (без времени) для авто-версий. */
export function decisionSignature(params: BuildDecisionParams): string {
  const positions = params.evaluations
    .map((e) => `${e.traitId}:${e.regionCode}:${e.status}:${e.effect ?? 'null'}`)
    .join('|');
  const payload = [
    params.profile.name,
    params.regions.join(','),
    (params.portfolioOrderIds ?? []).join(','),
    snapshotToken(),
    positions,
  ].join('#');
  return djb2(payload);
}

/** Собрать запись решения по оценкам направлений (снапшот фиксируется токеном). */
export function buildDecision(params: BuildDecisionParams): DecisionRecord {
  const now = params.now ?? new Date().toISOString();
  const positions: PositionRecord[] = params.evaluations.map((evaluation) => ({
    traitId: evaluation.traitId,
    regionCode: evaluation.regionCode,
    status: statusToPosition(evaluation),
    reason: evaluation.inWork
      ? `занято: ${evaluation.plotsPerCycle} делянок`
      : evaluation.reasons.length > 0
        ? evaluation.reasons.join('; ')
        : 'рекомендовано',
    effect: evaluation.effect,
    interpretation: evaluation.interpretation,
    sourceRows: [`02:${evaluation.traitId}:${evaluation.regionCode}`],
    returnCondition:
      evaluation.status === 'defer'
        ? `вернётся при высвобождении ${evaluation.capacity.deficit} делянок`
        : null,
  }));

  const snapshot = snapshotToken();
  const id = `dec-${decisionSignature(params)}`;

  return {
    id,
    createdAt: now,
    profileName: params.profile.name,
    input: {
      regions: params.regions,
      freePlots: params.profile.freePlots,
      freeBudgetMln: params.profile.freeCycleBudgetMln,
      planningHorizonYears: params.profile.planningHorizonYears,
      portfolioOrderIds: params.portfolioOrderIds ?? [],
    },
    declaredCapacity: params.declaredCapacity,
    positions,
    objections: [],
    snapshot,
  };
}

/** Решения, относящиеся к профилю компании (изоляция контуров, reqs.md §8). */
export function decisionsForProfile(
  records: DecisionRecord[],
  profileName: string,
): DecisionRecord[] {
  return records.filter((record) => record.profileName === profileName);
}

function section(title: string, lines: string[]): string[] {
  return [`## ${title}`, '', ...(lines.length > 0 ? lines : ['- —']), ''];
}

/** Экспорт протокола одним Markdown-документом (reqs.md §7). */
export function decisionToMarkdown(record: DecisionRecord): string {
  const included = record.positions.filter((p) => p.status === 'включён');
  const inWork = record.positions.filter((p) => p.status === 'в работе');
  const deferred = record.positions.filter((p) => p.status === 'отложен');
  const rejected = record.positions.filter((p) => p.status === 'отклонён');

  const lines: string[] = [];
  lines.push(`# Протокол планирования — ${record.profileName}`, '');
  lines.push(`- Дата: ${record.createdAt}`);
  lines.push(`- Снапшот данных: ${record.snapshot}`);
  lines.push(`- Свободно делянок: ${record.input.freePlots}`);
  lines.push(`- Свободный бюджет: ${record.input.freeBudgetMln} млн ₽`);
  lines.push(`- Горизонт: ${record.input.planningHorizonYears} лет`);
  lines.push(`- Регионы: ${record.input.regions.join(', ')}`, '');
  const cap = record.declaredCapacity;
  lines.push(
    `## Новые заявки`,
    '',
    `- Нужно делянок: ${cap.required}, свободно: ${cap.free}, ${
      cap.fits ? 'влезает' : `дефицит ${cap.deficit}`
    }`,
    '',
  );

  lines.push(
    ...section(
      'В работе (занято)',
      inWork.map((p) => `- ${p.traitId} × ${p.regionCode} — ${p.reason}`),
    ),
  );
  lines.push(
    ...section(
      'Включено',
      included.map((p) => `- ${p.traitId} × ${p.regionCode} — ${p.reason}`),
    ),
  );
  lines.push(
    ...section(
      'Отложено (условие возврата)',
      deferred.map(
        (p) =>
          `- ${p.traitId} × ${p.regionCode} — ${p.reason}${p.returnCondition ? `; ${p.returnCondition}` : ''}`,
      ),
    ),
  );
  lines.push(
    ...section(
      'Отклонено',
      rejected.map(
        (p) =>
          `- ${p.traitId} × ${p.regionCode} — ${p.reason} (эффект ${p.effect ?? '—'}, ${p.interpretation})`,
      ),
    ),
  );
  lines.push(
    ...section(
      'Возражения',
      record.objections.map((o) => `- [${o.type}] «${o.text}» → ${o.override ?? '—'} (${o.author})`),
    ),
  );
  return lines.join('\n');
}

/** Добавить возражение в журнал (возвращает новую запись, append-only). */
export function appendObjection(
  record: DecisionRecord,
  objection: Omit<ObjectionRecord, 'id' | 'createdAt'> & { createdAt?: string },
): DecisionRecord {
  const createdAt = objection.createdAt ?? new Date().toISOString();
  const entry: ObjectionRecord = {
    id: `obj-${djb2(`${record.id}|${objection.text}|${createdAt}`)}`,
    createdAt,
    text: objection.text,
    type: objection.type,
    override: objection.override,
    author: objection.author,
  };
  return { ...record, objections: [...record.objections, entry] };
}
