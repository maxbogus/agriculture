import { describe, expect, it } from 'vitest';
import { yearsLabel, yearsRangeLabel, yearsWord } from './format';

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
