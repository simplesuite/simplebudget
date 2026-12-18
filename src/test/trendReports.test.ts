import dayjs from 'dayjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reportMonth } from '../lib/analyticsDates';
import { fetchTrendReport } from '../lib/trendReports';

const { from } = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('../lib/supabase', () => ({ supabase: { from } }));

function transaction(id: number, date: string, amount = 1) {
    return {
        recordID: String(id).padStart(4, '0'),
        amount,
        transactionType: 'expense',
        transactionDate: dayjs(date).valueOf(),
        category: {
            categoryName: 'Groceries',
            section: { sectionType: 'expense', sectionMonth: dayjs(date).format('MMMM'), sectionYear: dayjs(date).year() },
        },
    };
}

function page(data: ReturnType<typeof transaction>[]) {
    return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        in: vi.fn().mockReturnThis(),
        lte: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        abortSignal: vi.fn().mockReturnThis(),
        gt: vi.fn().mockReturnThis(),
        overrideTypes: vi.fn().mockResolvedValue({ data, error: null }),
    };
}

beforeEach(() => from.mockReset());

describe('fetchTrendReport', () => {
    const today = dayjs('2026-04-12');
    const month = reportMonth('April', 2026);

    it('fetches the range and year-ago periods together and continues after a full page', async () => {
        const controller = new AbortController();
        const firstPage = page(Array.from({ length: 500 }, (_, index) => transaction(index + 1, '2026-04-04')));
        const mismatched = transaction(504, '2026-03-09');
        mismatched.category.section.sectionMonth = 'April';
        const secondPage = page([
            transaction(501, '2026-03-09', 23),
            transaction(502, '2025-04-01', 0),
            transaction(503, '2026-04-13', 20),
            mismatched,
        ]);
        from.mockReturnValueOnce(firstPage).mockReturnValueOnce(secondPage);

        const { months: [current, previous, missing], yearAgo } = await fetchTrendReport('budget-a', month, today, controller.signal);

        expect(from.mock.calls).toEqual([['transactions'], ['transactions']]);
        expect(firstPage.eq).toHaveBeenCalledWith('category.section.budgetID', 'budget-a');
        expect(firstPage.in).toHaveBeenCalledWith('category.section.sectionYear', [2026, 2025]);
        expect(firstPage.in).toHaveBeenCalledWith('category.section.sectionMonth', ['April', 'March', 'February']);
        expect(firstPage.lte).toHaveBeenCalledWith('transactionDate', today.endOf('day').valueOf());
        expect(firstPage.abortSignal).toHaveBeenCalledWith(controller.signal);
        expect(firstPage.gt).not.toHaveBeenCalled();
        expect(secondPage.gt).toHaveBeenCalledWith('recordID', '0500');
        // A transaction filed under an April category counts in April even though it is dated March 9.
        expect(current?.totalSpent).toBe(501);
        expect(current?.dailySpending).toEqual(new Map([[4, 500], [1, 1]]));
        expect(previous?.totalSpent).toBe(23);
        expect(missing).toBeNull();
        expect(yearAgo?.totalSpent).toBe(0);
    });

    it('matches categories by name regardless of case and keeps a 12-month range in one window', async () => {
        const upper = transaction(1, '2026-04-04', 10);
        const lower = transaction(2, '2026-03-04', 5);
        lower.category.categoryName = ' groceries ';
        const only = page([upper, lower]);
        from.mockReturnValueOnce(only);

        const { months } = await fetchTrendReport('budget-a', month, today, new AbortController().signal, 12);

        expect(months).toHaveLength(12);
        expect(only.in).toHaveBeenCalledWith('category.section.sectionYear', [2026, 2025]);
        expect([...months[0]!.categorySpending]).toEqual([[months[0]!.categorySpending.keys().next().value, 10]]);
        expect([...months[1]!.categorySpending.keys()]).toEqual([...months[0]!.categorySpending.keys()]);
    });

    it('nets a refund against spending and an expense against income in the category it was filed under', async () => {
        const spend = transaction(1, '2026-04-04', 100);
        const refund = transaction(2, '2026-04-06', 30);
        refund.transactionType = 'income';
        const pay = transaction(3, '2026-04-02', 2000);
        pay.transactionType = 'income';
        pay.category.section.sectionType = 'income';
        pay.category.categoryName = 'Paycheck';
        const clawback = transaction(4, '2026-04-03', 50);
        clawback.category.section.sectionType = 'income';
        clawback.category.categoryName = 'Paycheck';
        from.mockReturnValueOnce(page([spend, refund, pay, clawback]));

        const { months: [current] } = await fetchTrendReport('budget-a', month, today, new AbortController().signal);

        expect(current?.totalSpent).toBe(70);
        expect(current?.categorySpending).toEqual(new Map([['Groceries', 70]]));
        expect(current?.dailySpending).toEqual(new Map([[4, 100], [6, -30]]));
        expect(current?.totalIncome).toBe(1950);
    });

    it('counts a transaction in its category month wherever it is dated, and leaves out upcoming ones', async () => {
        const early = transaction(1, '2026-03-28', 40);
        early.category.section.sectionMonth = 'April';
        const late = transaction(2, '2026-02-10', 15);
        late.category.section.sectionMonth = 'January';
        late.category.section.sectionYear = 2026;
        const lateFiledInMarch = transaction(3, '2026-04-10', 7);
        lateFiledInMarch.category.section.sectionMonth = 'March';
        const upcoming = transaction(4, '2026-05-02', 99);
        upcoming.category.section.sectionMonth = 'April';
        from.mockReturnValueOnce(page([early, late, lateFiledInMarch, upcoming]));

        const { months: [april, march] } = await fetchTrendReport('budget-a', month, today, new AbortController().signal);

        expect(april?.totalSpent).toBe(40);
        expect(april?.dailySpending).toEqual(new Map([[1, 40]]));
        // Filed under March, dated April 10: the last day of March.
        expect(march?.dailySpending).toEqual(new Map([[31, 7]]));
        // January is outside the three months fetched.
        expect(march?.totalSpent).toBe(7);
    });

    it('emits no requests after cancellation', async () => {
        const controller = new AbortController();
        controller.abort();
        await expect(fetchTrendReport('budget-a', month, today, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
        expect(from).not.toHaveBeenCalled();
    });
});
