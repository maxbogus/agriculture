import { describe, expect, it } from 'vitest';
import { economicsReport } from './economics';
import { discoverDirections, getProfile, prioritizePortfolio } from './scenarios';

const agrohen = getProfile('АгроГен');
const portfolio = prioritizePortfolio(agrohen);
const discover = discoverDirections(agrohen);
const report = economicsReport(portfolio, discover);

describe('экономика для клиента (reqs.md §6)', () => {
  it('P03: освобождает 360 делянок (0.95× свободных) и экономит 0.9 млн', () => {
    const p03 = report.savings.find((item) => item.orderId === 'P03');
    expect(p03).toMatchObject({
      traitId: 'T006',
      freedPlots: 360,
      freedPlotsMultiple: 0.95,
      savedGenomicMln: 0.9,
    });
  });

  it('UX-20: кратность × вместо % (P04 — 0.39×, поля процента нет)', () => {
    const p04 = report.savings.find((item) => item.orderId === 'P04');
    expect(p04?.freedPlotsMultiple).toBe(0.39);
    expect(p04).not.toHaveProperty('freedPlotsShareOfFreePct');
  });

  it('UX-20: нетто «высвобождено − использовано» убирает двойной счёт 1.32 млн', () => {
    // savings (P03+P04) и transfers (P03+P04) — одни и те же ресурсы
    expect(report.net).toEqual({
      freedPlotsGross: 510,
      freedGenomicGrossMln: 1.32,
      usedPlots: 510,
      usedGenomicMln: 1.32,
      freedPlotsNet: 0,
      freedGenomicNetMln: 0,
    });
  });

  it('P04: перенос ПВЛ→ЮГ меняет знак −0.11→+0.32 без роста затрат', () => {
    const transfer = report.transfers.find((item) => item.orderId === 'P04');
    expect(transfer).toMatchObject({
      fromRegion: 'ПВЛ',
      toRegion: 'ЮГ',
      effectFrom: -0.11,
      effectTo: 0.32,
      plots: 150,
      cycleYears: 4,
      genomicCostMln: 0.42,
    });
  });

  it('T008 — замена: ЮГ + ПВЛ = 260 делянок, 0.82 млн, 4 года', () => {
    const replacement = report.replacements.find((item) => item.traitId === 'T008');
    expect(replacement).toBeDefined();
    expect(replacement?.plotsTotal).toBe(260);
    expect(replacement?.genomicCostMln).toBe(0.82);
    expect(replacement?.cycleYears).toBe(4);
    expect(replacement?.regions.map((r) => r.regionCode).sort()).toEqual(['ПВЛ', 'ЮГ']);
  });
});
