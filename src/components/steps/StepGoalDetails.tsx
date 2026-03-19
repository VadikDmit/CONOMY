import React, { useState } from 'react';
import type { ClientGoal } from '../../types/client';

interface StepGoalDetailsProps {
    goal: ClientGoal; // The goal being edited
    onSave: (updatedGoal: ClientGoal) => void;
    onCancel: () => void;
}

const StepGoalDetails: React.FC<StepGoalDetailsProps> = ({ goal, onSave, onCancel }) => {
    // Local state for the goal being edited
    const [localGoal, setLocalGoal] = useState<ClientGoal>({ ...goal });

    // Constants for configuration
    const isLifeGoal = localGoal.goal_type_id === 5; // Assuming 5 is Life/Safety
    const isPassiveIncome = localGoal.goal_type_id === 2; // Passive Income
    const isPension = localGoal.goal_type_id === 1; // Pension (как Пассивный доход)
    const isRent = localGoal.goal_type_id === 8; // RENT
    const isFinReserve = localGoal.goal_type_id === 7; // FIN_RESERVE

    const formatNumber = (val: number | undefined) =>
        new Intl.NumberFormat('ru-RU').format(Math.round(val || 0));

    const handleFormattedInput = (raw: string, field: keyof ClientGoal) => {
        const num = parseInt(raw.replace(/\s/g, ''), 10);
        handleChange(field, isNaN(num) ? 0 : num);
    };

    const handleSave = () => {
        onSave(localGoal);
    };

    const handleChange = (field: keyof ClientGoal, value: any) => {
        setLocalGoal(prev => {
            const updated = { ...prev, [field]: value };

            // Auto-calculate Inflation if term changes
            if (field === 'term_months') {
                const years = value / 12;
                let newInflation = 4.8;
                if (years < 3) newInflation = 7;
                else if (years < 5) newInflation = 6;
                else if (years < 10) newInflation = 5.6;
                // else >= 10 -> 4.8

                updated.inflation_rate = newInflation;
            }
            return updated;
        });
    };

    return (
        <div style={{
            background: 'var(--card-bg)',
            backdropFilter: 'blur(20px)',
            padding: '32px',
            borderRadius: '20px',
            border: '1px solid var(--border-color)',
            boxShadow: 'var(--shadow-soft)'
        }}>
            <h3 style={{
                marginBottom: '24px',
                color: 'var(--text-main)',
                fontSize: '28px',
                fontWeight: '700'
            }}>
                {isLifeGoal ? 'Параметры страхования' : `Параметры цели "${localGoal.name}"`}
            </h3>

            {/* Life Insurance Specific Fields */}
            {isLifeGoal && (
                <>
                    <div className="input-group">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <label className="label" style={{ marginBottom: 0 }}>Страховая сумма (Лимит)</label>
                            <input
                                type="text"
                                value={formatNumber(localGoal.insurance_limit || localGoal.target_amount)}
                                onChange={(e) => {
                                    const num = parseInt(e.target.value.replace(/\s/g, ''), 10) || 0;
                                    setLocalGoal(prev => ({
                                        ...prev,
                                        insurance_limit: num,
                                        target_amount: num
                                    }));
                                }}
                                placeholder="Например: 10 000 000"
                                style={{
                                    fontWeight: 700,
                                    fontSize: '18px',
                                    textAlign: 'right',
                                    padding: '6px 10px',
                                    borderRadius: '8px',
                                    border: '1px solid var(--border-color)',
                                    width: '200px'
                                }}
                            />
                        </div>
                        <span className="hint">Сумма, которую выплатят при наступлении страхового случая</span>
                    </div>

                    <div className="input-group">
                        <label className="label">Срок страхования (лет)</label>
                        <input
                            type="number"
                            value={Math.floor((localGoal.term_months || 0) / 12) || ''}
                            onChange={(e) => handleChange('term_months', Number(e.target.value) * 12)}
                            placeholder="Например: 20"
                        />
                    </div>
                </>
            )}

            {/* RENT Goal Fields */}
            {isRent && (
                <>
                    <div className="input-group">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <label className="label" style={{ marginBottom: 0 }}>Капитал</label>
                            <input
                                type="text"
                                value={formatNumber(localGoal.initial_capital)}
                                onChange={(e) => handleFormattedInput(e.target.value, 'initial_capital')}
                                placeholder="Например: 5 000 000"
                                style={{
                                    fontWeight: 700,
                                    fontSize: '18px',
                                    textAlign: 'right',
                                    padding: '6px 10px',
                                    borderRadius: '8px',
                                    border: '1px solid var(--border-color)',
                                    width: '200px'
                                }}
                            />
                        </div>
                        <span className="hint">Сумма капитала, с которого будет получаться рента</span>
                    </div>

                    <div className="input-group">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <label className="label" style={{ marginBottom: 0 }}>Ежемесячное пополнение</label>
                            <input
                                type="text"
                                value={formatNumber(localGoal.monthly_replenishment)}
                                onChange={(e) => handleFormattedInput(e.target.value, 'monthly_replenishment')}
                                placeholder="0"
                                style={{
                                    fontWeight: 700,
                                    fontSize: '18px',
                                    textAlign: 'right',
                                    padding: '6px 10px',
                                    borderRadius: '8px',
                                    border: '1px solid var(--border-color)',
                                    width: '200px'
                                }}
                            />
                        </div>
                        <span className="hint">Сумма, которую вы планируете добавлять ежемесячно</span>
                    </div>
                </>
            )}

            {/* FIN_RESERVE Goal Fields */}
            {isFinReserve && (
                <>
                    <div className="input-group">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <label className="label" style={{ marginBottom: 0 }}>Начальный капитал</label>
                            <input
                                type="text"
                                value={formatNumber(localGoal.initial_capital)}
                                onChange={(e) => handleFormattedInput(e.target.value, 'initial_capital')}
                                placeholder="Например: 300 000"
                                style={{
                                    fontWeight: 700,
                                    fontSize: '18px',
                                    textAlign: 'right',
                                    padding: '6px 10px',
                                    borderRadius: '8px',
                                    border: '1px solid var(--border-color)',
                                    width: '200px'
                                }}
                            />
                        </div>
                        <span className="hint">Начальная сумма для финрезерва</span>
                    </div>

                    <div className="input-group">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <label className="label" style={{ marginBottom: 0 }}>Ежемесячное пополнение</label>
                            <input
                                type="text"
                                value={formatNumber(localGoal.monthly_replenishment)}
                                onChange={(e) => handleFormattedInput(e.target.value, 'monthly_replenishment')}
                                placeholder="0"
                                style={{
                                    fontWeight: 700,
                                    fontSize: '18px',
                                    textAlign: 'right',
                                    padding: '6px 10px',
                                    borderRadius: '8px',
                                    border: '1px solid var(--border-color)',
                                    width: '200px'
                                }}
                            />
                        </div>
                        <span className="hint">Сумма, которую вы планируете добавлять ежемесячно (опционально)</span>
                    </div>
                </>
            )}

            {/* PENSION Goal Fields (без срока) */}
            {isPension && (
                <>
                    <div className="input-group">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <label className="label" style={{ marginBottom: 0 }}>Желаемый ежемесячный доход</label>
                            <input
                                type="text"
                                value={formatNumber(localGoal.desired_monthly_income)}
                                onChange={(e) => handleFormattedInput(e.target.value, 'desired_monthly_income')}
                                placeholder="0"
                                style={{
                                    fontWeight: 700,
                                    fontSize: '18px',
                                    textAlign: 'right',
                                    padding: '6px 10px',
                                    borderRadius: '8px',
                                    border: '1px solid var(--border-color)',
                                    width: '200px'
                                }}
                            />
                        </div>
                        <span className="hint">Сумма, которую вы хотите получать ежемесячно</span>
                    </div>

                    <div className="input-group">
                        <label className="label">Инфляция (%)</label>
                        <input
                            type="number"
                            value={localGoal.inflation_rate || 10}
                            onChange={(e) => handleChange('inflation_rate', Number(e.target.value))}
                        />
                    </div>
                </>
            )}

            {/* PASSIVE_INCOME Goal Fields (со сроком) */}
            {isPassiveIncome && (
                <>
                    <div className="input-group">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <label className="label" style={{ marginBottom: 0 }}>Желаемый ежемесячный доход</label>
                            <input
                                type="text"
                                value={formatNumber(localGoal.desired_monthly_income)}
                                onChange={(e) => handleFormattedInput(e.target.value, 'desired_monthly_income')}
                                placeholder="0"
                                style={{
                                    fontWeight: 700,
                                    fontSize: '18px',
                                    textAlign: 'right',
                                    padding: '6px 10px',
                                    borderRadius: '8px',
                                    border: '1px solid var(--border-color)',
                                    width: '200px'
                                }}
                            />
                        </div>
                        <span className="hint">Сумма, которую вы хотите получать ежемесячно</span>
                    </div>

                    <div className="input-group">
                        <label className="label">Срок (лет)</label>
                        <input
                            type="number"
                            value={Math.floor((localGoal.term_months || 0) / 12) || ''}
                            onChange={(e) => handleChange('term_months', Number(e.target.value) * 12)}
                            placeholder="10"
                        />
                    </div>

                    <div className="input-group">
                        <label className="label">Инфляция (%)</label>
                        <input
                            type="number"
                            value={localGoal.inflation_rate || 10}
                            onChange={(e) => handleChange('inflation_rate', Number(e.target.value))}
                        />
                    </div>
                </>
            )}

            {/* Standard Goal Fields (Investment, etc) */}
            {!isLifeGoal && !isRent && !isFinReserve && !isPension && !isPassiveIncome && (
                <>
                    <div className="input-group">
                        <label className="label">Целевая сумма</label>
                        <input
                            type="number"
                            value={localGoal.target_amount || ''}
                            onChange={(e) => handleChange('target_amount', Number(e.target.value))}
                            placeholder="0"
                        />
                    </div>

                    <div className="input-group">
                        <label className="label">Срок (лет)</label>
                        <input
                            type="number"
                            value={Math.floor((localGoal.term_months || 0) / 12) || ''}
                            onChange={(e) => handleChange('term_months', Number(e.target.value) * 12)}
                            placeholder="10"
                        />
                    </div>

                    <div className="input-group">
                        <label className="label">Инфляция (%)</label>
                        <input
                            type="number"
                            value={localGoal.inflation_rate || 10}
                            onChange={(e) => handleChange('inflation_rate', Number(e.target.value))}
                        />
                    </div>
                </>
            )}

            <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
                <button className="btn-secondary" onClick={onCancel} style={{ flex: 1 }}>Отмена</button>
                <button className="btn-primary" onClick={handleSave} style={{ flex: 1 }}>Сохранить</button>
            </div>
        </div>
    );
};

export default StepGoalDetails;
