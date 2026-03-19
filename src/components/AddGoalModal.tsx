import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, ChevronLeft, Loader2 } from 'lucide-react';
import { GOAL_GALLERY_ITEMS } from '../utils/GoalImages';
import { formatMonthsToDate } from '../utils/dateUtils';
import { aiApi, AI_B2C_STAGE_ADD_TARGET } from '../api/aiApi';
import type { Client } from '../types/client';
import avatarImage from '../assets/Atlas.webp';
import { API_BASE_URL } from '../api/clientApi';

type Phase = 'ai' | 'gallery' | 'form';

interface AddGoalModalProps {
    isOpen: boolean;
    onClose: () => void;
    onAdd: (goal: any) => void;
    /** Текущий клиент / план — в сообщение для стадии addTarget (контекст целей) */
    clientContext?: Client | null;
}

function buildAddTargetMessage(client: Client | null | undefined): string {
    const goals = client?.goals?.map((g) => ({
        id: g.id,
        name: g.name,
        goal_type_id: g.goal_type_id,
    })) ?? [];
    return JSON.stringify({
        event: 'add_target_start',
        client_id: client?.id,
        first_name: client?.first_name,
        existing_goals: goals,
        goals_count: goals.length,
    });
}

const AddGoalModal: React.FC<AddGoalModalProps> = ({ isOpen, onClose, onAdd, clientContext }) => {
    const [phase, setPhase] = useState<Phase>('ai');
    const [aiIntroText, setAiIntroText] = useState('');
    const [aiStreaming, setAiStreaming] = useState(false);
    const [aiError, setAiError] = useState<string | null>(null);

    const [selectedType, setSelectedType] = useState<(typeof GOAL_GALLERY_ITEMS)[0] | null>(null);

    const [formData, setFormData] = useState({
        target_amount: 3000000,
        term_months: 60,
        initial_capital: 0,
        desired_monthly_income: 100000,
        inflation_rate: 5.6,
        monthly_replenishment: 0,
    });

    const clientRef = useRef(clientContext);
    clientRef.current = clientContext;
    const streamSessionRef = useRef(0);

    const resetLocalState = useCallback(() => {
        setPhase('ai');
        setAiIntroText('');
        setAiStreaming(false);
        setAiError(null);
        setSelectedType(null);
        setFormData({
            target_amount: 3000000,
            term_months: 60,
            initial_capital: 0,
            desired_monthly_income: 100000,
            inflation_rate: 5.6,
            monthly_replenishment: 0,
        });
    }, []);

    const runAddTargetStream = useCallback(async () => {
        if (!API_BASE_URL) {
            setAiError('Не настроен NEXT_PUBLIC_API_URL — запрос к ИИ невозможен.');
            setAiStreaming(false);
            setPhase('gallery');
            return;
        }

        const session = ++streamSessionRef.current;

        setAiError(null);
        setAiIntroText('');
        setAiStreaming(true);
        setPhase('ai');

        const message = buildAddTargetMessage(clientRef.current ?? undefined);

        try {
            // Важно: стадия addTarget всегда уходит в теле POST как `stage` (требование бэка)
            await aiApi.sendStreamingMessage(
                AI_B2C_STAGE_ADD_TARGET,
                message,
                (chunk) => {
                    if (streamSessionRef.current !== session) return;
                    setAiIntroText(chunk);
                },
                (full) => {
                    if (streamSessionRef.current !== session) return;
                    setAiIntroText(full);
                    setAiStreaming(false);
                    setPhase('gallery');
                }
            );
        } catch (e: any) {
            console.error('[addTarget] stream failed', e);
            if (streamSessionRef.current !== session) return;
            setAiStreaming(false);
            setAiError(e?.message || 'Не удалось получить ответ ИИ. Можно выбрать цель вручную.');
        }
    }, []);

    useEffect(() => {
        if (!isOpen) {
            streamSessionRef.current += 1;
            resetLocalState();
            return;
        }
        void runAddTargetStream();
        return () => {
            streamSessionRef.current += 1;
        };
    }, [isOpen, runAddTargetStream, resetLocalState]);

    const handleClose = () => {
        resetLocalState();
        onClose();
    };

    const handleSelectType = (type: (typeof GOAL_GALLERY_ITEMS)[0]) => {
        setSelectedType(type);
        setPhase('form');
        if (type.typeId === 1 || type.typeId === 2) {
            setFormData((prev) => ({
                ...prev,
                desired_monthly_income: 100000,
                term_months: type.typeId === 1 ? 0 : 120,
            }));
        } else if (type.typeId === 8) {
            setFormData((prev) => ({
                ...prev,
                initial_capital: 1000000,
                monthly_replenishment: 0,
            }));
        } else if (type.typeId === 7) {
            setFormData((prev) => ({
                ...prev,
                initial_capital: 200000,
                monthly_replenishment: 10000,
                term_months: 12,
            }));
        } else {
            setFormData((prev) => ({
                ...prev,
                target_amount: 3000000,
                term_months: 60,
            }));
        }
    };

    const handleSubmit = () => {
        if (!selectedType) return;
        const goalPayload: Record<string, unknown> = {
            goal_type_id: selectedType.typeId,
            name: selectedType.title,
            ...formData,
        };
        // Рента (8): только капитал, без срока/пополнения/желаемого дохода
        if (selectedType.typeId === 8) {
            goalPayload.term_months = 0;
            goalPayload.monthly_replenishment = 0;
            goalPayload.desired_monthly_income = 0;
        }
        onAdd(goalPayload);
        handleClose();
    };

    if (!isOpen) return null;

    const maxWidth = phase === 'gallery' ? '960px' : phase === 'ai' ? '720px' : '600px';

    return (
        <div
            style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: 3000,
                backgroundColor: 'rgba(0,0,0,0.7)',
                backdropFilter: 'blur(10px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '20px',
            }}
        >
            <div
                style={{
                    background: '#fff',
                    borderRadius: '32px',
                    width: '100%',
                    maxWidth,
                    maxHeight: '90vh',
                    overflowY: 'auto',
                    position: 'relative',
                    boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)',
                    padding: '40px',
                }}
            >
                <button
                    type="button"
                    onClick={handleClose}
                    style={{
                        position: 'absolute',
                        top: '24px',
                        right: '24px',
                        border: 'none',
                        background: '#f3f4f6',
                        borderRadius: '50%',
                        width: '40px',
                        height: '40px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 2,
                    }}
                >
                    <X size={20} />
                </button>

                {/* --- Фаза ИИ: стадия addTarget уже ушла на бэк --- */}
                {phase === 'ai' && (
                    <div>
                        <h2 style={{ fontSize: '26px', fontWeight: '800', marginBottom: '8px', color: '#111', paddingRight: '48px' }}>
                            Новая цель
                        </h2>
                        <p style={{ fontSize: '14px', color: '#6b7280', marginBottom: '28px' }}>
                            Подбираем формулировку и подсказки под ваш план…
                        </p>
                        <div
                            style={{
                                display: 'flex',
                                flexDirection: 'row',
                                alignItems: 'flex-start',
                                gap: '24px',
                                marginBottom: '24px',
                            }}
                        >
                            <div
                                style={{
                                    width: '96px',
                                    height: '96px',
                                    minWidth: '96px',
                                    borderRadius: '22px',
                                    overflow: 'hidden',
                                    boxShadow: '0 8px 24px rgba(0,0,0,0.1)',
                                    background: '#fff',
                                }}
                            >
                                <img src={avatarImage} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            </div>
                            <div
                                style={{
                                    flex: 1,
                                    background: '#fff',
                                    borderRadius: '24px',
                                    borderTopLeftRadius: '6px',
                                    padding: '24px',
                                    fontSize: '17px',
                                    lineHeight: 1.55,
                                    color: '#1F2937',
                                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.06)',
                                    border: '1px solid #f3f4f6',
                                    minHeight: '120px',
                                }}
                            >
                                {aiIntroText || (aiStreaming ? '' : '…')}
                                {aiStreaming && (
                                    <span
                                        style={{
                                            display: 'inline-block',
                                            width: '10px',
                                            height: '1.1em',
                                            marginLeft: '2px',
                                            background: '#E91E63',
                                            verticalAlign: 'text-bottom',
                                            animation: 'addGoalBlink 1s step-end infinite',
                                        }}
                                    />
                                )}
                                <style>{`
                  @keyframes addGoalBlink { 50% { opacity: 0; } }
                `}</style>
                            </div>
                        </div>
                        {aiStreaming && !aiIntroText && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#6b7280', fontSize: '14px' }}>
                                <Loader2 className="animate-spin" size={18} /> Связь с ИИ…
                            </div>
                        )}
                        {aiError && (
                            <div
                                style={{
                                    marginTop: '20px',
                                    padding: '16px',
                                    borderRadius: '16px',
                                    background: '#fef2f2',
                                    border: '1px solid #fecaca',
                                    color: '#b91c1c',
                                    fontSize: '14px',
                                }}
                            >
                                {aiError}
                                <div style={{ display: 'flex', gap: '12px', marginTop: '14px', flexWrap: 'wrap' }}>
                                    <button
                                        type="button"
                                        className="btn-primary"
                                        onClick={() => void runAddTargetStream()}
                                        style={{ padding: '10px 20px', borderRadius: '12px', fontSize: '14px', fontWeight: '700' }}
                                    >
                                        Повторить запрос к ИИ
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setAiError(null);
                                            setPhase('gallery');
                                        }}
                                        style={{
                                            padding: '10px 20px',
                                            borderRadius: '12px',
                                            fontSize: '14px',
                                            fontWeight: '600',
                                            border: '1px solid #e5e7eb',
                                            background: '#fff',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        К выбору цели
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* --- Галерея как в онбординге --- */}
                {phase === 'gallery' && (
                    <>
                        <h2 style={{ fontSize: '28px', fontWeight: '800', marginBottom: '8px', color: '#111', paddingRight: '48px' }}>
                            Выберите тип цели
                        </h2>
                        <p style={{ fontSize: '15px', color: '#6b7280', marginBottom: '24px', maxWidth: '640px' }}>
                            {aiIntroText ? aiIntroText.trim() : 'Выберите цель, которую хотите добавить к плану.'}
                        </p>
                        <div className="goalsContainer" style={{ padding: '12px 0' }}>
                            {GOAL_GALLERY_ITEMS.map((item) => (
                                <div
                                    key={item.id}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => handleSelectType(item)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            handleSelectType(item);
                                        }
                                    }}
                                    className="goalCard"
                                >
                                    <div className="goalCard__title">{item.title}</div>
                                    <img src={item.image} alt="" className="goalCard__image" />
                                </div>
                            ))}
                        </div>
                    </>
                )}

                {/* --- Параметры --- */}
                {phase === 'form' && selectedType && (
                    <>
                        <button
                            type="button"
                            onClick={() => {
                                setSelectedType(null);
                                setPhase('gallery');
                            }}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                background: 'none',
                                border: 'none',
                                color: '#666',
                                cursor: 'pointer',
                                marginBottom: '24px',
                                fontSize: '14px',
                                fontWeight: '600',
                            }}
                        >
                            <ChevronLeft size={16} /> Назад к выбору типа
                        </button>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '24px', marginBottom: '32px' }}>
                            <img
                                src={selectedType.image}
                                style={{
                                    width: '100px',
                                    height: '100px',
                                    borderRadius: '24px',
                                    objectFit: 'cover',
                                    boxShadow: '0 8px 16px rgba(0,0,0,0.1)',
                                }}
                                alt=""
                            />
                            <div>
                                <div
                                    style={{
                                        fontSize: '12px',
                                        color: '#C2185B',
                                        fontWeight: '800',
                                        textTransform: 'uppercase',
                                        letterSpacing: '1px',
                                        marginBottom: '4px',
                                    }}
                                >
                                    Параметры цели
                                </div>
                                <h2 style={{ fontSize: '32px', fontWeight: '800', margin: 0, color: '#111' }}>{selectedType.title}</h2>
                            </div>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
                            {(selectedType.typeId === 1 || selectedType.typeId === 2) && (
                                <div>
                                    <label style={{ display: 'block', fontWeight: '700', marginBottom: '10px', color: '#444' }}>
                                        Желаемый доход (₽/мес)
                                    </label>
                                    <input
                                        type="number"
                                        value={formData.desired_monthly_income}
                                        onChange={(e) => setFormData({ ...formData, desired_monthly_income: +e.target.value })}
                                        style={{
                                            width: '100%',
                                            padding: '16px',
                                            borderRadius: '16px',
                                            border: '2px solid #eee',
                                            fontSize: '16px',
                                            outline: 'none',
                                        }}
                                        onFocus={(e) => (e.currentTarget.style.borderColor = '#C2185B')}
                                        onBlur={(e) => (e.currentTarget.style.borderColor = '#eee')}
                                    />
                                </div>
                            )}

                            {(selectedType.typeId === 2 ||
                                selectedType.typeId === 3 ||
                                selectedType.typeId === 4 ||
                                selectedType.typeId === 5 ||
                                selectedType.typeId === 7) && (
                                <div>
                                    <label style={{ display: 'block', fontWeight: '700', marginBottom: '10px', color: '#444' }}>
                                        Срок (мес)
                                    </label>
                                    <input
                                        type="number"
                                        value={formData.term_months}
                                        onChange={(e) => setFormData({ ...formData, term_months: +e.target.value })}
                                        style={{
                                            width: '100%',
                                            padding: '16px',
                                            borderRadius: '16px',
                                            border: '2px solid #eee',
                                            fontSize: '16px',
                                            outline: 'none',
                                        }}
                                        onFocus={(e) => (e.currentTarget.style.borderColor = '#C2185B')}
                                        onBlur={(e) => (e.currentTarget.style.borderColor = '#eee')}
                                    />
                                    <div style={{ marginTop: '6px', fontSize: '14px', color: '#C2185B', fontWeight: '600' }}>
                                        ≈ {formatMonthsToDate(formData.term_months)}
                                    </div>
                                </div>
                            )}

                            {(selectedType.typeId === 3 || selectedType.typeId === 7 || selectedType.typeId === 8) && (
                                <div>
                                    <label style={{ display: 'block', fontWeight: '700', marginBottom: '10px', color: '#444' }}>
                                        Первоначальный капитал (₽)
                                    </label>
                                    <input
                                        type="number"
                                        value={formData.initial_capital}
                                        onChange={(e) => setFormData({ ...formData, initial_capital: +e.target.value })}
                                        style={{
                                            width: '100%',
                                            padding: '16px',
                                            borderRadius: '16px',
                                            border: '2px solid #eee',
                                            fontSize: '16px',
                                            outline: 'none',
                                        }}
                                        onFocus={(e) => (e.currentTarget.style.borderColor = '#C2185B')}
                                        onBlur={(e) => (e.currentTarget.style.borderColor = '#eee')}
                                    />
                                </div>
                            )}

                            {(selectedType.typeId === 3 || selectedType.typeId === 7) && (
                                <div>
                                    <label style={{ display: 'block', fontWeight: '700', marginBottom: '10px', color: '#444' }}>
                                        Ежемесячное пополнение (₽)
                                    </label>
                                    <input
                                        type="number"
                                        value={formData.monthly_replenishment}
                                        onChange={(e) => setFormData({ ...formData, monthly_replenishment: +e.target.value })}
                                        style={{
                                            width: '100%',
                                            padding: '16px',
                                            borderRadius: '16px',
                                            border: '2px solid #eee',
                                            fontSize: '16px',
                                            outline: 'none',
                                        }}
                                        onFocus={(e) => (e.currentTarget.style.borderColor = '#C2185B')}
                                        onBlur={(e) => (e.currentTarget.style.borderColor = '#eee')}
                                    />
                                </div>
                            )}

                            {selectedType.typeId === 4 && (
                                <div>
                                    <label style={{ display: 'block', fontWeight: '700', marginBottom: '10px', color: '#444' }}>
                                        Стоимость сегодня (₽)
                                    </label>
                                    <input
                                        type="number"
                                        value={formData.target_amount}
                                        onChange={(e) => setFormData({ ...formData, target_amount: +e.target.value })}
                                        style={{
                                            width: '100%',
                                            padding: '16px',
                                            borderRadius: '16px',
                                            border: '2px solid #eee',
                                            fontSize: '16px',
                                            outline: 'none',
                                        }}
                                        onFocus={(e) => (e.currentTarget.style.borderColor = '#C2185B')}
                                        onBlur={(e) => (e.currentTarget.style.borderColor = '#eee')}
                                    />
                                </div>
                            )}

                            {selectedType.typeId === 5 && (
                                <div>
                                    <label style={{ display: 'block', fontWeight: '700', marginBottom: '10px', color: '#444' }}>
                                        Страховая сумма (₽)
                                    </label>
                                    <input
                                        type="number"
                                        value={formData.target_amount}
                                        onChange={(e) => setFormData({ ...formData, target_amount: +e.target.value })}
                                        style={{
                                            width: '100%',
                                            padding: '16px',
                                            borderRadius: '16px',
                                            border: '2px solid #eee',
                                            fontSize: '16px',
                                            outline: 'none',
                                        }}
                                        onFocus={(e) => (e.currentTarget.style.borderColor = '#C2185B')}
                                        onBlur={(e) => (e.currentTarget.style.borderColor = '#eee')}
                                    />
                                </div>
                            )}

                            <button
                                type="button"
                                onClick={handleSubmit}
                                style={{
                                    marginTop: '16px',
                                    background: 'linear-gradient(135deg, #C2185B 0%, #E91E63 100%)',
                                    color: '#fff',
                                    border: 'none',
                                    padding: '20px',
                                    borderRadius: '100px',
                                    fontWeight: '800',
                                    fontSize: '18px',
                                    cursor: 'pointer',
                                    boxShadow: '0 8px 16px rgba(194, 24, 91, 0.3)',
                                    transition: 'all 0.2s',
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.02)')}
                                onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
                            >
                                Создать цель
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default AddGoalModal;
