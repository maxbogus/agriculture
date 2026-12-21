import { describe, expect, it } from 'vitest';
import { classifyObjection, matchIntention } from './rules';

describe('T0 / намерение → пара каталога (reqs.md §4)', () => {
  it('«пшеница пораньше на Юге» → T006×ЮГ с конфликтом −0.89', () => {
    const match = matchIntention('пшеница пораньше на Юге');
    expect(match.traitId).toBe('T006');
    expect(match.regionCode).toBe('ЮГ');
    expect(match.effect).toBe(-0.89);
    expect(match.interpretation).toBe('потеря потенциала');
    expect(match.conflict).toBe(true);
  });

  it('«нематода соя Поволжье» → T023×ПВЛ нейтрально, без конфликта', () => {
    const match = matchIntention('нематода соя Поволжье');
    expect(match.traitId).toBe('T023');
    expect(match.regionCode).toBe('ПВЛ');
    expect(match.effect).toBe(-0.11);
    expect(match.interpretation).toBe('нейтрально');
    expect(match.conflict).toBe(false);
  });

  it('«подсолнечник заразиха юг» → T008×ЮГ +0.95', () => {
    const match = matchIntention('подсолнечник заразиха юг');
    expect(match.traitId).toBe('T008');
    expect(match.regionCode).toBe('ЮГ');
    expect(match.effect).toBe(0.95);
    expect(match.conflict).toBe(false);
  });

  it('неоднозначное намерение без культуры → просим подтверждение (candidates)', () => {
    const match = matchIntention('успеть убрать до августовских суховеев');
    expect(match.traitId).toBeNull();
    expect(match.candidates).toContain('T006');
    expect(match.candidates.length).toBeGreaterThan(1);
  });

  it('парафраз «повалило ветром» → полегание (T012, trap-01)', () => {
    const match = matchIntention('чтобы хлеб не повалило ветром');
    expect(match.traitId).toBe('T012');
  });

  it('парафраз «полёг» → полегание (T012)', () => {
    const match = matchIntention('пшеница полёг от дождя');
    expect(match.traitId).toBe('T012');
  });
});

describe('T0 / возражение → тип (reqs.md §7)', () => {
  it('переопределение цели', () => {
    const result = classifyObjection(
      'Скороспелость на Юге нужна под двойной посев, а не под потенциал',
    );
    expect(result.type).toBe('переопределение цели');
    expect(result.override).toContain('критерий пользы');
  });

  it('локальный факт вне данных', () => {
    const result = classifyObjection(
      'Нематода есть на моём поле, я не спорю с региональной статистикой',
    );
    expect(result.type).toBe('локальный факт вне данных');
    expect(result.override).toContain('автором и датой');
  });

  it('оспаривание данных', () => {
    const result = classifyObjection('Индекс засухи по ПВЛ занижен');
    expect(result.type).toBe('оспаривание данных');
    expect(result.override).toContain('спорной');
  });

  it('ресурсное ограничение', () => {
    const result = classifyObjection('Освободим 100 делянок к весне');
    expect(result.type).toBe('ресурсное ограничение');
    expect(result.override).toContain('пересчёт фильтров');
  });

  it('неизвестное возражение не выдумывает тип', () => {
    const result = classifyObjection('Просто сомневаюсь');
    expect(result.type).toBe('не классифицировано');
    expect(result.override).toBeNull();
  });
});
