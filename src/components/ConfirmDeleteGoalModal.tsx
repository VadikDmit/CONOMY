import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trash2, X } from 'lucide-react';

export interface ConfirmDeleteGoalModalProps {
    isOpen: boolean;
    goalName: string;
    loading?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}

const ConfirmDeleteGoalModal: React.FC<ConfirmDeleteGoalModalProps> = ({
    isOpen,
    goalName,
    loading = false,
    onConfirm,
    onCancel,
}) => {
    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="delete-goal-title"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    onClick={loading ? undefined : onCancel}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        zIndex: 4000,
                        background: 'rgba(15, 23, 42, 0.55)',
                        backdropFilter: 'blur(8px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '20px',
                    }}
                >
                    <motion.div
                        initial={{ opacity: 0, scale: 0.94, y: 12 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96, y: 8 }}
                        transition={{ type: 'spring', damping: 26, stiffness: 320 }}
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            width: '100%',
                            maxWidth: '420px',
                            background: '#fff',
                            borderRadius: '24px',
                            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(0,0,0,0.04)',
                            overflow: 'hidden',
                            position: 'relative',
                        }}
                    >
                        <button
                            type="button"
                            onClick={onCancel}
                            disabled={loading}
                            aria-label="Закрыть"
                            style={{
                                position: 'absolute',
                                top: '16px',
                                right: '16px',
                                width: '36px',
                                height: '36px',
                                borderRadius: '12px',
                                border: 'none',
                                background: '#f1f5f9',
                                color: '#64748b',
                                cursor: loading ? 'not-allowed' : 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <X size={18} />
                        </button>

                        <div style={{ padding: '32px 28px 24px', textAlign: 'center' }}>
                            <div
                                style={{
                                    width: '64px',
                                    height: '64px',
                                    margin: '0 auto 20px',
                                    borderRadius: '20px',
                                    background: 'linear-gradient(135deg, #fef2f2, #fee2e2)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    border: '1px solid #fecaca',
                                }}
                            >
                                <Trash2 size={28} color="#dc2626" strokeWidth={2} />
                            </div>
                            <h2
                                id="delete-goal-title"
                                style={{
                                    fontSize: '20px',
                                    fontWeight: '800',
                                    color: '#0f172a',
                                    margin: '0 0 10px',
                                    lineHeight: 1.3,
                                }}
                            >
                                Удалить цель?
                            </h2>
                            <p style={{ margin: 0, fontSize: '15px', color: '#64748b', lineHeight: 1.5 }}>
                                Вы точно хотите удалить цель{' '}
                                <span style={{ fontWeight: '700', color: '#334155' }}>«{goalName}»</span>? Это действие
                                нельзя отменить — данные цели исчезнут из вашего плана.
                            </p>
                        </div>

                        <div
                            style={{
                                display: 'flex',
                                gap: '12px',
                                padding: '0 28px 28px',
                            }}
                        >
                            <button
                                type="button"
                                onClick={onCancel}
                                disabled={loading}
                                style={{
                                    flex: 1,
                                    padding: '14px 20px',
                                    borderRadius: '14px',
                                    border: '1px solid #e2e8f0',
                                    background: '#fff',
                                    color: '#475569',
                                    fontSize: '15px',
                                    fontWeight: '600',
                                    cursor: loading ? 'not-allowed' : 'pointer',
                                    opacity: loading ? 0.6 : 1,
                                }}
                            >
                                Нет, оставить
                            </button>
                            <button
                                type="button"
                                onClick={onConfirm}
                                disabled={loading}
                                style={{
                                    flex: 1,
                                    padding: '14px 20px',
                                    borderRadius: '14px',
                                    border: 'none',
                                    background: loading ? '#94a3b8' : 'linear-gradient(135deg, #dc2626, #b91c1c)',
                                    color: '#fff',
                                    fontSize: '15px',
                                    fontWeight: '700',
                                    cursor: loading ? 'not-allowed' : 'pointer',
                                    boxShadow: loading ? 'none' : '0 8px 20px rgba(220, 38, 38, 0.35)',
                                }}
                            >
                                {loading ? 'Удаляем…' : 'Да, удалить'}
                            </button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

export default ConfirmDeleteGoalModal;
