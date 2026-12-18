import dayjs, { type Dayjs } from 'dayjs';
import { dayInMonth, observedDays } from './analyticsDates';
import { supabase } from './supabase';

export interface MonthData {
    dayCount: number;
    totalSpent: number;
    totalIncome: number;
    categorySpending: Map<string, number>;
    dailySpending: Map<number, number>;
    dailyIncome: Map<number, number>;
    /** Expense amounts per category per day, so a month can be cut to any day of the month. */
    categoryDaily: Map<string, Map<number, number>>;
}

export interface TrendReport {
    /** Index is the offset from the selected month: 0 is the selected month, 1 the month before it. */
    months: (MonthData | null)[];
    yearAgo: MonthData | null;
}

export const trendRanges = [3, 6, 12] as const;
export type TrendRange = typeof trendRanges[number];

interface TrendTransaction {
    recordID: string;
    amount: number;
    transactionDate: number;
    transactionType: string;
    category: {
        categoryName: string;
        section: {
            sectionType: string;
            sectionMonth: string;
            sectionYear: number;
        };
    };
}

const pageSize = 500;

function newMonthData(dayCount: number): MonthData {
    return {
        dayCount, totalSpent: 0, totalIncome: 0,
        categorySpending: new Map(), dailySpending: new Map(), dailyIncome: new Map(), categoryDaily: new Map(),
    };
}

function add(map: Map<number, number>, day: number, amount: number) {
    map.set(day, (map.get(day) ?? 0) + amount);
}

export async function fetchTrendReport(
    budgetID: string, selectedMonth: Dayjs, today: Dayjs, signal: AbortSignal, range: TrendRange = 3,
): Promise<TrendReport> {
    // The range's months plus the same month a year before the selected one.
    const offsets = [...Array.from({ length: range }, (_, index) => index), 12].filter((offset, index, all) => all.indexOf(offset) === index);
    const periods = offsets.map(offset => {
        const month = selectedMonth.subtract(offset, 'month');
        const dayCount = observedDays(month, today);
        return { offset, month, dayCount };
    });
    const empty = (): TrendReport => ({ months: Array.from({ length: range }, () => null), yearAgo: null });

    const observed = periods.filter(period => period.dayCount > 0);
    if (!observed.length) return empty();
    // Transactions belong to the month of the category they are filed under, whatever their date,
    // so filter by section month and year. The two lists can match months outside the range
    // (December 2025 and January 2026 also match December 2026), which the loop below skips.
    const years = [...new Set(observed.map(({ month }) => month.year()))];
    const monthNames = [...new Set(observed.map(({ month }) => month.format('MMMM')))];
    // Transactions dated after today are upcoming and are not counted yet.
    const latest = today.endOf('day');

    const reports = new Map<string, MonthData>();
    const daysByMonth = new Map(periods.map(({ month, dayCount }) => [month.format('MMMM YYYY'), dayCount]));
    const monthStarts = new Map(periods.map(({ month }) => [month.format('MMMM YYYY'), month]));
    // Categories are matched across months by name, ignoring case and surrounding spaces.
    const labels = new Map<string, string>();
    let cursor: string | undefined;

    for (;;) {
        signal.throwIfAborted();
        // Match the budget through the category's section, as the individual month reads did.
        const query = supabase.from('transactions')
            .select(`recordID, amount, transactionDate, transactionType,
                category:categories!inner(categoryName, section:sections!inner(sectionType, sectionMonth, sectionYear))`)
            .eq('category.section.budgetID', budgetID)
            .in('transactionType', ['income', 'expense'])
            .in('category.section.sectionYear', years)
            .in('category.section.sectionMonth', monthNames)
            .lte('transactionDate', latest.valueOf())
            .order('recordID')
            .limit(pageSize)
            .abortSignal(signal);
        if (cursor !== undefined) query.gt('recordID', cursor);

        const { data, error } = await query.overrideTypes<TrendTransaction[], { merge: false }>();
        if (error) throw error;

        for (const transaction of data) {
            const { category, transactionType } = transaction;
            const { sectionType, sectionMonth, sectionYear } = category.section;
            const key = `${sectionMonth} ${sectionYear}`;
            const date = dayjs(transaction.transactionDate);
            const dayCount = daysByMonth.get(key) ?? 0;
            if ((sectionType !== 'expense' && sectionType !== 'income') || dayCount === 0 || date.isAfter(latest)) continue;
            const day = dayInMonth(date, monthStarts.get(key)!);
            if (day > dayCount) continue;

            let report = reports.get(key);
            if (!report) {
                report = newMonthData(dayCount);
                reports.set(key, report);
            }

            // Like the budget screen, a transaction of the other type nets against its category:
            // a refund (income in an expense category) lowers spending, and an expense in an income category lowers income.
            const amount = (transactionType === sectionType ? 1 : -1) * Number(transaction.amount);
            if (sectionType === 'expense') {
                const raw = category.categoryName?.trim() || 'Unknown';
                const normalized = raw.toLowerCase();
                const name = labels.get(normalized) ?? (labels.set(normalized, raw), raw);
                report.totalSpent += amount;
                report.categorySpending.set(name, (report.categorySpending.get(name) ?? 0) + amount);
                add(report.dailySpending, day, amount);
                let daily = report.categoryDaily.get(name);
                if (!daily) report.categoryDaily.set(name, daily = new Map());
                add(daily, day, amount);
            } else {
                report.totalIncome += amount;
                add(report.dailyIncome, day, amount);
            }
        }

        if (data.length < pageSize) break;
        cursor = data[data.length - 1].recordID;
    }

    for (const report of reports.values()) {
        report.totalSpent = Math.round(report.totalSpent * 100) / 100;
        report.totalIncome = Math.round(report.totalIncome * 100) / 100;
    }
    const monthFor = (offset: number) => reports.get(selectedMonth.subtract(offset, 'month').format('MMMM YYYY')) ?? null;
    return { months: Array.from({ length: range }, (_, offset) => monthFor(offset)), yearAgo: monthFor(12) };
}
