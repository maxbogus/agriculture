/** Слой 5 — журнал: решения, позиции, возражения, снапшот (append-only). */
import { CATALOG, EFFECTS } from './data';
import type { DirectionEvaluation } from './ranking';
import type { ClientProfile } from './types';

export type PositionStatus = 'включён' | 'отложен' | 'отклонён';

export interface PositionRecord {
  traitId: string;
  regionCode: string;
  status: PositionStatus;
  reason: string;
  effect: number | null;
  interpretation: string;
  sourceRows: string[];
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

function statusToPosition(status: DirectionEvaluation['status']): PositionStatus {
  if (status === 'recommend') return 'включён';
  if (status === 'defer') return 'отложен';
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

/** Собрать запись решения по оценкам направлений (снапшот фиксируется токеном). */
export function buildDecision(params: BuildDecisionParams): DecisionRecord {
  const now = params.now ?? new Date().toISOString();
  const positions: PositionRecord[] = params.evaluations.map((evaluation) => ({
    traitId: evaluation.traitId,
    regionCode: evaluation.regionCode,
    status: statusToPosition(evaluation.status),
    reason: evaluation.reasons.length > 0 ? evaluation.reasons.join('; ') : 'рекомендовано',
    effect: evaluation.effect,
    interpretation: evaluation.interpretation,
    sourceRows: [`02:${evaluation.traitId}:${evaluation.regionCode}`],
  }));

  const snapshot = snapshotToken();
  const id = `dec-${djb2(`${params.profile.name}|${now}|${snapshot}|${positions.length}`)}`;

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
