import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AssistantLauncher } from './AssistantLauncher';

describe('UX-28 — плавающая кнопка ассистента', () => {
  it('рендерит глобальную кнопку .assistant-fab с aria-expanded по состоянию окна', () => {
    const closed = renderToStaticMarkup(<AssistantLauncher open={false} onToggle={() => {}} />);
    expect(closed).toContain('class="assistant-fab"');
    expect(closed).toContain('Ассистент');
    expect(closed).toContain('aria-expanded="false"');

    const opened = renderToStaticMarkup(<AssistantLauncher open={true} onToggle={() => {}} />);
    expect(opened).toContain('aria-expanded="true"');
  });
});