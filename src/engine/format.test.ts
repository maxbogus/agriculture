import { describe, expect, it } from 'vitest';
import { formatLocalDateTime, formatWhen, multipleLabel, relativeTime, yearsLabel, yearsRangeLabel, yearsWord } from './format';

describe('склонение «год» (UX-14)', () => {
  it('1 год, 2–4 года, 5–20 лет (учёт 11–14)', () => {
    expect(yearsWord(1)).toBe('год');
    expect(yearsWord(2)).toBe('года');
    expect(yearsWord(3)).toBe('года');
    expect(yearsWord(4)).toBe('года');
    expect(yearsWord(5)).toBe('лет');
    expect(yearsWord(10)).toBe('лет');
    expect(yearsWord(11)).toBe('лет');
    expect(yearsWord(12)).toBe('лет');
    expect(yearsWord(14)).toBe('лет');
    expect(yearsWord(21)).toBe('год');
    expect(yearsWord(22)).toBe('года');
  });

  it('подписи цикла и диапазона', () => {
    expect(yearsLabel(3)).toBe('3 года');
    expect(yearsLabel(4)).toBe('4 года');
    expect(yearsLabel(5)).toBe('5 лет');
    expect(yearsRangeLabel(3, 4)).toBe('3–4 года');
    expect(yearsRangeLabel(8, 12)).toBe('8–12 лет');
    expect(yearsRangeLabel(6, 8)).toBe('6–8 лет');
    expect(yearsRangeLabel(4, 5)).toBe('4–5 лет');
  });
});


describe('локальное время и relative (UX-21)', () => {
  const iso = '2026-12-18T19:38:18.137Z';
  const date = new Date(iso);

  it('formatLocalDateTime: ДД.ММ.ГГГГ ЧЧ:ММ локально, без ISO UTC', () => {
    const pad = (n: number) => String(n).padStart(2, '0');
    const expected = `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
    expect(formatLocalDateTime(iso)).toBe(expected);
    const out = formatLocalDateTime(iso);
    expect(out).not.toContain('T');
    expect(out).not.toContain('Z');
    expect(out).not.toContain('.137');
  });

  it('relativeTime: только что / минуты / часы / дни / будущее', () => {
    expect(relativeTime(iso, date)).toBe('только что');
    expect(relativeTime(iso, new Date(date.getTime() + 5 * 60000))).toBe('5 мин назад');
    expect(relativeTime(iso, new Date(date.getTime() + 2 * 3600000))).toBe('2 ч назад');
    expect(relativeTime(iso, new Date(date.getTime() + 3 * 86400000))).toBe('3 дн назад');
    expect(relativeTime(iso, new Date(date.getTime() - 5 * 60000))).toBe('через 5 мин');
  });

  it('formatWhen: локальное время + relative в скобках', () => {
    const out = formatWhen(iso, new Date(date.getTime() + 5 * 60000));
    expect(out).toContain('(5 мин назад)');
    expect(out).not.toContain('T');
    expect(out).not.toContain('Z');
  });
});


describe('кратность «делянок/свободных» (UX-20)', () => {
  it('целое → 1 знак + «×», дробное → без лишних нулей', () => {
    expect(multipleLabel(3)).toBe('3,0×');
    expect(multipleLabel(1.25)).toBe('1,25×');
    expect(multipleLabel(0.95)).toBe('0,95×');
    expect(multipleLabel(0.3947)).toBe('0,39×');
  });
});
