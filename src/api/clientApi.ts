import axios from 'axios';
import type { Client } from '../types/client';
import type { AiB2CSettings } from '../types/ai';

// Только из env (Vercel Variables / .env). В коде не храним URL и ключ.
// В vite.config.ts задан envPrefix: 'NEXT_PUBLIC_', поэтому используем именно этот префикс
export const API_BASE_URL = import.meta.env.NEXT_PUBLIC_API_URL ?? '';
export const PROJECT_KEY = import.meta.env.NEXT_PUBLIC_PROJECT_KEY ?? '';
console.log('API_BASE_URL=', API_BASE_URL, 'PROJECT_KEY=', PROJECT_KEY);
const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Add request interceptor to inject the token and project key
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');

    // Multi-tenancy header
    config.headers['X-Project-Key'] = PROJECT_KEY;

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

export const clientApi = {
    // --- AUTH ---
    registerFast: async (payload: { email: string, password: string, fio?: string }): Promise<any> => {
        const response = await api.post('/auth/register-fast', {
            email: payload.email,
            password: payload.password,
            name: payload.fio,
            project_key: PROJECT_KEY,
        });
        return response.data;
    },

    login: async (email: string, password: string): Promise<any> => {
        const response = await api.post('/auth/login', {
            email,
            password,
        });
        return response.data;
    },

    // --- CLIENT CABINET (B2C) ---

    // Get AI assistant settings for current project/client
    getAiSettings: async (): Promise<AiB2CSettings | null> => {
        const response = await api.get('/my/ai-b2c/settings');
        return response.data;
    },

    // Get my financial plan
    getMyPlan: async (): Promise<Client> => {
        const response = await api.get('/my/plan');
        return response.data;
    },

    // Create initial plan (first-run)
    firstRun: async (payload: any): Promise<any> => {
        const response = await api.post('/my/plan/first-run', payload);
        return response.data;
    },

    // Recalculate specific goal
    recalculate: async (goalId: number, payload: any): Promise<any> => {
        const response = await api.post(`/my/plan/${goalId}/recalculate`, payload);
        return response.data;
    },

    // Add new goal to existing plan
    addGoal: async (payload: any): Promise<any> => {
        const response = await api.post('/my/plan/goals', payload);
        return response.data;
    },

    // Delete a goal from plan
    deleteGoal: async (goalId: number): Promise<any> => {
        const response = await api.delete(`/my/plan/goals/${goalId}`);
        return response.data;
    },

    // Get report data
    getReport: async (clientId: number): Promise<any> => {
        const response = await api.get(`/my/reports/${clientId}`);
        return response.data;
    },
};
