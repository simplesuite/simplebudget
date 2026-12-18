import { beforeEach, describe, expect, it, vi } from 'vitest';
import dayjs from 'dayjs';
import { buildPlanVsActual, fetchBudgetSummary, spendingByPerson, type SummaryRow } from '../lib/planVsActual';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../lib/supabase', () => ({ supabase: { rpc } }));

const nov = '2026-11-01';
const dec = '2026-12-01';
const months = [nov, dec];

function row(partial: Partial<SummaryRow> & Pick<SummaryRow, 'month' | 'categoryName'>): SummaryRow {
    return {
        rowKind: 'actual', sectionType: 'expense', sectionName: 'Food', creatorID: null,
        planned: 0, actual: 0, txnCount: 0, ...partial,
    };
}
const plan = (month: string, categoryName: string, planned: number, sectionName = 'Food') =>
    row({ month, categoryName, planned, rowKind: 'plan', sectionName });
const spent = (month: string, categoryName: string, actual: number, creatorID: string | null = null, sectionName = 'Food') =>
    row({ month, categoryName, actual, creatorID, sectionName, txnCount: 1 });

describe('buildPlanVsActual', () => {
    const rows = [
        plan(nov, 'Groceries', 500), spent(nov, 'Groceries', 400, 'a'), spent(nov, 'Groceries', 50, 'b'),
        plan(dec, 'Groceries', 500), spent(dec, 'Groceries', 620),
        plan(nov, 'Dining', 100), plan(dec, 'Dining', 100), spent(dec, 'Dining', 20),
        spent(dec, 'Gadgets', 75),
        spent(dec, 'Uncategorized', 30, null, 'Uncategorized'),
        { ...plan(nov, 'Paycheck', 3000, 'Paychecks'), sectionType: 'income' as const },
    ];

    it('sums creators within a category and keeps plan and actual apart', () => {
        const model = buildPlanVsActual(rows, months, 'expense');
        const groceries = model.categories.find(category => category.name === 'Groceries')!;
        expect(groceries.months).toEqual([{ planned: 500, actual: 450 }, { planned: 500, actual: 620 }]);
    });

    it('counts months over plan, treating spending with no plan as over', () => {
        const model = buildPlanVsActual(rows, months, 'expense');
        const byName = Object.fromEntries(model.categories.map(category => [category.name, category]));
        expect(byName.Groceries).toMatchObject({ overCount: 1, activeMonths: 2, overage: 120 });
        expect(byName.Dining).toMatchObject({ overCount: 0, activeMonths: 2, overage: 0 });
        expect(byName.Gadgets).toMatchObject({ overCount: 1, activeMonths: 1, overage: 75 });
    });

    it('sorts by overage and reports within-plan counts per month', () => {
        const model = buildPlanVsActual(rows, months, 'expense');
        expect(model.categories.map(category => category.name)).toEqual(['Groceries', 'Gadgets', 'Dining']);
        expect(model.within).toEqual([{ within: 2, total: 2 }, { within: 1, total: 2 }]);
    });

    it('keeps uncategorized spending out of the categories but in the totals', () => {
        const model = buildPlanVsActual(rows, months, 'expense');
        expect(model.categories.some(category => category.name === 'Uncategorized')).toBe(false);
        expect(model.uncategorized).toEqual([null, { planned: 0, actual: 30 }]);
        expect(model.totals[1]).toEqual({ planned: 600, actual: 745 });
    });

    it('matches names regardless of case and ignores months outside the range', () => {
        const model = buildPlanVsActual([
            plan(nov, 'Groceries', 100), plan(dec, 'groceries ', 50), plan('2026-10-01', 'Groceries', 999),
        ], months, 'expense');
        expect(model.categories).toHaveLength(1);
        expect(model.categories[0].months).toEqual([{ planned: 100, actual: 0 }, { planned: 50, actual: 0 }]);
    });
});

describe('fetchBudgetSummary', () => {
    const builder = (result: object) => ({ abortSignal: vi.fn().mockResolvedValue(result) });
    beforeEach(() => rpc.mockReset());

    it('asks for the whole range ending at the selected month and maps the rows', async () => {
        rpc.mockReturnValue(builder({ error: null, data: [{
            month: '2026-12-01', row_kind: 'plan', section_type: 'expense', section_name: 'Food',
            category_name: 'Groceries', creator_id: null, planned: '500', actual: '0', txn_count: 0,
        }] }));
        const rows = await fetchBudgetSummary('b1', dayjs('2026-12-01'), 6, dayjs('2026-12-18'), new AbortController().signal);
        expect(rpc).toHaveBeenCalledWith('budget_monthly_summary', expect.objectContaining({
            p_budget: 'b1', p_from: '2026-07-01', p_to: '2026-12-01', p_as_of: '2026-12-18',
        }));
        expect(rows).toEqual([expect.objectContaining({ rowKind: 'plan', planned: 500, categoryName: 'Groceries', creatorID: null })]);
    });

    it('returns null when the database has no such function and throws other errors', async () => {
        rpc.mockReturnValueOnce(builder({ error: { code: 'PGRST202' }, data: null }));
        expect(await fetchBudgetSummary('b1', dayjs('2026-12-01'), 3, dayjs('2026-12-18'), new AbortController().signal)).toBeNull();
        rpc.mockReturnValueOnce(builder({ error: { code: '42501', message: 'No access' }, data: null }));
        await expect(fetchBudgetSummary('b1', dayjs('2026-12-01'), 3, dayjs('2026-12-18'), new AbortController().signal))
            .rejects.toMatchObject({ code: '42501' });
    });
});

describe('spendingByPerson', () => {
    it('totals expense actuals per creator and month, largest first, and ignores plan and income rows', () => {
        const people = spendingByPerson([
            plan(nov, 'Groceries', 500),
            spent(nov, 'Groceries', 100, 'a'), spent(dec, 'Dining', 30, 'a'),
            spent(dec, 'Groceries', 250, 'b'), spent(dec, 'Groceries', -20, 'b'),
            spent(dec, 'Gadgets', 15, null),
            { ...spent(dec, 'Paycheck', 3000, 'a', 'Paychecks'), sectionType: 'income' as const },
            spent('2026-10-01', 'Groceries', 999, 'a'),
        ], months);
        expect(people).toEqual([
            { creatorID: 'b', months: [0, 230], total: 230 },
            { creatorID: 'a', months: [100, 30], total: 130 },
            { creatorID: null, months: [0, 15], total: 15 },
        ]);
    });
});
