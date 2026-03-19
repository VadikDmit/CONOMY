import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus,
  Trash2,
} from 'lucide-react';
import { motion } from 'framer-motion';
import avatarImage from '../assets/Atlas.webp';
import { getGoalImage, GOAL_GALLERY_ITEMS } from '../utils/GoalImages';
import { PortfolioDistribution } from './PortfolioDistribution';
import { formatMonthsToDate } from '../utils/dateUtils';
import AddGoalModal from './AddGoalModal';
import VictoriaChatModal from './VictoriaChatModal';
import { aiApi } from '../api/aiApi';
import type { AiB2CSettings } from '../types/ai';
import type { BaseFormProps } from './recalculate-forms/SharedFields';
import InvestmentForm from './recalculate-forms/InvestmentForm';
import FinReserveForm from './recalculate-forms/FinReserveForm';
import PensionForm from './recalculate-forms/PensionForm';
import PassiveIncomeForm from './recalculate-forms/PassiveIncomeForm';
import PurchaseForm from './recalculate-forms/PurchaseForm';
import LifeInsuranceForm from './recalculate-forms/LifeInsuranceForm';
import RentForm from './recalculate-forms/RentForm';

export interface GoalCardSlot {
  label: string;
  value: string;
}

interface GoalResult {
  id: number;
  name: string;
  targetAmount: number;
  initialCapital: number;
  monthlyPayment: number;
  termMonths: number;
  goalType?: string;
  goalTypeId?: number;
  displaySlots: GoalCardSlot[];
  totalPremium?: number;
  risks?: any[];
  assets_allocation?: any[];
  portfolio_structure?: any;
  originalData?: any;
  targetMonthlyIncome?: number;
  yieldPercent?: number;
  initialInstruments?: any[];
  monthlyInstruments?: any[];
}

interface GoalSummaryView {
  mainLabel: string;
  mainValue: string;
  secondary: GoalCardSlot[];
  yieldPercent?: number;
  assetsAllocation?: any[];
}

interface ResultPageDesignProps {
  calculationData: any;
  client?: any;
  onAddGoal?: (goal: any) => void;
  onDeleteGoal?: (goalId: number) => void;
  onGoToReport?: () => void;
  onRecalculate?: (payload: any) => void;
  onRestart?: () => void;
  isCalculating?: boolean;
  aiSettings?: AiB2CSettings | null;
}

interface EditFormState {
  name: string;
  target_amount: number;
  term_months: number;
  initial_capital: number;
  ops_capital?: number;
  ipk_current?: number;
  desired_monthly_income?: number;
  risk_profile?: string;
  inflation_rate?: number;
  monthly_replenishment?: number;
  [key: string]: any;
}

const GoalRecalculateForm: React.FC<BaseFormProps & { goalTypeId?: number }> = ({
  editForm,
  setEditForm,
  formatCurrency,
  goalTypeId,
}) => {
  switch (goalTypeId) {
    // Пенсия (PENSION, ID=1)
    case 1:
      return (
        <PensionForm
          editForm={editForm}
          setEditForm={setEditForm}
          formatCurrency={formatCurrency}
        />
      );
    // Пассивный доход (PASSIVE_INCOME, ID=2)
    case 2:
      return (
        <PassiveIncomeForm
          editForm={editForm}
          setEditForm={setEditForm}
          formatCurrency={formatCurrency}
        />
      );
    // Инвестиции
    case 3:
      return (
        <InvestmentForm
          editForm={editForm}
          setEditForm={setEditForm}
          formatCurrency={formatCurrency}
        />
      );
    // Покупка (крупная цель)
    case 4:
      return (
        <PurchaseForm
          editForm={editForm}
          setEditForm={setEditForm}
          formatCurrency={formatCurrency}
        />
      );
    // Страхование жизни
    case 5:
      return (
        <LifeInsuranceForm
          editForm={editForm}
          setEditForm={setEditForm}
          formatCurrency={formatCurrency}
        />
      );
    // Финансовый резерв
    case 7:
      return (
        <FinReserveForm
          editForm={editForm}
          setEditForm={setEditForm}
          formatCurrency={formatCurrency}
        />
      );
    // Арендный доход
    case 8:
      return (
        <RentForm
          editForm={editForm}
          setEditForm={setEditForm}
          formatCurrency={formatCurrency}
        />
      );
    default:
      return (
        <InvestmentForm
          editForm={editForm}
          setEditForm={setEditForm}
          formatCurrency={formatCurrency}
        />
      );
  }
};

const ResultPageDesign: React.FC<ResultPageDesignProps> = ({
  calculationData,
  client,
  onAddGoal,
  onDeleteGoal,
  onGoToReport,
  onRecalculate,
  isCalculating,
  aiSettings,
}) => {
  const [editingGoal, setEditingGoal] = useState<GoalResult | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editForm, setEditForm] = useState<EditFormState>({
    name: '',
    target_amount: 0,
    term_months: 0,
    initial_capital: 0
  });
  const [snapshotForm, setSnapshotForm] = useState<EditFormState | null>(null);

  const [isChatModalOpen, setIsChatModalOpen] = useState(false);
  const [chatField] = useState<{ name: string; label: string; value: any } | null>(null);

  const [aiMessage, setAiMessage] = useState('');
  const [isAiTyping, setIsAiTyping] = useState(false);
  const [isAiExpanded, setIsAiExpanded] = useState(false);
  const [showInterface, setShowInterface] = useState(false);
  const aiEndRef = React.useRef<HTMLDivElement>(null);

  // Отдельный стейт для ИИ внутри модального окна пересчёта
  const [recalcAiMessage, setRecalcAiMessage] = useState('');
  const [isRecalcAiTyping, setIsRecalcAiTyping] = useState(false);
  const [isRecalcAiExpanded, setIsRecalcAiExpanded] = useState(false);

  // Ссылка для предотвращения повторного срабатывания на тот же расчет
  const lastCalculationRef = React.useRef<string>('');

  const assistantName = aiSettings?.display_name || 'Виктория';
  const assistantAvatar = aiSettings?.avatar_url || avatarImage;

  // Вспомогательная функция: общение с ИИ по этапам пересчёта цели (модальное окно)
  const sendRecalculateAi = useCallback(
    async (stage: 'recalculate' | 'recalculate2', payload: any) => {
      try {
        setIsRecalcAiTyping(true);
        setRecalcAiMessage('');
        const pretty = JSON.stringify(payload, null, 2);
        const prompt = stage === 'recalculate'
          ? [
            'Этап: recalculate.',
            'Вот JSON одной цели моего финансового плана.',
            'Кратко опиши, в каком она сейчас состоянии и на что больше всего влияет каждый параметр.',
            'Отвечай по-русски, простым языком, максимум 3–4 абзаца.',
            pretty,
          ].join('\n\n')
          : [
            'Этап: recalculate2.',
            'Вот как выглядела цель ДО изменений и как она выглядит ПОСЛЕ. Поле changed_fields показывает, какие параметры я крутил.',
            'Проанализируй, как эти изменения влияют на достижимость цели, платежи и риски. Дай 2–3 коротких наблюдения и один главный совет.',
            'Отвечай по-русски, без канцелярита.',
            pretty,
          ].join('\n\n');

        await aiApi.sendStreamingMessage('futurePFP', prompt, (chunk) => {
          setRecalcAiMessage(chunk);
        }, () => {
          setIsRecalcAiTyping(false);
        });
      } catch (err) {
        console.error('AI recalculate error', err);
        setIsRecalcAiTyping(false);
      }
    },
    []
  );

  // ПАТТЕРН: Синхронизация стейта с пропсами прямо в рендере для устранения "моргания"
  // Это гарантирует, что при получении новых данных мы СРАЗУ (в том же кадре) скроем интерфейс
  const [prevCalculationData, setPrevCalculationData] = useState(calculationData);
  if (calculationData !== prevCalculationData) {
    setPrevCalculationData(calculationData);
    setShowInterface(false);
    setAiMessage('');
    setIsAiTyping(true);
    setIsAiExpanded(false);
    // Это вызовет немедленный повторный рендер до того, как пользователь увидит "моргание"
  }

  useEffect(() => {
    const dataStr = JSON.stringify(calculationData);
    if (dataStr === lastCalculationRef.current) return;
    lastCalculationRef.current = dataStr;

    const startStreaming = async () => {
      setIsAiTyping(true);
      setShowInterface(false);
      setAiMessage(''); // Очищаем старое сообщение при новом расчете

      try {
        await aiApi.sendStreamingMessage(
          'futurePFP',
          'Я обновила расчеты с учетом твоих изменений. Посмотри, как теперь выглядит твой план!',
          (chunk) => setAiMessage(chunk),
          () => {
            setIsAiTyping(false);
            // Плавное появление интерфейса через секунду после окончания текста
            setTimeout(() => setShowInterface(true), 1000);
          }
        );
      } catch (err) {
        console.error('AI Streaming error', err);
        setAiMessage('Расчет готов! Давай посмотрим на обновленные цифры.');
        setIsAiTyping(false);
        setShowInterface(true);
      }
    };

    startStreaming();
  }, [calculationData]);

  useEffect(() => {
    if (showInterface) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [showInterface]);

  // Скроллим за текстом во время печати
  useEffect(() => {
    if (isAiTyping && aiEndRef.current) {
      aiEndRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'end'
      });
    }
  }, [aiMessage, isAiTyping]);

  const onSubmitEdit = useCallback(() => {
    if (!onRecalculate || !editingGoal) return;
    const goalPayload: any = { goal_id: editingGoal.id };
    let hasChanges = false;
    const changedFields: string[] = [];

    Object.keys(editForm).forEach(key => {
      const val = (editForm as any)[key];
      const snapVal = snapshotForm ? (snapshotForm as any)[key] : undefined;
      const isChanged = typeof val === 'number' && typeof snapVal === 'number'
        ? Math.abs(val - snapVal) > 0.01
        : String(val) !== String(snapVal);
      if (isChanged) {
        // Для PENSION (1) и PASSIVE_INCOME (2) главный вход — desired_monthly_income
        if ((editingGoal.goalTypeId === 1 || editingGoal.goalTypeId === 2) && key === 'target_amount') {
          goalPayload.desired_monthly_income = val;
          changedFields.push('desired_monthly_income');
        } else {
          goalPayload[key] = val;
          changedFields.push(key);
        }
        hasChanges = true;
      }
    });

    if (!hasChanges) {
      setEditingGoal(null);
      return;
    }

    // Скрываем интерфейс при пересчете
    setShowInterface(false);

    // Отправляем ИИ информацию о том, что именно поменялось
    const aiPayload = {
      stage: 'recalculate2',
      goal_id: editingGoal.id,
      changed_fields: changedFields,
      previous_values: snapshotForm,
      new_values: editForm,
      goal_raw: editingGoal.originalData,
    };
    sendRecalculateAi('recalculate2', aiPayload);

    onRecalculate(goalPayload);
  }, [onRecalculate, editingGoal, editForm, snapshotForm, sendRecalculateAi]);

  const calcRoot = calculationData || {};
  const calculatedGoals = Array.isArray(calcRoot.goals) ? calcRoot.goals : [];
  const consolidatedPortfolio = calcRoot?.summary?.consolidated_portfolio;
  const assetsAllocation = consolidatedPortfolio?.assets_allocation || [];
  const rawCashFlow = consolidatedPortfolio?.cash_flow_allocation || calcRoot?.cash_flow_allocation || [];
  const cashFlowAllocation = rawCashFlow.map((item: any) => {
    if (item.payment_frequency === 'annual') {
      return {
        ...item,
        amount: Math.round(item.amount / 12),
        name: `${item.name} (общ.${new Intl.NumberFormat('ru-RU', { compactDisplay: 'short', notation: 'compact' }).format(item.amount)})`
      };
    }
    return item;
  });


  const taxBenefitsSummary = calcRoot?.summary?.tax_benefits_summary;
  const taxPlanningLegacy = calcRoot.tax_planning;

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(value) + '₽';
  };

  const goalCards: GoalResult[] = (calculatedGoals as any[]).map((goalResult: any, index: number) => {
    const summary = goalResult?.summary || {};
    const details = goalResult?.details || {};
    const typeId = goalResult?.goal_type_id || 0;
    const fmt = (val: number | undefined) => val !== undefined ? formatCurrency(val) : '0₽';
    const fmtDate = (months: number | undefined) => months ? formatMonthsToDate(months) : '-';
    let displaySlots: GoalCardSlot[] = [];

    switch (typeId) {
      case 1:
      case 2: {
        const mainMonthly = summary.monthly_replenishment ?? details?.monthly_replenishment ?? 0;
        const desiredIncome = summary.desired_monthly_income ?? summary.target_amount_initial ?? summary.target_amount ?? 0;
        displaySlots = [
          { label: 'Ежем. пополнение', value: fmt(mainMonthly) },
          { label: 'Желаемый доход', value: fmt(desiredIncome) },
          { label: 'Первонач. капитал', value: fmt(summary.initial_capital) },
          { label: 'Срок', value: fmtDate(summary.target_months) },
        ];
        break;
      }
      case 3:
        displaySlots = [
          { label: 'Итоговый капитал', value: fmt(summary.projected_capital_at_end) },
          { label: 'Текущий капитал', value: fmt(summary.initial_capital) },
          { label: 'Ежем. пополнение', value: fmt(summary.monthly_replenishment) },
          { label: 'Срок', value: fmtDate(summary.target_months) },
        ];
        break;
      case 9: case 10: case 11: case 4: case 14:
        displaySlots = [
          { label: 'Стоимость сегодня', value: fmt(summary.target_amount_initial) },
          { label: 'Первонач. капитал', value: fmt(summary.initial_capital) },
          { label: 'Ежем. пополнение', value: fmt(summary.monthly_replenishment) },
          { label: 'Срок', value: fmtDate(summary.term_months || summary.target_months) },
        ];
        break;
      case 5: {
        const premium = summary.initial_capital || summary.premium || 0;
        displaySlots = [
          { label: 'Страховая сумма', value: fmt(summary.target_coverage) },
          { label: 'Взнос (год)', value: fmt(premium) },
          { label: 'Ежем. пополнение', value: fmt(Math.round(premium / 12)) },
          { label: 'Срок', value: fmtDate(summary.target_months) },
        ];
        break;
      }
      case 7:
        displaySlots = [
          { label: 'Итоговый капитал', value: fmt(summary.projected_capital_at_end) },
          { label: 'Накоплено (Сейчас)', value: fmt(summary.initial_capital) },
          { label: 'Ежем. пополнение', value: fmt(summary.monthly_replenishment) },
          { label: 'Срок', value: (summary.target_months || 0) + ' мес' },
        ];
        break;
      case 8:
        displaySlots = [
          { label: 'Ежем. доход', value: fmt(summary.projected_monthly_income) },
          { label: 'Капитал', value: fmt(summary.initial_capital) },
        ];
        break;
      default:
        displaySlots = [
          { label: 'Цель', value: fmt(summary.target_amount || summary.target_amount_initial) },
          { label: 'Срок', value: fmtDate(summary.target_months) },
        ];
    }

    const defaultTitle = GOAL_GALLERY_ITEMS.find(i => i.typeId === typeId)?.title;
    let mappedGoal = client?.goals?.find((g: any) => g.id === goalResult.goal_id) || client?.goals?.[index];
    const displayName = mappedGoal?.name || goalResult.goal_name || goalResult.name || defaultTitle || 'Цель';

    return {
      id: goalResult?.goal_id || 0,
      name: displayName,
      targetAmount: details.target_capital_required ?? details.target_amount ?? summary.target_amount ?? summary.target_amount_initial ?? 0,
      initialCapital: summary?.initial_capital || 0,
      monthlyPayment: summary?.monthly_replenishment ?? summary.monthly_payment ?? 0,
      termMonths: details?.term_months || summary?.term_months || 0,
      goalType: goalResult?.goal_type,
      goalTypeId: typeId,
      displaySlots,
      risks: details?.risks || [],
      assets_allocation:
        (summary?.assets_allocation as any[]) ||
        (details?.portfolio?.instruments as any[]) ||
        (details?.initial_instruments as any[]) ||
        [],
      portfolio_structure: goalResult?.portfolio_structure || summary?.portfolio_structure,
      yieldPercent:
        goalResult.accumulation_yield_percent ||
        details?.accumulation_yield_percent ||
        summary?.accumulation_yield_percent ||
        summary?.yield_percent ||
        0,
      initialInstruments: details?.initial_instruments || [],
      monthlyInstruments: details?.monthly_instruments || [],
      originalData: goalResult
    };
  });

  // Инициализируем форму при открытии модалки (editingGoal) и при обновлении расчёта (calculationData)
  useEffect(() => {
    if (!editingGoal) return;
    const updatedGoal = goalCards.find(g => g.id === editingGoal.id);
    if (!updatedGoal) return;
    const input = updatedGoal.originalData?.goal_input || {};
    const summary = updatedGoal.originalData?.summary || {};
    const details = updatedGoal.originalData?.details || {};
    // Берём значения в первую очередь из уже замапленной карточки (то, что реально пришло с бэка)
    const newSnapshot: EditFormState = {
      name: updatedGoal.name,
      target_amount: input.target_amount ?? details.target_amount ?? summary.target_amount ?? updatedGoal.targetAmount ?? 0,
      desired_monthly_income: input.desired_monthly_income ?? details.target_amount ?? summary.target_amount ?? 0,
      term_months: input.term_months ?? details.term_months ?? summary.term_months ?? summary.target_months ?? updatedGoal.termMonths ?? 0,
      initial_capital: input.initial_capital ?? summary.initial_capital ?? updatedGoal.initialCapital ?? 0,
      monthly_replenishment: input.monthly_replenishment ?? summary.monthly_replenishment ?? updatedGoal.monthlyPayment ?? 0,
      ops_capital: input.ops_capital ?? details.ops_capital ?? updatedGoal.originalData?.ops_capital ?? 0,
      ipk_current: input.ipk_current ?? details.state_pension?.ipk_current ?? details.ipk_current ?? updatedGoal.originalData?.ipk_current ?? 0,
      risk_profile: input.risk_profile ?? details.risk_profile ?? summary.risk_profile ?? 'BALANCED',
      inflation_rate:
        input.inflation_rate ??
        summary.inflation_rate ??
        details.inflation_rate ??
        updatedGoal.originalData?.inflation_rate ??
        0,
    };
    setSnapshotForm(newSnapshot);
    setEditForm(newSnapshot);
    // Обновляем карточку цели ТОЛЬКО когда реально поменялись ключевые поля,
    // чтобы не перетирать ввод пользователя во время движения ползунков
    if (
      editingGoal.monthlyPayment !== updatedGoal.monthlyPayment ||
      editingGoal.targetAmount !== updatedGoal.targetAmount ||
      editingGoal.initialCapital !== updatedGoal.initialCapital ||
      editingGoal.termMonths !== updatedGoal.termMonths ||
      (editingGoal.yieldPercent ?? 0) !== (updatedGoal.yieldPercent ?? 0)
    ) {
      setEditingGoal(updatedGoal);
    }
  }, [editingGoal, calculationData]);

  useEffect(() => {
    if (!editingGoal || !onRecalculate || isCalculating) return;
    let hasChanges = false;
    Object.keys(editForm).forEach(key => {
      const val = (editForm as any)[key] ?? (typeof (snapshotForm as any)?.[key] === 'number' ? 0 : '');
      const snapVal = (snapshotForm as any)?.[key] ?? (typeof (editForm as any)?.[key] === 'number' ? 0 : '');
      const isChanged = typeof val === 'number' && typeof snapVal === 'number'
        ? Math.abs(val - snapVal) > 1
        : String(val) !== String(snapVal);
      if (isChanged) hasChanges = true;
    });
    if (!hasChanges) return;
    const timer = setTimeout(() => onSubmitEdit(), 1000);
    return () => clearTimeout(timer);
  }, [editForm, snapshotForm, onRecalculate, isCalculating, onSubmitEdit]);

  const taxDeduction2026 = taxBenefitsSummary?.totals?.deduction_2026 || 0;
  const taxCofinancing2026 = taxBenefitsSummary?.totals?.cofinancing_2026 || 0;
  const taxTotalDeduction = taxBenefitsSummary?.totals?.total_deductions || taxPlanningLegacy?.total_deductions || 0;
  const taxTotalCofinancing = taxBenefitsSummary?.totals?.total_cofinancing || 0;

  const editingGoalSummary: GoalSummaryView | null = useMemo(() => {
    if (!editingGoal) return null;
    const slots = editingGoal.displaySlots || [];
    if (!slots.length) return null;

    const [main, ...rest] = slots;
    return {
      mainLabel: main.label,
      mainValue: main.value,
      secondary: rest.slice(0, 3),
      yieldPercent: editingGoal.yieldPercent,
      assetsAllocation: (editingGoal.assets_allocation || editingGoal.portfolio_structure || []).map((item: any) => ({
        asset_class: item.asset_class || item.name,
        weight_percent: item.weight_percent ?? item.share ?? item.weight ?? 0
      }))
    };
  }, [editingGoal]);

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#F9FAFB', fontFamily: "'Inter', sans-serif" }}>
      {/* Общий контейнер для выравнивания всей страницы */}
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '20px', width: '100%' }}>

        {/* Блок ИИ - Full Width within 1200px */}
        <section style={{
          width: '100%',
          marginBottom: '40px',
          background: '#FFFFFF',
          borderRadius: '32px',
          padding: '32px',
          boxShadow: 'var(--shadow-premium)',
          border: '1px solid rgba(0,0,0,0.05)',
          minHeight: '220px',
          display: 'flex',
          flexDirection: 'column'
        }}>
          <div style={{ display: 'flex', gap: '24px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div style={{ flexShrink: 0 }}>
              <div style={{
                width: '64px',
                height: '64px',
                borderRadius: '20px',
                overflow: 'hidden',
                background: '#fff',
                boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                border: '2px solid var(--primary)'
              }}>
                <img src={assistantAvatar} alt={assistantName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
            </div>

            <div style={{ flex: 1, minWidth: '300px' }}>
              <div
                style={{
                  fontSize: '18px',
                  lineHeight: '1.6',
                  color: '#1e293b',
                  marginBottom: '12px',
                  fontWeight: 500,
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    maxHeight: isAiExpanded ? 'none' : '6.5em', // ~4 строки
                    overflow: 'hidden',
                  }}
                >
                  {aiMessage}
                  {isAiTyping && <span className="streaming-cursor">|</span>}
                  <div ref={aiEndRef} style={{ height: '1px' }} />
                </div>
              </div>

              {aiMessage && aiMessage.length > 160 && (
                <button
                  type="button"
                  onClick={() => setIsAiExpanded(prev => !prev)}
                  style={{
                    border: 'none',
                    background: 'none',
                    padding: 0,
                    fontSize: '13px',
                    fontWeight: 600,
                    color: '#6b21a8',
                    cursor: 'pointer',
                  }}
                >
                  {isAiExpanded ? 'Свернуть' : 'Показать полностью'}
                </button>
              )}
            </div>
          </div>
        </section>

        {showInterface && (
          <motion.main
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            style={{ width: '100%' }}
          >
            {/* Портфели */}
            <PortfolioDistribution assetsAllocation={assetsAllocation} cashFlowAllocation={cashFlowAllocation} />

            {/* Налоговое планирование */}
            {(taxTotalDeduction > 0 || taxTotalCofinancing > 0) && (
              <section style={{
                background: '#FFFFFF',
                borderRadius: '24px',
                padding: '24px',
                marginBottom: '40px',
                boxShadow: '0px 4px 6px -1px rgba(0, 0, 0, 0.05)',
                border: '1px solid rgba(0,0,0,0.05)'
              }}>
                <h3 style={{ fontSize: '18px', fontWeight: '700', marginBottom: '20px', color: '#111827' }}>Налоговое планирование</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px' }}>
                  <div style={{ padding: '20px', background: '#f8fafc', borderRadius: '16px' }}>
                    <div style={{ fontSize: '13px', color: '#64748b', marginBottom: '4px' }}>Налоговый вычет (всего)</div>
                    <div style={{ fontSize: '20px', fontWeight: '800', color: '#0f172a' }}>{formatCurrency(taxTotalDeduction)}</div>
                    {taxDeduction2026 > 0 && <div style={{ fontSize: '12px', color: '#10b981', marginTop: '4px' }}>+{formatCurrency(taxDeduction2026)} в 2026 г.</div>}
                  </div>
                  <div style={{ padding: '20px', background: '#f8fafc', borderRadius: '16px' }}>
                    <div style={{ fontSize: '13px', color: '#64748b', marginBottom: '4px' }}>Гос. софинансирование</div>
                    <div style={{ fontSize: '20px', fontWeight: '800', color: '#0f172a' }}>{formatCurrency(taxTotalCofinancing)}</div>
                    {taxCofinancing2026 > 0 && <div style={{ fontSize: '12px', color: '#10b981', marginTop: '4px' }}>+{formatCurrency(taxCofinancing2026)} в 2026 г.</div>}
                  </div>
                </div>
              </section>
            )}

            {/* Сетка целей */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '24px', marginBottom: '40px' }}>
              {goalCards.map((goal) => (
                <div
                  key={goal.id}
                  style={{
                    background: `linear-gradient(180deg, rgba(0, 0, 0, 0.2) 0%, rgba(0, 0, 0, 0.8) 100%), url(${getGoalImage(goal.name, goal.goalTypeId || 0)}) center/cover no-repeat`,
                    borderRadius: '24px',
                    padding: '32px',
                    color: '#fff',
                    position: 'relative',
                    minHeight: '280px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    boxShadow: 'var(--shadow-premium)',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    overflow: 'hidden',
                  }}
                  onClick={() => {
                    setEditingGoal(goal);
                    const aiGoalPayload = {
                      stage: 'recalculate',
                      goal_id: goal.id,
                      goal_raw: goal.originalData,
                    };
                    sendRecalculateAi('recalculate', aiGoalPayload);
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-8px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  <div>
                    <h3 style={{ fontSize: '28px', fontWeight: '900', margin: '0 0 12px 0', textShadow: '0 2px 10px rgba(0,0,0,0.5)' }}>{goal.name}</h3>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '16px',
                      background: 'rgba(255,255,255,0.06)',
                      backdropFilter: 'blur(10px)',
                      padding: '20px',
                      borderRadius: '24px',
                      border: '1px solid rgba(255,255,255,0.18)',
                    }}
                  >
                    {goal.displaySlots.map((slot, idx) => (
                      <div key={idx} style={{ padding: '8px', borderRadius: '12px' }}>
                        <div
                          style={{
                            fontSize: '11px',
                            opacity: 0.7,
                            textTransform: 'uppercase',
                            marginBottom: '4px',
                            fontWeight: 600,
                          }}
                        >
                          {slot.label}
                        </div>
                        <div style={{ fontSize: '16px', fontWeight: '800' }}>{slot.value}</div>
                      </div>
                    ))}
                  </div>

                  {onDeleteGoal && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteGoal(goal.id);
                      }}
                      style={{
                        position: 'absolute',
                        top: '24px',
                        right: '24px',
                        background: 'rgba(255,255,255,0.15)',
                        border: '1px solid rgba(255,255,255,0.2)',
                        borderRadius: '14px',
                        width: '36px',
                        height: '36px',
                        color: '#fff',
                        cursor: 'pointer',
                        backdropFilter: 'blur(4px)',
                      }}
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>
              ))}

              <button
                onClick={() => setIsAddModalOpen(true)}
                style={{
                  borderRadius: '24px',
                  border: '2px dashed #E5E7EB',
                  background: '#F9FAFB',
                  minHeight: '280px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'var(--primary)';
                  e.currentTarget.style.background = '#fff';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = '#E5E7EB';
                  e.currentTarget.style.background = '#F9FAFB';
                }}
              >
                <Plus size={32} color="#C2185B" />
                <span style={{ color: '#C2185B', fontSize: '16px', fontWeight: '500' }}>+ Добавить цель</span>
              </button>
            </div>

            <div style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
              <button onClick={onGoToReport} style={{
                background: '#C2185B', color: '#fff', border: 'none', borderRadius: '100px', padding: '16px 48px',
                fontSize: '16px', fontWeight: '600', cursor: 'pointer', maxWidth: '300px', width: '100%', boxShadow: '0 4px 12px rgba(194,24,91,0.3)'
              }}>
                Перейти в отчет
              </button>
            </div>
          </motion.main>
        )}
      </div>

      <AddGoalModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAdd={(g) => {
          if (onAddGoal) onAddGoal(g);
          setIsAddModalOpen(false);
        }}
        clientContext={client}
      />

      {/* Модальное окно пересчёта цели */}
      {editingGoal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2500,
            background: 'rgba(15,23,42,0.55)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '960px',
              maxHeight: '90vh',
              background: '#ffffff',
              borderRadius: '32px',
              boxShadow: '0 24px 60px rgba(15,23,42,0.35)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                padding: '18px 24px',
                borderBottom: '1px solid #e5e7eb',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: 'linear-gradient(90deg,#f9fafb,#eef2ff)',
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: '11px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    color: '#9ca3af',
                    fontWeight: 700,
                    marginBottom: '2px',
                  }}
                >
                  Настройка цели
                </div>
                <div style={{ fontSize: '18px', fontWeight: 800, color: '#111827' }}>
                  {editingGoal.name}
                </div>
              </div>
              <button
                onClick={() => setEditingGoal(null)}
                style={{
                  borderRadius: '999px',
                  border: '1px solid #e5e7eb',
                  padding: '6px 12px',
                  fontSize: '12px',
                  background: '#ffffff',
                  cursor: 'pointer',
                  color: '#6b7280',
                  fontWeight: 600,
                }}
              >
                Закрыть
              </button>
            </div>

            {/* Единая прокручиваемая область: комментарий + ползунки */}
            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              {/* Верхняя часть — ИИ-комментарий по цели */}
              <div
                style={{
                  padding: '20px 24px',
                  borderBottom: '1px solid #e5e7eb',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  background: '#f9fafb',
                  flexShrink: 0,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '14px',
                      overflow: 'hidden',
                      boxShadow: '0 6px 14px rgba(15,23,42,0.18)',
                      border: '2px solid #e5e7eb',
                      flexShrink: 0,
                    }}
                  >
                    <img
                      src={assistantAvatar}
                      alt={assistantName}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </div>
                  <div>
                    <div
                      style={{
                        fontSize: '12px',
                        fontWeight: 800,
                        color: '#111827',
                      }}
                    >
                      {assistantName} анализирует изменения
                    </div>
                    <div style={{ fontSize: '11px', color: '#6b7280' }}>
                      Комментарии к этой конкретной цели.
                    </div>
                  </div>
                </div>
                <div
                  style={{
                    marginTop: '4px',
                    padding: '12px 14px',
                    borderRadius: '14px',
                    background: '#ffffff',
                    border: '1px solid #e5e7eb',
                    fontSize: '14px',
                    color: '#111827',
                    lineHeight: 1.5,
                  }}
                >
                  <div
                    style={{
                      maxHeight: isRecalcAiExpanded ? 'none' : '7.5em', // ~5 строк
                      overflow: 'hidden',
                    }}
                  >
                    {recalcAiMessage || 'Двигая ползунки ниже, ты увидишь здесь разбор, как меняется цель.'}
                    {isRecalcAiTyping && <span className="streaming-cursor">|</span>}
                  </div>
                  {recalcAiMessage && recalcAiMessage.length > 220 && (
                    <button
                      type="button"
                      onClick={() => setIsRecalcAiExpanded(prev => !prev)}
                      style={{
                        marginTop: '6px',
                        border: 'none',
                        background: 'none',
                        padding: 0,
                        fontSize: '12px',
                        fontWeight: 600,
                        color: '#6b21a8',
                        cursor: 'pointer',
                      }}
                    >
                      {isRecalcAiExpanded ? 'Свернуть' : 'Показать полностью'}
                    </button>
                  )}
                </div>
              </div>

              {/* Нижняя часть — параметры (слева) + результат и портфель (справа) */}
              <div
                style={{
                  padding: '20px 24px 24px 24px',
                  background: '#ffffff',
                  flexShrink: 0,
                }}
              >
                <div className="recalc-modal-layout" style={{ display: 'flex', gap: '24px', alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                  {/* Левая часть: ползунки / инпуты (≈ 3/4) */}
                  <div style={{ flex: 3, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '12px',
                        color: '#6b7280',
                        marginBottom: '12px',
                      }}
                    >
                      Меняй параметры — расчёт, комментарии и портфель обновятся автоматически.
                    </div>
                    <GoalRecalculateForm
                      editForm={editForm}
                      setEditForm={setEditForm}
                      formatCurrency={formatCurrency}
                      goalTypeId={editingGoal.goalTypeId}
                    />
                  </div>

                  {/* Правая часть: результат пересчёта + портфель (≈ 1/4) */}
                  <div style={{ flex: 2, minWidth: '260px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div
                      style={{
                        borderRadius: '20px',
                        border: '1px solid #e5e7eb',
                        padding: '16px 18px',
                        background: '#f9fafb',
                      }}
                    >
                      <div
                        style={{
                          fontSize: '11px',
                          textTransform: 'uppercase',
                          letterSpacing: '0.08em',
                          color: '#9ca3af',
                          fontWeight: 700,
                          marginBottom: '8px',
                        }}
                      >
                        Результат пересчёта
                      </div>
                      {editingGoalSummary ? (
                        <>
                          <div style={{ fontSize: '13px', color: '#6b7280', marginBottom: '4px' }}>
                            {editingGoalSummary.mainLabel}
                          </div>
                          <div
                            style={{
                              fontSize: '26px',
                              fontWeight: 800,
                              color: '#111827',
                              marginBottom: '10px',
                              lineHeight: 1.2,
                            }}
                          >
                            {editingGoalSummary.mainValue}
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            {editingGoalSummary.secondary.map((slot, idx) => (
                              <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#6b7280' }}>
                                <span>{slot.label}</span>
                                <span style={{ fontWeight: 600, color: '#111827' }}>{slot.value}</span>
                              </div>
                            ))}
                          </div>
                        </>
                      ) : (
                        <div style={{ fontSize: '13px', color: '#9ca3af' }}>
                          Результат появится после пересчёта цели.
                        </div>
                      )}
                    </div>

                    <div
                      style={{
                        borderRadius: '20px',
                        border: '1px solid #e5e7eb',
                        padding: '16px 18px',
                        background: '#ffffff',
                      }}
                    >
                      <div
                        style={{
                          fontSize: '11px',
                          textTransform: 'uppercase',
                          letterSpacing: '0.08em',
                          color: '#9ca3af',
                          fontWeight: 700,
                          marginBottom: '8px',
                        }}
                      >
                        Портфель под цель
                      </div>
                      {editingGoalSummary?.yieldPercent !== undefined && (
                        <div style={{ marginBottom: '8px' }}>
                          <div style={{ fontSize: '12px', color: '#6b7280' }}>Ожидаемая доходность</div>
                          <div style={{ fontSize: '16px', fontWeight: 700, color: '#111827' }}>
                            {editingGoalSummary.yieldPercent.toFixed(1)}% годовых
                          </div>
                        </div>
                      )}

                      {editingGoalSummary?.assetsAllocation && editingGoalSummary.assetsAllocation.length > 0 ? (
                        <div style={{ marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '2px' }}>Структура портфеля</div>
                          {editingGoalSummary.assetsAllocation.slice(0, 4).map((item: any, idx: number) => (
                            <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#4b5563' }}>
                              <span>{item.asset_class || item.name || 'Класс актива'}</span>
                              <span style={{ fontWeight: 600 }}>{(item.weight_percent ?? item.weight ?? 0).toFixed(1)}%</span>
                            </div>
                          ))}
                          {editingGoalSummary.assetsAllocation.length > 4 && (
                            <div style={{ fontSize: '11px', color: '#9ca3af', marginTop: '2px' }}>и ещё {editingGoalSummary.assetsAllocation.length - 4}…</div>
                          )}
                        </div>
                      ) : (
                        <div style={{ fontSize: '13px', color: '#9ca3af' }}>
                          Детали портфеля по этой цели появятся после полного расчёта.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Локальные стили для адаптивной раскладки модалки пересчёта */}
            <style>
              {`
                @media (max-width: 768px) {
                  .recalc-modal-layout {
                    flex-direction: column !important;
                  }
                }
              `}
            </style>
          </div>
        </div>
      )}

      <VictoriaChatModal
        isOpen={isChatModalOpen}
        onClose={() => setIsChatModalOpen(false)}
        goal={editingGoal}
        fieldName={chatField?.name || ''}
        fieldLabel={chatField?.label || ''}
        currentValue={chatField?.value}
        onUpdate={(val) => {
          if (editingGoal && chatField) {
            setEditForm(prev => ({ ...prev, [chatField.name]: val }));
            onSubmitEdit();
          }
        }}
      />
    </div>
  );
};

export default ResultPageDesign;
