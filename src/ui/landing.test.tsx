import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LandingScreen, shouldShowLanding } from './LandingScreen';

describe('UX-27 — лендинг с видео перед авторизацией', () => {
  it('рендерит локальное видео (autoplay/muted/playsInline) и кнопку «Пропустить»', () => {
    const html = renderToStaticMarkup(<LandingScreen onDone={() => {}} />);
    expect(html).toContain('<video');
    expect(html).toContain('/videos/agrotech-wow.mp4');
    expect(html).toContain('autoPlay');
    expect(html).toContain('muted');
    expect(html).toContain('playsInline');
    expect(html).toContain('Пропустить');
    expect(html).toContain('aria-label="Пропустить видео и перейти к входу"');
  });

  it('не использует внешние URL для видео (офлайн, NFR-3/4)', () => {
    const html = renderToStaticMarkup(<LandingScreen onDone={() => {}} />);
    expect(html).not.toMatch(/https?:\/\//);
  });

  it('переход лендинг → вход: лендинг показывается, пока не пропущен', () => {
    expect(shouldShowLanding(false)).toBe(true);
    expect(shouldShowLanding(true)).toBe(false);
  });
});
