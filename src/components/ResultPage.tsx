import React from 'react';
import ResultPageDesign from './ResultPageDesign';
import type { AiB2CSettings } from '../types/ai';

interface ResultPageProps {
    data: any;
    client?: any;
    onRestart: () => void;
    onRecalculate?: (payload: any) => void;
    onAddGoal?: (goal: any) => void;
    onDeleteGoal?: (goalId: number) => void;
    onGoToReport?: () => void;
    isCalculating?: boolean;
    aiSettings?: AiB2CSettings | null;
}

const ResultPage: React.FC<ResultPageProps> = ({
    data,
    client,
    onRestart,
    onRecalculate,
    onAddGoal,
    onDeleteGoal,
    onGoToReport,
    isCalculating,
    aiSettings
}) => {
    return (
        <ResultPageDesign
            calculationData={data}
            client={client}
            onRestart={onRestart}
            onRecalculate={onRecalculate}
            onAddGoal={onAddGoal}
            onDeleteGoal={onDeleteGoal}
            onGoToReport={onGoToReport}
            isCalculating={isCalculating}
            aiSettings={aiSettings || null}
        />
    );
};

export default ResultPage;
