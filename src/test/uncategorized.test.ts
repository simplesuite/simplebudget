import { afterEach, expect, it, vi } from 'vitest';
import useGrabBudgetData from '../components/extras/GrabBudgetData';
import { setBudgetScope } from '../lib/budgetScope';
import { useTableStore } from '../store/tableStore';
import * as api from '../components/extras/api_functions';

vi.mock('../components/extras/api_functions', () => ({
    supaSections: vi.fn(),
    supaCategories: vi.fn(),
    supaTransactions: vi.fn(),
    supaTransactionsFromCategories: vi.fn(),
}));

afterEach(() => {
    vi.unstubAllGlobals();
    setBudgetScope('');
    localStorage.clear();
});

it('loads budget-wide transactions in months without sections or categories', async () => {
    setBudgetScope('test', 'account');
    const row = { budgetID: 'budget', categoryID: null };
    vi.mocked(api.supaSections).mockResolvedValueOnce([]).mockResolvedValueOnce([{ recordID: 'section' }]);
    vi.mocked(api.supaCategories).mockResolvedValue([]);
    vi.mocked(api.supaTransactions).mockResolvedValue([row]);
    const { grabBudgetData } = useGrabBudgetData();
    for (const month of ['January', 'February']) {
        useTableStore.getState().setCurrentBudgetAndMonth({ budgetID: 'budget', year: 2026, month });
        await grabBudgetData('budget', 2026, month);
        expect(useTableStore.getState().transactions).toEqual([row]);
    }
    expect(api.supaTransactionsFromCategories).not.toHaveBeenCalled();
    vi.stubGlobal('navigator', { onLine: false });
    useTableStore.getState().setTransactions([row, { ...row, categoryID: 'assigned' }]);
    for (const budgetID of ['budget', 'other']) {
        useTableStore.getState().setCurrentBudgetAndMonth({ budgetID, year: 2026, month: 'March' });
        await grabBudgetData(budgetID, 2026, 'March');
        expect(useTableStore.getState().transactions).toEqual(budgetID === 'budget' ? [row] : []);
    }
});
