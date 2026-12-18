import type { MonthData } from './trendReports';

const round = (value: number) => Math.round(value * 100) / 100;
const sum = (map: ReadonlyMap<number, number>, day: number) => {
    let total = 0;
    map.forEach((amount, key) => { if (key <= day) total += amount; });
    return total;
};

/** The month as it stood after `day`, so months of different lengths compare like for like. */
export function cutAt(month: MonthData, day: number): MonthData {
    if (day >= month.dayCount) return month;
    const categoryDaily = new Map<string, Map<number, number>>();
    const categorySpending = new Map<string, number>();
    month.categoryDaily.forEach((daily, name) => {
        const kept = new Map([...daily].filter(([key]) => key <= day));
        if (!kept.size) return;
        categorySpending.set(name, round(sum(kept, day)));
        categoryDaily.set(name, kept);
    });
    const dailySpending = new Map([...month.dailySpending].filter(([key]) => key <= day));
    const dailyIncome = new Map([...month.dailyIncome].filter(([key]) => key <= day));
    return {
        dayCount: day,
        totalSpent: round(sum(dailySpending, day)),
        totalIncome: round(sum(dailyIncome, day)),
        categorySpending, dailySpending, dailyIncome, categoryDaily,
    };
}

export interface Comparison {
    change: number;
    /** Null when the baseline is zero. */
    percent: number | null;
}

export function compare(current: number, baseline: number): Comparison {
    const change = round(current - baseline);
    return { change, percent: baseline === 0 ? null : change / Math.abs(baseline) };
}

/** Average of `pick` over the prior months that have data, each cut at `day`. */
export function baselineAverage(
    priors: readonly (MonthData | null)[], day: number, pick: (month: MonthData) => number,
): { value: number; months: number } | null {
    const values = priors.flatMap(month => month ? [pick(cutAt(month, day))] : []);
    return values.length ? { value: round(values.reduce((a, b) => a + b, 0) / values.length), months: values.length } : null;
}

export interface CategoryMover {
    name: string;
    current: number;
    average: number;
    change: number;
    percent: number | null;
    kind: 'up' | 'down' | 'new' | 'dropped';
}

/** Largest dollar changes between a month and the average of the prior months, cut to the same day. */
export function categoryMovers(
    current: MonthData | null, priors: readonly (MonthData | null)[], limit = 6,
): CategoryMover[] {
    if (!current) return [];
    const cutPriors = priors.flatMap(month => month ? [cutAt(month, current.dayCount)] : []);
    if (!cutPriors.length) return [];
    const names = new Set([...current.categorySpending.keys(), ...cutPriors.flatMap(month => [...month.categorySpending.keys()])]);
    const movers: CategoryMover[] = [];
    names.forEach(name => {
        const now = current.categorySpending.get(name) ?? 0;
        const average = round(cutPriors.reduce((total, month) => total + (month.categorySpending.get(name) ?? 0), 0) / cutPriors.length);
        const { change, percent } = compare(now, average);
        if (change === 0) return;
        const kind = average === 0 ? 'new' : now === 0 ? 'dropped' : change > 0 ? 'up' : 'down';
        movers.push({ name, current: now, average, change, percent, kind });
    });
    return movers.sort((a, b) => Math.abs(b.change) - Math.abs(a.change)).slice(0, limit);
}
