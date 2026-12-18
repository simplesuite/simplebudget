import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';
import { monthSpending } from '../lib/monthSpending';
import { reportMonth } from '../lib/analyticsDates';

const types: Record<string, string> = { food: 'expense', pay: 'income' };
const sectionTypeOf = (id: string) => types[id];
const today = dayjs('2026-12-18');
const december = reportMonth('December', 2026);

const tx = (id: string, categoryID: string | null, type: 'expense' | 'income', amount: number, date: string) =>
    ({ recordID: id, categoryID, transactionType: type, amount, transactionDate: dayjs(date).valueOf() });

describe('monthSpending', () => {
    const spend = (transactions: ReturnType<typeof tx>[]) => monthSpending(transactions, sectionTypeOf, december, 18, today);

    it('counts expenses and nets a refund filed under an expense category', () => {
        const items = spend([tx('a', 'food', 'expense', 100, '2026-12-05'), tx('r', 'food', 'income', 30, '2026-12-06')]);
        expect(items.map(item => [item.recordID, item.signed, item.isExpense])).toEqual([['a', 100, true], ['r', -30, false]]);
    });

    it('leaves out categories in income sections, uncategorized income, and upcoming transactions', () => {
        expect(spend([
            tx('pay', 'pay', 'income', 3000, '2026-12-01'),
            tx('clawback', 'pay', 'expense', 50, '2026-12-02'),
            tx('uncatIncome', null, 'income', 20, '2026-12-03'),
            tx('upcoming', 'food', 'expense', 9, '2026-12-25'),
        ])).toEqual([]);
    });

    it('counts a categorized transaction in its category month wherever it is dated', () => {
        const [early] = spend([tx('early', 'food', 'expense', 40, '2026-11-28')]);
        expect(early.day).toBe(1);
    });

    it('counts an uncategorized expense only on its own date in this month', () => {
        const items = spend([tx('in', null, 'expense', 5, '2026-12-07'), tx('out', null, 'expense', 6, '2026-11-07')]);
        expect(items.map(item => [item.recordID, item.day])).toEqual([['in', 7]]);
    });

    it('stops at the observed day', () => {
        expect(monthSpending([tx('a', 'food', 'expense', 1, '2026-12-10')], sectionTypeOf, december, 5, today)).toEqual([]);
    });
});
