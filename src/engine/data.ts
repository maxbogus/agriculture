/** Типизированная загрузка извлечённых данных кейса (`src/data/*.json`). */
import catalogJson from '@/data/catalog.json';
import effectsJson from '@/data/effects.json';
import gosregisterJson from '@/data/gosregister.json';
import importsJson from '@/data/imports.json';
import marketJson from '@/data/market.json';
import phytosanitaryJson from '@/data/phytosanitary.json';
import portfolioJson from '@/data/portfolio.json';
import profilesJson from '@/data/profiles.json';
import regionsJson from '@/data/regions.json';
import sownYieldJson from '@/data/sown_yield.json';
import type {
  CatalogTrait,
  ClientProfile,
  EffectRow,
  GosregisterRow,
  ImportRow,
  MarketRow,
  PhytoRow,
  PortfolioOrder,
  RegionClimate,
  SownYieldRow,
} from './types';

export const CATALOG = catalogJson as unknown as CatalogTrait[];
export const EFFECTS = effectsJson as unknown as EffectRow[];
export const PROFILES = profilesJson as unknown as ClientProfile[];
export const PORTFOLIO = portfolioJson as unknown as PortfolioOrder[];
export const REGIONS = regionsJson as unknown as RegionClimate[];
export const MARKET = marketJson as unknown as MarketRow[];
export const PHYTOSANITARY = phytosanitaryJson as unknown as PhytoRow[];
export const GOSREGISTER = gosregisterJson as unknown as GosregisterRow[];
export const IMPORTS = importsJson as unknown as ImportRow[];
export const SOWN_YIELD = sownYieldJson as unknown as SownYieldRow[];

/** Портфель компании: заказы, привязанные к компании (изоляция контуров, reqs.md §8). */
export function portfolioForCompany(company: string): PortfolioOrder[] {
  return PORTFOLIO.filter((order) => order.company === company);
}
