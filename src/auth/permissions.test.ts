import { describe, expect, it } from 'vitest';
import { canAccess, ROLE_PERMISSIONS, SECTIONS } from './permissions';

describe('RBAC permissions', () => {
  it('director: все секции, кроме внутренних «Доступов» (UX-32)', () => {
    for (const section of Object.values(SECTIONS)) {
      const internal = section === SECTIONS.ACCESS || section === SECTIONS.AUDIT;
      expect(canAccess('director', section)).toBe(!internal);
    }
  });

  it('рычаг решения (decide) — только у руководителя (ЛПР)', () => {
    expect(canAccess('director', SECTIONS.DECIDE)).toBe(true);
    expect(canAccess('breeder', SECTIONS.DECIDE)).toBe(false);
    expect(canAccess('platform-manager', SECTIONS.DECIDE)).toBe(false);
  });

  it('breeder не фиксирует решение и не видит экономику', () => {
    expect(canAccess('breeder', SECTIONS.PORTFOLIO)).toBe(true);
    expect(canAccess('breeder', SECTIONS.DISCOVER)).toBe(true);
    expect(canAccess('breeder', SECTIONS.DEPENDENCIES)).toBe(true);
    expect(canAccess('breeder', SECTIONS.ASSISTANT)).toBe(true);
    expect(canAccess('breeder', SECTIONS.DECIDE)).toBe(false);
    expect(canAccess('breeder', SECTIONS.JOURNAL_SAVE)).toBe(false);
    expect(canAccess('breeder', SECTIONS.JOURNAL_OBJECTION)).toBe(false);
    expect(canAccess('breeder', SECTIONS.JOURNAL_EXPORT)).toBe(false);
    expect(canAccess('breeder', SECTIONS.ECONOMICS)).toBe(false);
    expect(canAccess('breeder', SECTIONS.ML_LOAD)).toBe(false);
    expect(canAccess('breeder', SECTIONS.ACCESS)).toBe(false);
    expect(canAccess('breeder', SECTIONS.AUDIT)).toBe(false);
    expect(canAccess('breeder', SECTIONS.GLOSSARY)).toBe(false);
  });

  it('platform-manager видит экономику и аудит, но не данные клиента', () => {
    expect(canAccess('platform-manager', SECTIONS.ECONOMICS)).toBe(true);
    expect(canAccess('platform-manager', SECTIONS.ACCESS)).toBe(true);
    expect(canAccess('platform-manager', SECTIONS.DEPENDENCIES)).toBe(true);
    expect(canAccess('platform-manager', SECTIONS.DEFECTS)).toBe(true);
    expect(canAccess('platform-manager', SECTIONS.AUDIT)).toBe(true);
    expect(canAccess('platform-manager', SECTIONS.GLOSSARY)).toBe(true);
    expect(canAccess('platform-manager', SECTIONS.PORTFOLIO)).toBe(false);
    expect(canAccess('platform-manager', SECTIONS.DISCOVER)).toBe(false);
    expect(canAccess('platform-manager', SECTIONS.JOURNAL_SAVE)).toBe(false);
    expect(canAccess('platform-manager', SECTIONS.ASSISTANT)).toBe(false);
  });

  it('матрица покрывает все три роли', () => {
    expect(Object.keys(ROLE_PERMISSIONS).sort()).toEqual(
      ['breeder', 'director', 'platform-manager'].sort(),
    );
  });

  it('экспорт сводки — у менеджера и директора, не у агронома', () => {
    expect(canAccess('platform-manager', SECTIONS.SUMMARY_EXPORT)).toBe(true);
    expect(canAccess('director', SECTIONS.SUMMARY_EXPORT)).toBe(true);
    expect(canAccess('breeder', SECTIONS.SUMMARY_EXPORT)).toBe(false);
  });

  it('«Доступы» (матрица и журнал доступа) — только менеджер платформы (UX-32)', () => {
    for (const role of ['director', 'breeder'] as const) {
      expect(canAccess(role, SECTIONS.ACCESS)).toBe(false);
      expect(canAccess(role, SECTIONS.AUDIT)).toBe(false);
    }
    expect(canAccess('platform-manager', SECTIONS.ACCESS)).toBe(true);
    expect(canAccess('platform-manager', SECTIONS.AUDIT)).toBe(true);
  });
});
