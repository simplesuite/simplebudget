import { afterEach, describe, expect, it } from 'vitest';
import { getBudgetScope, readBudgetCache, writeBudgetCache } from '../lib/budgetScope';
import { updateBudgetSession } from '../lib/budgetSession';
import { encodeCsv } from '../lib/csv';
import { useTableStore } from '../store/tableStore';

describe('offline account isolation', () => {
    const backend = 'https://budget.example.com';
    const budget = { budgetID: 'my-budget', year: 2026, month: 'December' };

    afterEach(() => {
        updateBudgetSession(backend);
        localStorage.clear();
    });

    it('restores a selection only for its account and backend', () => {
        localStorage.setItem('currentBudget', JSON.stringify(budget));
        updateBudgetSession(backend, 'first');
        expect(useTableStore.getState().currentBudgetAndMonth.budgetID).toBeUndefined();

        useTableStore.getState().setCurrentBudgetAndMonth(budget);
        writeBudgetCache(getBudgetScope(), 'budgets', [{ recordID: 'my-budget' }]);

        updateBudgetSession(backend, 'second');
        expect(useTableStore.getState().currentBudgetAndMonth.budgetID).toBeUndefined();
        expect(useTableStore.getState().budgets).toEqual([]);

        updateBudgetSession('https://budget.example.net', 'first');
        expect(useTableStore.getState().currentBudgetAndMonth.budgetID).toBeUndefined();

        updateBudgetSession(backend, 'first');
        expect(useTableStore.getState().currentBudgetAndMonth).toEqual(budget);
        expect(useTableStore.getState().budgets).toEqual([{ recordID: 'my-budget' }]);
    });

    it('ignores pending reads and state updates from an ended session', () => {
        updateBudgetSession(backend, 'first');
        const first = getBudgetScope();
        const { setTransactions } = useTableStore.getState();
        writeBudgetCache(first, 'snapshot', { transactions: [{ title: 'Private' }] });
        setTransactions([{ title: 'Private' }]);

        updateBudgetSession(backend);
        updateBudgetSession(backend, 'first');
        expect(readBudgetCache(first, 'snapshot')).toBeUndefined();
        setTransactions([{ title: 'Stale response' }]);
        expect(useTableStore.getState().transactions).toEqual([]);
    });
});

describe('CSV exports', () => {
    it('escapes delimiters, preserves negative numbers and marks formula-like text', () => {
        expect(encodeCsv([['A, "B"', 'A\nB', -42, '  =text', '\ttext', '＠text']]))
            .toBe('"A, ""B""","A\nB","-42","\'  =text","\'\ttext","\'＠text"');
    });
});
