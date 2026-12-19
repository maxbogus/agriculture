/** Типы данных кейса (см. `data.xlsx`, лист `00_README`). */

/** Компания-клиент (изоляция контуров, reqs.md §8). */
export type ClientCompany = 'agrogen' | 'sibir';

/** Смысл регионального эффекта признака (лист 02). */
export type Interpretation =
  | 'прибавка'
  | 'нейтрально'
  | 'потеря потенциала'
  | 'культура не возделывается';

/** Архитектура признака (лист 01). */
export type Architecture = 'моногенный' | 'олигогенный' | 'полигенный';

/** Уровень уверенности, конструируемый для клиента (reqs.md §5). */
export type ConfidenceLevel = 'высокий' | 'средний' | 'низкий';

/** Признак достижимости (лист 01). */
export interface CatalogTrait {
  traitId: string;
  culture: string;
  trait: string;
  architecture: Architecture;
  markerCount: number | null;
  markersKnown: boolean;
  heritability: number;
  cycleYears: number;
  termMin: number;
  termMax: number;
  analysisCostUnits: number;
  genomicCostMln: number;
  fieldCostMlnPerYear: number;
  plotsPerCycle: number;
}

/** Региональный эффект пары trait × регион (лист 02). */
export interface EffectRow {
  traitId: string;
  culture: string;
  trait: string;
  regionName: string;
  regionCode: string;
  effect: number | null;
  interpretation: Interpretation;
  cultivated: boolean;
}

/** Профиль клиента (лист 03). */
export interface ClientProfile {
  name: string;
  /** Компания-владелец профиля (изоляция контуров). */
  company: ClientCompany;
  orgType: string;
  scale: string;
  annualGenomicBudgetMln: number;
  freeCycleBudgetMln: number;
  keyRegionsRaw: string;
  planningHorizonYears: number;
  strategyPriority: string;
  longCycleTolerance: string;
  platformExperience: string;
  plotsTotal: number;
  growthChambers: number;
  breeders: number;
  freePlots: number;
  freeGrowthChambers: number;
}

/** Заказ в портфеле (лист 04). */
export interface PortfolioOrder {
  orderId: string;
  /** Компания-владелец заказа (изоляция контуров). */
  company: ClientCompany;
  culture: string;
  traitName: string;
  status: string;
  targetRegionCode: string;
  cycleYears: number;
  costRelative: string;
  comment: string;
}

/** Климатический риск-индекс региона (лист 05) — он же справочник регионов. */
export interface RegionClimate {
  regionName: string;
  regionCode: string;
  droughtIndex: number;
  heatStress: number;
  waterlogging: number;
  deltaGtk: number;
  deltaHotDays: number;
  gtkVolatility: number;
  seasonLengthDays: number;
}

/** Рынок и спрос по культура × регион (лист 06). */
export interface MarketRow {
  culture: string;
  regionName: string;
  regionCode: string;
  demandIndex: number;
  qualityPremiumPct: number;
  demandTrend: string;
}

/** Фитосанитария (лист 09). */
export interface PhytoRow {
  pest: string;
  culture: string;
  regionCode: string;
  prevalence: string;
  dynamics: string;
}

/** Госреестр селекционных достижений (лист 10). */
export interface GosregisterRow {
  culture: string;
  variety: string;
  admissionYear: number;
  admittedRegions: string;
  applicant: string;
  keyTrait: string;
}

/** Импорт семян (лист 11). */
export interface ImportRow {
  culture: string;
  importSharePct: number;
  importPriceRub: number;
  domesticPriceRub: number;
  substitutionGoalPct: number;
  activeTenders: number;
  note: string;
}

/** Внешние посевы/урожайность (лист 08). Пустой yieldChHa = пропуск. */
export interface SownYieldRow {
  culture: string;
  regionName: string;
  regionCode: string;
  year: number;
  sownAreaKha: number | null;
  yieldChHa: number | null;
}
