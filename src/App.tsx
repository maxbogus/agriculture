import { useCallback, useEffect, useMemo, useState } from 'react';
import { capacityCheck } from '@/engine/core';
import { collectDataDefects } from '@/engine/dataDefects';
import { transparentDependencies } from '@/engine/dependencies';
import { economicsReport } from '@/engine/economics';
import { appendObjection, buildDecision, decisionToMarkdown } from '@/engine/journal';
import type { DecisionRecord } from '@/engine/journal';
import type { DirectionEvaluation } from '@/engine/ranking';
import { discoverDirections, getProfile, prioritizePortfolio } from '@/engine/scenarios';
import { detectMlTier, loadInBrowserMl } from '@/ml/client';
import type { MlAvailability } from '@/ml/client';
import { classifyObjection } from '@/ml/rules';
import { listDecisions, saveDecision } from '@/storage/journalStore';
import { AssistantPanel } from '@/ui/AssistantPanel';
import { DataDefectsPanel } from '@/ui/DataDefectsPanel';
import { DependenciesPanel } from '@/ui/DependenciesPanel';
import { DiscoverView } from '@/ui/DiscoverView';
import { EconomicsPanel } from '@/ui/EconomicsPanel';
import { JournalPanel } from '@/ui/JournalPanel';
import { PortfolioView } from '@/ui/PortfolioView';

const PROFILE_KEYS = ['АгроГен', 'Сибирь'] as const;
type ProfileKey = (typeof PROFILE_KEYS)[number];
type ViewKey = 'portfolio' | 'discover';

export default function App() {
  const [profileKey, setProfileKey] = useState<ProfileKey>('АгроГен');
  const [view, setView] = useState<ViewKey>('portfolio');
  const [ml, setMl] = useState<MlAvailability | null>(null);
  const [decisions, setDecisions] = useState<DecisionRecord[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  const profile = useMemo(() => getProfile(profileKey), [profileKey]);
  const portfolioResult = useMemo(() => prioritizePortfolio(profile), [profile]);
  const discoverResult = useMemo(() => discoverDirections(profile), [profile]);
  const economics = useMemo(
    () => economicsReport(portfolioResult, discoverResult),
    [portfolioResult, discoverResult],
  );
  const dependencies = useMemo(() => transparentDependencies(), []);
  const defects = useMemo(() => collectDataDefects(), []);

  useEffect(() => {
    let cancelled = false;
    setMl(detectMlTier());
    void listDecisions().then((list) => {
      if (cancelled) return;
      setDecisions(list);
      setActiveId(list[0]?.id ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const candidate = useMemo(() => {
    if (view === 'portfolio') {
      const evaluations = portfolioResult.orders
        .map((item) => item.evaluation)
        .filter((item): item is DirectionEvaluation => item !== null);
      return {
        evaluations,
        declaredCapacity: portfolioResult.declaredCapacity,
        regions: discoverResult.regions,
        portfolioOrderIds: portfolioResult.orders.map((item) => item.order.orderId),
      };
    }
    return {
      evaluations: [...discoverResult.recommended, ...discoverResult.deferred],
      declaredCapacity: capacityCheck(0, profile.freePlots),
      regions: discoverResult.regions,
      portfolioOrderIds: [] as string[],
    };
  }, [view, portfolioResult, discoverResult, profile]);

  const activeDecision = useMemo(
    () => decisions.find((decision) => decision.id === activeId) ?? null,
    [decisions, activeId],
  );

  const handleSave = useCallback(async () => {
    const record = buildDecision({ profile, ...candidate, now: new Date().toISOString() });
    await saveDecision(record);
    setDecisions(await listDecisions());
    setActiveId(record.id);
  }, [profile, candidate]);

  const handleAddObjection = useCallback(
    async (text: string) => {
      const active = decisions.find((decision) => decision.id === activeId) ?? null;
      if (!active || text.trim().length === 0) return;
      const classification = classifyObjection(text);
      const updated = appendObjection(active, {
        text,
        type: classification.type,
        override: classification.override,
        author: 'руководитель',
      });
      await saveDecision(updated);
      setDecisions(await listDecisions());
      setActiveId(updated.id);
    },
    [decisions, activeId],
  );

  const handleExport = useCallback(() => {
    const active = decisions.find((decision) => decision.id === activeId) ?? null;
    if (!active) return;
    const blob = new Blob([JSON.stringify(active, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `protocol-${active.id}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }, [decisions, activeId]);

  const handleExportMarkdown = useCallback(() => {
    const active = decisions.find((decision) => decision.id === activeId) ?? null;
    if (!active) return;
    const blob = new Blob([decisionToMarkdown(active)], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `protocol-${active.id}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  }, [decisions, activeId]);

  return (
    <div className="app">
      <header className="app__head">
        <h1>Приоритизация признаков · геномная селекция</h1>
        <p className="muted">
          Детерминированное ядро считает, ИИ-оболочка объясняет. Данные и модель остаются в
          браузере.
        </p>
        <p className="ml">ML: {ml ? `${ml.tier} — ${ml.note}` : 'проверка…'}</p>
        <button
          type="button"
          onClick={() => {
            void loadInBrowserMl().then(setMl);
          }}
        >
          Загрузить ML-модель (in-browser)
        </button>
      </header>

      <nav className="controls">
        <label>
          Профиль
          <select
            value={profileKey}
            onChange={(event) => setProfileKey(event.target.value as ProfileKey)}
          >
            {PROFILE_KEYS.map((key) => (
              <option key={key} value={key}>
                {key}
              </option>
            ))}
          </select>
        </label>
        <label>
          Сценарий
          <select value={view} onChange={(event) => setView(event.target.value as ViewKey)}>
            <option value="portfolio">Портфель</option>
            <option value="discover">Подбор</option>
          </select>
        </label>
        <div className="profile-summary">
          <span>Свободно делянок: {profile.freePlots}</span>
          <span>Бюджет: {profile.freeCycleBudgetMln} млн ₽</span>
          <span>Горизонт: {profile.planningHorizonYears} лет</span>
        </div>
      </nav>

      {view === 'portfolio' ? (
        <PortfolioView result={portfolioResult} />
      ) : (
        <DiscoverView result={discoverResult} />
      )}

      <EconomicsPanel report={economics} />
      <DependenciesPanel dependencies={dependencies} />

      <AssistantPanel />

      <JournalPanel
        decisions={decisions}
        activeDecision={activeDecision}
        canSave={candidate.evaluations.length > 0}
        onSave={() => void handleSave()}
        onAddObjection={(text) => void handleAddObjection(text)}
        onSelect={setActiveId}
        onExport={handleExport}
        onExportMarkdown={handleExportMarkdown}
      />

      <DataDefectsPanel defects={defects} />
    </div>
  );
}
