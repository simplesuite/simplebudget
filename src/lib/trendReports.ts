import dayjs, { type Dayjs } from 'dayjs';
import { observedDays } from './analyticsDates';
import { supabase } from './supabase';

export interface MonthData {
    dayCount: number;
    totalSpent: number;
    totalIncome: number;
    categorySpending: Map<string, number>;
    dailySpending: Map<number, number>;
}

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

const monthOffsets = [0, 1, 2, 12];
const pageSize = 500;

export async function fetchTrendReport(budgetID: string, selectedMonth: Dayjs, today: Dayjs, signal: AbortSignal) {
    const periods = monthOffsets.map(offset => {
        const month = selectedMonth.subtract(offset, 'month');
        const dayCount = observedDays(month, today);
        return {
            month,
            dayCount,
            start: month.valueOf(),
            end: month.add(dayCount, 'day').valueOf(),
        };
    });
    const ranges = periods.filter(period => period.dayCount > 0)
        .map(({ start, end }) => `and(transactionDate.gte.${start},transactionDate.lt.${end})`);

    const reports = new Map<string, MonthData>();
    if (!ranges.length) return periods.map(() => null);

    const daysByMonth = new Map(periods.map(({ month, dayCount }) => [month.format('MMMM YYYY'), dayCount]));
    let cursor: string | undefined;

    for (;;) {
        signal.throwIfAborted();
        // Match the budget through the category's section, as the individual month reads did.
        const query = supabase.from('transactions')
            .select(`recordID, amount, transactionDate, transactionType,
                category:categories!inner(categoryName, section:sections!inner(sectionType, sectionMonth, sectionYear))`)
            .eq('category.section.budgetID', budgetID)
            .in('transactionType', ['income', 'expense'])
            .or(ranges.join(','))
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
            if (sectionType !== transactionType || date.format('MMMM YYYY') !== key || date.date() > dayCount) continue;

            let report = reports.get(key);
            if (!report) {
                report = { dayCount, totalSpent: 0, totalIncome: 0, categorySpending: new Map(), dailySpending: new Map() };
                reports.set(key, report);
            }

            const amount = Number(transaction.amount);
            if (transactionType === 'expense') {
                const name = category.categoryName || 'Unknown';
                report.totalSpent += amount;
                report.categorySpending.set(name, (report.categorySpending.get(name) ?? 0) + amount);
                report.dailySpending.set(date.date(), (report.dailySpending.get(date.date()) ?? 0) + amount);
            } else {
                report.totalIncome += amount;
            }
        }

        if (data.length < pageSize) break;
        cursor = data[data.length - 1].recordID;
    }

    for (const report of reports.values()) {
        report.totalSpent = Math.round(report.totalSpent * 100) / 100;
        report.totalIncome = Math.round(report.totalIncome * 100) / 100;
    }
    return periods.map(({ month }) => reports.get(month.format('MMMM YYYY')) ?? null);
}
