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
        or: vi.fn().mockReturnThis(),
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

    it('fetches the four periods together and continues after a full page', async () => {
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

        const [current, previous, missing, yearAgo] = await fetchTrendReport('budget-a', month, today, controller.signal);

        expect(from.mock.calls).toEqual([['transactions'], ['transactions']]);
        expect(firstPage.eq).toHaveBeenCalledWith('category.section.budgetID', 'budget-a');
        expect(firstPage.or.mock.calls[0][0].match(/and\(/g)).toHaveLength(4);
        expect(firstPage.abortSignal).toHaveBeenCalledWith(controller.signal);
        expect(firstPage.gt).not.toHaveBeenCalled();
        expect(secondPage.gt).toHaveBeenCalledWith('recordID', '0500');
        expect(current?.totalSpent).toBe(500);
        expect(current?.dailySpending).toEqual(new Map([[4, 500]]));
        expect(previous?.totalSpent).toBe(23);
        expect(missing).toBeNull();
        expect(yearAgo?.totalSpent).toBe(0);
    });

    it('emits no requests after cancellation', async () => {
        const controller = new AbortController();
        controller.abort();
        await expect(fetchTrendReport('budget-a', month, today, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
        expect(from).not.toHaveBeenCalled();
    });
});
