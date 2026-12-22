import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { getProfile } from '@/engine/scenarios';
import { replyForIntent } from '@/ml/assistant';
import { IntentForm } from './IntentForm';
import { resolveIntentInput } from './intentForm';

const profile = getProfile('АгроГен');

describe('UX-29 — намерение агронома в интерфейсе «Подбора»', () => {
  it('форма ввода намерения: поле и кнопка', () => {
    const html = renderToStaticMarkup(<IntentForm profile={profile} />);
    expect(html).toContain('aria-label="Намерение агронома"');
    expect(html).toContain('Разобрать намерение');
  });

  it('результат совпадает с контрактом ассистента (та же пара, эффект, конфликт)', async () => {
    const text = 'пшеница пораньше на Юге';
    const { reply, evaluation } = await resolveIntentInput(text, profile, null);
    expect(reply.text).toBe(replyForIntent(text).text);
    expect(reply.match?.traitId).toBe('T006');
    expect(reply.match?.regionCode).toBe('ЮГ');
    expect(reply.match?.conflict).toBe(true);
    expect(evaluation?.traitId).toBe('T006');
    expect(evaluation?.regionCode).toBe('ЮГ');
  });

  it('неполное намерение (без региона) — без карточки направления', async () => {
    const { reply, evaluation } = await resolveIntentInput('подсолнечник заразиха', profile, null);
    expect(reply.match?.traitId).toBe('T008');
    expect(evaluation).toBeNull();
  });

  it('непонятный текст — fallback T0, без карточки', async () => {
    const { reply, evaluation } = await resolveIntentInput('абракадабра', profile, null);
    expect(reply.intent).toBe('fallback');
    expect(evaluation).toBeNull();
  });
});
