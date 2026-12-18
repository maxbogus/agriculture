import { describe, expect, it } from 'vitest';
import { collectDataDefects } from './dataDefects';

const defects = collectDataDefects();

describe('дефекты данных — показывать, а не прятать (reqs.md §10)', () => {
  it('конфликты «не возделывается» ↔ рынок/госреестр: 4 пары', () => {
    const conflicts = defects.filter((item) => item.kind === 'not-cultivated-conflict');
    expect(conflicts).toHaveLength(4);
    const titles = conflicts.map((item) => item.title).join('\n');
    expect(titles).toContain('Сахарная свёкла × ЗСБ');
    expect(titles).toContain('Кукуруза × УРЛ');
    expect(titles).toContain('Соя × УРЛ');
  });

  it('фитосанитария: отмечены пробелы ржавчины ПВЛ, заразихи ЦЧР, нематоды ЦЧР', () => {
    const gaps = defects.filter((item) => item.kind === 'phytosanitary-gaps');
    expect(gaps).toHaveLength(7);
    const titles = gaps.map((item) => item.title).join('\n');
    expect(titles).toMatch(/Бурая ржавчина.*ПВЛ/);
    expect(titles).toMatch(/Заразиха.*ЦЧР/);
    expect(titles).toMatch(/Соевая нематода.*ЦЧР/);
  });

  it('пропуски урожайности: кукуруза ЗСБ 2016–2017, соя ЗСБ 2016–2018', () => {
    const gaps = defects.filter((item) => item.kind === 'yield-gaps');
    expect(gaps).toHaveLength(2);
    const titles = gaps.map((item) => item.title).join('\n');
    expect(titles).toContain('Кукуруза × ЗСБ (2016–2017)');
    expect(titles).toContain('Соя × ЗСБ (2016–2018)');
  });

  it('8 признаков без маркеров и расхождение метки/числа (2)', () => {
    const markers = defects.find((item) => item.kind === 'unknown-markers');
    expect(markers?.title).toContain('8 из 30');
    const mismatch = defects.find((item) => item.kind === 'interpretation-mismatch');
    expect(mismatch?.detail).toContain('T007×ЗСБ');
    expect(mismatch?.detail).toContain('T008×ЗСБ');
  });

  it('условные единицы стоимости ≠ рубли', () => {
    const cost = defects.find((item) => item.kind === 'cost-units-not-rubles');
    expect(cost?.detail).toContain('T002');
    expect(cost?.detail).toContain('T005');
  });
});
