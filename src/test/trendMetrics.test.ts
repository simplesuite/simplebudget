import { describe, expect, it } from 'vitest';
import { baselineAverage, categoryMovers, compare, cutAt, projectMonth } from '../lib/trendMetrics';
import type { MonthData } from '../lib/trendReports';

type Tx = { day: number; category: string; amount: number; income?: boolean };

function month(dayCount: number, transactions: Tx[]): MonthData {
    const data: MonthData = {
        dayCount, totalSpent: 0, totalIncome: 0,
        categorySpending: new Map(), dailySpending: new Map(), dailyIncome: new Map(), categoryDaily: new Map(),
    };
    for (const { day, category, amount, income } of transactions) {
        if (income) {
            data.totalIncome += amount;
            data.dailyIncome.set(day, (data.dailyIncome.get(day) ?? 0) + amount);
            continue;
        }
        data.totalSpent += amount;
        data.categorySpending.set(category, (data.categorySpending.get(category) ?? 0) + amount);
        data.dailySpending.set(day, (data.dailySpending.get(day) ?? 0) + amount);
        const daily = data.categoryDaily.get(category) ?? new Map<number, number>();
        daily.set(day, (daily.get(day) ?? 0) + amount);
        data.categoryDaily.set(category, daily);
    }
    return data;
}

const november = month(30, [
    { day: 1, category: 'Rent', amount: 1000 },
    { day: 5, category: 'Groceries', amount: 100 },
    { day: 25, category: 'Groceries', amount: 150 },
    { day: 28, category: 'Fun', amount: 60 },
    { day: 1, category: '', amount: 3000, income: true },
    { day: 20, category: '', amount: 500, income: true },
]);

describe('cutAt', () => {
    it('returns the month untouched when the day covers it', () => {
        expect(cutAt(november, 30)).toBe(november);
    });

    it('keeps only transactions through the day', () => {
        const cut = cutAt(november, 10);
        expect(cut.dayCount).toBe(10);
        expect(cut.totalSpent).toBe(1100);
        expect(cut.totalIncome).toBe(3000);
        expect(cut.categorySpending).toEqual(new Map([['Rent', 1000], ['Groceries', 100]]));
        expect(cut.dailySpending).toEqual(new Map([[1, 1000], [5, 100]]));
    });
});

describe('compare and baselines', () => {
    it('reports change and percent, with no percent for a zero baseline', () => {
        expect(compare(150, 100)).toEqual({ change: 50, percent: 0.5 });
        expect(compare(10, 0)).toEqual({ change: 10, percent: null });
    });

    it('averages prior months through the same day and skips months without data', () => {
        const october = month(31, [{ day: 2, category: 'Rent', amount: 800 }]);
        const result = baselineAverage([november, null, october], 10, m => m.totalSpent);
        expect(result).toEqual({ value: 950, months: 2 });
        expect(baselineAverage([null, null], 10, m => m.totalSpent)).toBeNull();
    });
});

describe('categoryMovers', () => {
    it('ranks changes against the average and flags new and dropped categories', () => {
        const current = month(30, [
            { day: 1, category: 'Rent', amount: 1000 },
            { day: 3, category: 'Groceries', amount: 400 },
            { day: 4, category: 'Gadgets', amount: 250 },
        ]);
        const movers = categoryMovers(current, [november, null]);
        expect(movers.map(({ name, kind, change }) => [name, kind, change])).toEqual([
            ['Gadgets', 'new', 250],
            ['Groceries', 'up', 150],
            ['Fun', 'dropped', -60],
        ]);
        expect(movers[1].percent).toBe(0.6);
    });

    it('returns nothing without a current month or prior data', () => {
        expect(categoryMovers(null, [november])).toEqual([]);
        expect(categoryMovers(november, [null])).toEqual([]);
    });
});

describe('projectMonth', () => {
    // Two earlier 10-day months that each spend 60% on day 2 (rent) and the rest evenly after that.
    const steady = (rent: number, rest: number) => month(10, [
        { day: 2, category: 'Rent', amount: rent },
        ...Array.from({ length: 8 }, (_, index) => ({ day: index + 3, category: 'Other', amount: rest / 8 })),
    ]);
    const earlier = [steady(600, 400), steady(600, 400)];

    it('follows the shape of earlier months so a paid rent does not inflate the projection', () => {
        const current = month(4, [{ day: 2, category: 'Rent', amount: 600 }, { day: 3, category: 'Other', amount: 50 }, { day: 4, category: 'Other', amount: 50 }]);
        const projection = projectMonth(current, earlier, 10)!;
        expect(projection.basis).toBe('pattern');
        expect(projection.months).toBe(2);
        // 700 spent by day 4 is 70% of a usual month, so the month lands at 1000.
        expect(projection.total).toBe(1000);
        expect(projection.values.slice(0, 3)).toEqual([null, null, null]);
        expect(projection.values[3]).toBe(700);
        expect(projection.values[9]).toBe(1000);
    });

    it('extends the daily average when there is too little history', () => {
        const current = month(4, [{ day: 1, category: 'Other', amount: 40 }, { day: 4, category: 'Other', amount: 40 }]);
        const projection = projectMonth(current, [steady(600, 400)], 10)!;
        expect(projection).toMatchObject({ basis: 'rate', months: 0, total: 200 });
        expect(projection.values[3]).toBe(80);
        expect(projection.values[9]).toBe(200);
    });

    it('never projects below what is already spent and has nothing to say for a finished or empty month', () => {
        const current = month(4, [{ day: 1, category: 'Rent', amount: 900 }]);
        expect(projectMonth(current, earlier, 10)!.total).toBeGreaterThanOrEqual(900);
        expect(projectMonth(month(10, [{ day: 1, category: 'Other', amount: 5 }]), earlier, 10)).toBeNull();
        expect(projectMonth(month(4, []), earlier, 10)).toBeNull();
    });
});
