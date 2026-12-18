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

export interface Projection {
    /** Cumulative spending per day of the month: empty before today, today's total at today, projected after. */
    values: (number | null)[];
    /** Projected total for the whole month. */
    total: number;
    /** `pattern` follows how earlier months filled up; `rate` extends today's daily average. */
    basis: 'pattern' | 'rate';
    /** Earlier months the pattern came from, 0 for `rate`. */
    months: number;
}

/** Share of a month's spending made by the end of `day`, or null when the month has no spending to share. */
function shareByDay(month: MonthData, day: number): number | null {
    if (month.totalSpent <= 0) return null;
    return Math.min(1, sum(month.dailySpending, day) / month.totalSpent);
}

/**
 * Projects the rest of a partly elapsed month. With at least two earlier months it spreads the
 * remaining spending along the average shape of those months, so rent paid on day 1 or a bill at
 * month end does not skew it. Otherwise it keeps today's daily average going.
 */
export function projectMonth(
    current: MonthData, priors: readonly (MonthData | null)[], daysInMonth: number,
): Projection | null {
    const today = current.dayCount;
    const spent = round(sum(current.dailySpending, today));
    if (today < 1 || today >= daysInMonth || spent <= 0) return null;

    const earlier = priors.filter((month): month is MonthData => month !== null && month.totalSpent > 0);
    const share = (day: number) => earlier.reduce((total, month) => total + (shareByDay(month, day) ?? 0), 0) / earlier.length;
    const shareToday = earlier.length >= 2 ? share(today) : 0;
    const pattern = earlier.length >= 2 && shareToday >= 0.1 && shareToday < 1;

    const total = Math.max(spent, pattern ? spent / shareToday : (spent / today) * daysInMonth);
    const values = Array.from({ length: daysInMonth }, (_, index): number | null => {
        const day = index + 1;
        if (day < today) return null;
        const progress = pattern ? (share(day) - shareToday) / (1 - shareToday) : (day - today) / (daysInMonth - today);
        return round(spent + (total - spent) * progress);
    });
    return { values, total: round(total), basis: pattern ? 'pattern' : 'rate', months: pattern ? earlier.length : 0 };
}
