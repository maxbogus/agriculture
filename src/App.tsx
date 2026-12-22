import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { useAuth } from '@/auth/AuthContext';
import { canAccess, SECTIONS } from '@/auth/permissions';
import type { CompanyKey } from '@/auth/schema';
import { capacityCheck } from '@/engine/core';
import { collectDataDefects } from '@/engine/dataDefects';
import { transparentDependencies } from '@/engine/dependencies';
import { economicsReport } from '@/engine/economics';
import { appendObjection, buildDecision, decisionToMarkdown } from '@/engine/journal';
import type { DecisionRecord } from '@/engine/journal';
import type { DirectionEvaluation } from '@/engine/ranking';
import { buildPlan } from '@/engine/plan';
import type { UserDecision } from '@/engine/plan';
import { measure } from '@/engine/timing';
import { discoverDirections, getProfile, portfolioCommitments, prioritizePortfolio } from '@/engine/scenarios';
import { managerSummaryMarkdown } from '@/engine/summary';
import { validatePortfolio } from '@/engine/validation';
import { detectMlTier, getZeroShotPipeline, loadInBrowserMl } from '@/ml/client';
import type { MlAvailability } from '@/ml/client';
import { classifyObjectionEscalated } from '@/ml/model';
import { listDecisions, loadDecision, saveDecision } from '@/storage/journalStore';
import { AccessMatrixPanel } from '@/ui/AccessMatrixPanel';
import { AssistantLauncher } from '@/ui/AssistantLauncher';
import { AssistantWindow } from '@/ui/AssistantWindow';
import { assistantEntryPoints } from '@/ui/assistantActions';
import { GENERAL_HINT, assistantWindowConfig } from '@/ui/assistantWindow';
import {
  INITIAL_ASSISTANT_STATE,
  assistantContextKey,
  assistantReducer,
} from '@/ui/assistantState';
import { AuditLogPanel } from '@/ui/AuditLogPanel';
import { AuthPanel } from '@/ui/AuthPanel';
import { DataDefectsPanel } from '@/ui/DataDefectsPanel';
import { DependenciesPanel } from '@/ui/DependenciesPanel';
import { DiscoverView } from '@/ui/DiscoverView';
import { EconomicsPanel } from '@/ui/EconomicsPanel';
import { GlossaryPanel } from '@/ui/GlossaryPanel';
import { IntentForm } from '@/ui/IntentForm';
import { JournalPanel } from '@/ui/JournalPanel';
import { JourneyStepper } from '@/ui/JourneyStepper';
import { LandingScreen } from '@/ui/LandingScreen';
import { MlStatus } from '@/ui/MlStatus';
import { PortfolioView } from '@/ui/PortfolioView';
import { RequireSection } from '@/ui/RequireSection';
import { visibleSteps, visibleTabs } from '@/ui/journey';
import type { AppTabId, JourneyStepId } from '@/ui/journey';

/** Компания → ключ профиля в справочнике (getProfile ищет по названию). */
const COMPANY_PROFILE_KEY: Record<CompanyKey, string> = {
  agrogen: 'АгроГен',
  sibir: 'Сибирь',
};
type ViewKey = 'portfolio' | 'discover';

export default function App() {
  const { user, role, signOut, recordAudit } = useAuth();
  const [landingDone, setLandingDone] = useState(false);
  const [tab, setTab] = useState<AppTabId>('cjm');
  const [view, setView] = useState<ViewKey>('portfolio');
  const [stepId, setStepId] = useState<JourneyStepId>('prioritize');
  const [assistantState, dispatchAssistant] = useReducer(assistantReducer, INITIAL_ASSISTANT_STATE);
  const [ml, setMl] = useState<MlAvailability>(() => detectMlTier());
  const [mlLoading, setMlLoading] = useState(false);
  const [mlError, setMlError] = useState<string | null>(null);
  const [decisions, setDecisions] = useState<DecisionRecord[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [planDecisions, setPlanDecisions] = useState<Record<string, UserDecision>>({});

  // Профиль компании определяется аккаунтом сотрудника, а не выбором после входа.
  const company: CompanyKey = user?.company ?? 'agrogen';
  const profile = useMemo(() => getProfile(COMPANY_PROFILE_KEY[company]), [company]);
  const portfolioResult = useMemo(() => prioritizePortfolio(profile), [profile]);
  const discoverResult = useMemo(() => discoverDirections(profile), [profile]);
  const validation = useMemo(() => validatePortfolio(profile), [profile]);
  const commitments = useMemo(() => portfolioCommitments(portfolioResult), [portfolioResult]);
  const economics = useMemo(
    () => economicsReport(portfolioResult, discoverResult),
    [portfolioResult, discoverResult],
  );
  const dependencies = useMemo(
    () => transparentDependencies(discoverResult.regions),
    [discoverResult.regions],
  );
  const defects = useMemo(() => collectDataDefects(discoverResult.regions), [discoverResult.regions]);

  // Рычаг решения сбрасывается при смене компании (контур изолирован).
  useEffect(() => {
    setPlanDecisions({});
  }, [profile.name]);

  // Журнал решений изолирован по компании (profileName) — данные другого клиента не видны.
  useEffect(() => {
    let cancelled = false;
    void listDecisions(profile.name).then((list) => {
      if (cancelled) return;
      setDecisions(list);
      setActiveId(list[0]?.id ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [profile.name]);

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
      evaluations: discoverResult.evaluated,
      declaredCapacity: capacityCheck(0, profile.freePlots),
      regions: discoverResult.regions,
      portfolioOrderIds: [] as string[],
    };
  }, [view, portfolioResult, discoverResult, profile]);

  const planCandidates = useMemo(() => {
    if (view === 'portfolio') {
      return portfolioResult.orders
        .filter((item) => item.order.status !== 'в работе')
        .map((item) => item.evaluation)
        .filter((item): item is DirectionEvaluation => item !== null);
    }
    return [...discoverResult.recommended, ...discoverResult.deferred];
  }, [view, portfolioResult, discoverResult]);

  const planMeasured = useMemo(
    () => measure(() => buildPlan(planCandidates, profile, planDecisions)),
    [planCandidates, profile, planDecisions],
  );
  const plan = planMeasured.value;

  const activeDecision = useMemo(
    () => decisions.find((decision) => decision.id === activeId) ?? null,
    [decisions, activeId],
  );

  // UX-12: при смене шага фокус на h2 экрана (стабильный ref-колбэк).
  const focusStepHeading = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const heading = node.querySelector('h2');
    if (heading instanceof HTMLElement) heading.focus();
  }, []);

  const canAutoSave = role !== null && canAccess(role, SECTIONS.JOURNAL_SAVE);
  const canDecide = role !== null && canAccess(role, SECTIONS.DECIDE);

  // Авто-версионирование журнала (без кнопки «Сохранить»): каждое изменение сценария
  // фиксируется версией со снапшотом; одинаковое состояние не дублируется.
  useEffect(() => {
    if (!canAutoSave || candidate.evaluations.length === 0) return;
    let cancelled = false;
    const record = buildDecision({ profile, ...candidate, now: new Date().toISOString() });
    void (async () => {
      const existing = await loadDecision(record.id);
      if (cancelled || existing) return;
      await saveDecision(record);
      const list = await listDecisions(profile.name);
      if (cancelled) return;
      setDecisions(list);
      setActiveId(record.id);
      void recordAudit('save', `решение ${record.id}`);
    })();
    return () => {
      cancelled = true;
    };
  }, [canAutoSave, profile, candidate, recordAudit]);

  const handleAddObjection = useCallback(
    async (text: string) => {
      const active = decisions.find((decision) => decision.id === activeId) ?? null;
      if (!active || text.trim().length === 0) return;
      const classification = await classifyObjectionEscalated(text, getZeroShotPipeline());
      const override =
        classification.source === 'model'
          ? `${classification.override ?? '—'} (ML-модель, уверенность ${classification.score ?? '—'})`
          : classification.override;
      const updated = appendObjection(active, {
        text,
        type: classification.type,
        override,
        author: 'руководитель',
      });
      await saveDecision(updated);
      setDecisions(await listDecisions(profile.name));
      setActiveId(updated.id);
      void recordAudit('save', 'возражение');
    },
    [decisions, activeId, profile.name, recordAudit],
  );

  const recordOverride = useCallback(
    async (key: string) => {
      if (!canDecide) return;
      const active = decisions.find((decision) => decision.id === activeId) ?? null;
      if (!active) return;
      const updated = appendObjection(active, {
        text: `Переопределение: ${key}`,
        type: 'переопределение цели',
        override: 'переопределено пользователем',
        author: user?.displayName ?? 'руководитель',
      });
      await saveDecision(updated);
      setDecisions(await listDecisions(profile.name));
      setActiveId(updated.id);
      void recordAudit('save', `переопределение ${key}`);
    },
    [canDecide, decisions, activeId, user, profile.name, recordAudit],
  );

  const handleDecide = useCallback(
    (key: string, decision: UserDecision) => {
      if (!canDecide) return;
      setPlanDecisions((prev) => {
        if (prev[key] === decision) {
          const next = { ...prev };
          delete next[key];
          return next;
        }
        return { ...prev, [key]: decision };
      });
      if (decision === 'override') {
        void recordOverride(key);
      }
    },
    [canDecide, recordOverride],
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
    void recordAudit('export', `протокол ${active.id} (JSON)`);
  }, [decisions, activeId, recordAudit]);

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
    void recordAudit('export', `протокол ${active.id} (Markdown)`);
  }, [decisions, activeId, recordAudit]);

  const handleLoadMl = useCallback(async () => {
    setMlLoading(true);
    setMlError(null);
    try {
      const result = await loadInBrowserMl();
      setMl(result);
      if (!result.available) {
        setMlError(result.note);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setMlError(`Не удалось загрузить ML-модель: ${message}`);
    } finally {
      setMlLoading(false);
    }
  }, []);

  const handleExportSummary = useCallback(() => {
    const markdown = managerSummaryMarkdown({
      clientLabel: COMPANY_PROFILE_KEY[company],
      economics,
      defectsCount: defects.length,
      dependenciesCount: dependencies.length,
    });
    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `summary-${company}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
    void recordAudit('export', 'сводка менеджера (Markdown)');
  }, [company, economics, defects, dependencies, recordAudit]);

  const canPortfolio = role !== null && canAccess(role, SECTIONS.PORTFOLIO);
  const canDiscover = role !== null && canAccess(role, SECTIONS.DISCOVER);
  const effectiveView: ViewKey | null =
    view === 'portfolio'
      ? canPortfolio
        ? 'portfolio'
        : canDiscover
          ? 'discover'
          : null
      : canDiscover
        ? 'discover'
        : canPortfolio
          ? 'portfolio'
          : null;
  const canLoadMl = role !== null && canAccess(role, SECTIONS.ML_LOAD);
  const showMoney = role !== null && canAccess(role, SECTIONS.ECONOMICS);
  const canSummaryExport = role !== null && canAccess(role, SECTIONS.SUMMARY_EXPORT);

  const tabs = visibleTabs(role);
  const effectiveTab: AppTabId = tabs.some((item) => item.id === tab) ? tab : 'cjm';
  const journeySteps = visibleSteps(role, effectiveView ?? undefined);
  const activeStepId: JourneyStepId = journeySteps.some((step) => step.id === stepId)
    ? stepId
    : (journeySteps[0]?.id ?? 'prioritize');
  const activeStepLabel = journeySteps.find((step) => step.id === activeStepId)?.label ?? '';
  // Ассистент один; окно задаёт режим, подпись и вопрос-подсказку.
  const assistantConfig = assistantWindowConfig(effectiveTab, effectiveView, activeStepId);

  // UX-30: граф входов (дедуп) + контекст окна для FSM.
  const assistantContext = assistantContextKey({
    tab: effectiveTab,
    view: effectiveView,
    step: activeStepId,
  });
  const assistantEntry = assistantEntryPoints({
    tab: effectiveTab,
    view: effectiveView,
    step: activeStepId,
    role,
  });
  const showAssistantFab = assistantEntry.some((action) => action.location === 'fab');
  const assistantUserKey =
    user === null ? 'anon' : `${user.company}:${user.displayName}:${role ?? ''}`;

  // UX-30: смена окна обновляет контекст FSM (сброс содержимого по key);
  // на шаге с инлайн-формой (FAB скрыт) окно закрывается; смена пользователя — закрывает.
  useEffect(() => {
    dispatchAssistant({
      type: 'context',
      mode: assistantConfig.mode,
      contextKey: assistantContext,
    });
  }, [assistantConfig.mode, assistantContext]);
  useEffect(() => {
    if (!showAssistantFab) dispatchAssistant({ type: 'close' });
  }, [showAssistantFab]);
  useEffect(() => {
    dispatchAssistant({ type: 'close' });
  }, [assistantUserKey]);

  if (user === null) {
    if (!landingDone) {
      return <LandingScreen onDone={() => setLandingDone(true)} />;
    }
    return <AuthPanel />;
  }

  return (
    <div className="app">
      <a className="skip-link" href="#main-content">
        Перейти к содержанию
      </a>
      <header className="app__head">
        <h1>Приоритизация признаков · геномная селекция</h1>
        <p>
          <span className="badge">Демо-режим, данные вымышлены</span>
        </p>
        <p className="muted">
          Детерминированное ядро считает, ИИ-оболочка объясняет. Данные и модель остаются в
          браузере.
        </p>
        <p className="ml">
          <strong>{user.displayName}</strong> · {user.roleLabel} · {user.companyLabel}{' '}
          <button type="button" onClick={() => void signOut()}>
            Выйти
          </button>
        </p>
        {canSummaryExport && (
          <button type="button" onClick={handleExportSummary}>
            Экспорт сводки
          </button>
        )}
        <MlStatus ml={ml} loading={mlLoading} error={mlError} />
        <details className="ml-details">
          <summary>Технические детали</summary>
          <p className="muted">
            ступень {ml.tier} · {ml.note}
          </p>
        </details>
        {canLoadMl && (
          <button
            type="button"
            disabled={mlLoading}
            onClick={() => {
              void handleLoadMl();
            }}
          >
            {mlLoading ? 'Загрузка…' : 'Загрузить ML-модель в браузере'}
          </button>
        )}
      </header>

      <main id="main-content" tabIndex={-1}>
      <nav className="tabs" aria-label="Разделы">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            className={'tab' + (item.id === effectiveTab ? ' tab--active' : '')}
            aria-current={item.id === effectiveTab ? 'page' : undefined}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {assistantState.status === 'open' && showAssistantFab && (
        <AssistantWindow
          key={assistantState.contextKey}
          profile={profile}
          mode={assistantConfig.mode}
          context={{ decision: activeDecision, regions: discoverResult.regions }}
          intro={assistantConfig.intro}
          contextLabel={assistantConfig.contextLabel}
          generalHint={GENERAL_HINT}
          contextualHint={assistantConfig.contextualHint}
          onClose={() => dispatchAssistant({ type: 'close' })}
        />
      )}

      {effectiveTab === 'cjm' && (
        <>
          <nav className="controls">
            {(canPortfolio || canDiscover) && (
              <div className="scenario-tabs" role="group" aria-label="Сценарий">
                {canPortfolio && (
                  <button
                    type="button"
                    className={'tab' + (effectiveView === 'portfolio' ? ' tab--active' : '')}
                    aria-pressed={effectiveView === 'portfolio'}
                    onClick={() => setView('portfolio')}
                  >
                    Портфель
                  </button>
                )}
                {canDiscover && (
                  <button
                    type="button"
                    className={'tab' + (effectiveView === 'discover' ? ' tab--active' : '')}
                    aria-pressed={effectiveView === 'discover'}
                    onClick={() => setView('discover')}
                  >
                    Подбор
                  </button>
                )}
              </div>
            )}
            <div className="profile-summary">
              <span>Компания: {user.companyLabel}</span>
              <span>Регионы профиля: {discoverResult.regions.join(', ')}</span>
              <span>Свободно делянок: {profile.freePlots}</span>
              <span>Занято в работе: {commitments.inWorkPlots}</span>
              {showMoney ? (
                <span>
                  Бюджет: использовано {commitments.inWorkBudgetMln} из{' '}
                  {profile.freeCycleBudgetMln} млн ₽
                </span>
              ) : (
                <span>Бюджет: скрыто</span>
              )}
              <span>Горизонт: {profile.planningHorizonYears} лет</span>
            </div>
          </nav>

          <JourneyStepper steps={journeySteps} currentId={activeStepId} onSelect={setStepId} />

          <div className="step" key={activeStepId} ref={focusStepHeading}>
            {activeStepId === 'intent' && (
              <>
                <h2 tabIndex={-1}>{activeStepLabel}</h2>
                <RequireSection section={SECTIONS.ASSISTANT}>
                  <IntentForm profile={profile} />
                  <div className="panel">
                    <p className="muted">
                      Тот же разбор, что у ассистента (кнопка «Ассистент» в правом нижнем углу):
                      свободная формулировка → пара каталога, эффект и конфликт. Текст только
                      поясняет, числа считает ядро.
                    </p>
                  </div>
                </RequireSection>
              </>
            )}

            {activeStepId === 'prioritize' && (
              <>
                {effectiveView === 'portfolio' && (
                  <RequireSection section={SECTIONS.PORTFOLIO}>
                    <PortfolioView
                      result={portfolioResult}
                      plan={plan}
                      validation={validation}
                      onDecide={canDecide ? handleDecide : undefined}
                      planMs={planMeasured.ms}
                      showMoney={showMoney}
                    />
                  </RequireSection>
                )}
                {effectiveView === 'discover' && (
                  <RequireSection section={SECTIONS.DISCOVER}>
                    <DiscoverView
                      result={discoverResult}
                      plan={plan}
                      onDecide={canDecide ? handleDecide : undefined}
                      planMs={planMeasured.ms}
                      showMoney={showMoney}
                    />
                  </RequireSection>
                )}
              </>
            )}

            {activeStepId === 'justify' && (
              <>
                <h2 tabIndex={-1}>{activeStepLabel}</h2>
                <RequireSection section={SECTIONS.DEPENDENCIES}>
                  <DependenciesPanel dependencies={dependencies} />
                </RequireSection>
                <RequireSection section={SECTIONS.ECONOMICS}>
                  <EconomicsPanel report={economics} />
                </RequireSection>
              </>
            )}

            {activeStepId === 'data' && (
              <>
                <h2 tabIndex={-1}>{activeStepLabel}</h2>
                <RequireSection section={SECTIONS.DEFECTS}>
                  <DataDefectsPanel defects={defects} cards={planCandidates} />
                </RequireSection>
                <RequireSection section={SECTIONS.GLOSSARY}>
                  <GlossaryPanel />
                </RequireSection>
              </>
            )}
          </div>
        </>
      )}

      {effectiveTab === 'journal' && (
        <RequireSection section={SECTIONS.JOURNAL_SAVE}>
          <JournalPanel
            decisions={decisions}
            activeDecision={activeDecision}
            onAddObjection={(text) => void handleAddObjection(text)}
            onSelect={setActiveId}
            onExport={handleExport}
            onExportMarkdown={handleExportMarkdown}
          />
        </RequireSection>
      )}

      {effectiveTab === 'access' && (
        <>
          <RequireSection section={SECTIONS.ACCESS}>
            <AccessMatrixPanel />
          </RequireSection>
          <RequireSection section={SECTIONS.AUDIT}>
            <AuditLogPanel />
          </RequireSection>
        </>
      )}
      </main>

      {showAssistantFab && (
        <AssistantLauncher
          open={assistantState.status === 'open'}
          onToggle={() =>
            dispatchAssistant({
              type: 'toggle',
              mode: assistantConfig.mode,
              contextKey: assistantContext,
            })
          }
        />
      )}
    </div>
  );
}
