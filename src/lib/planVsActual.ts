import type { Dayjs } from 'dayjs';
import { supabase } from './supabase';

export interface SummaryRow {
    /** First day of the month, as YYYY-MM-DD. */
    month: string;
    rowKind: 'plan' | 'actual';
    sectionType: 'income' | 'expense';
    sectionName: string;
    categoryName: string;
    creatorID: string | null;
    planned: number;
    actual: number;
    txnCount: number;
}

export interface PlanActual {
    planned: number;
    actual: number;
}

export interface PlanCategory {
    key: string;
    name: string;
    /** One entry per month, oldest first; null when the category has no rows that month. */
    months: (PlanActual | null)[];
    /** Months where spending went past the plan, or where there was spending with no plan. */
    overCount: number;
    /** Months with a plan or any spending. */
    activeMonths: number;
    /** Total dollars spent above plan across the range. */
    overage: number;
    totalActual: number;
}

export interface PlanVsActual {
    categories: PlanCategory[];
    /** Transactions with no category. They have no plan. */
    uncategorized: (PlanActual | null)[];
    /** Every category plus uncategorized, per month. */
    totals: (PlanActual | null)[];
    /** Categories with a plan that stayed within it, per month. */
    within: ({ within: number; total: number } | null)[];
}

const UNCATEGORIZED = 'Uncategorized';
const EPSILON = 0.005;
const round = (value: number) => Math.round(value * 100) / 100;

export const isOver = ({ planned, actual }: PlanActual) => actual > planned + EPSILON;

function isMissingFunction(error: { code?: string }) {
    // PostgREST reports an unknown function as PGRST202; Postgres itself as 42883.
    return error.code === 'PGRST202' || error.code === '42883';
}

/**
 * Plan and actual rows for the range ending at `selectedMonth`.
 * Returns null when the database has no `budget_monthly_summary` function yet.
 */
export async function fetchBudgetSummary(
    budgetID: string, selectedMonth: Dayjs, range: number, today: Dayjs, signal: AbortSignal,
): Promise<SummaryRow[] | null> {
    signal.throwIfAborted();
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const { data, error } = await supabase.rpc('budget_monthly_summary', {
        p_budget: budgetID,
        p_from: selectedMonth.subtract(range - 1, 'month').startOf('month').format('YYYY-MM-DD'),
        p_to: selectedMonth.startOf('month').format('YYYY-MM-DD'),
        p_timezone: timezone,
        p_as_of: today.format('YYYY-MM-DD'),
    }).abortSignal(signal);
    if (error) {
        if (isMissingFunction(error)) return null;
        throw error;
    }
    return (data as any[]).map(row => ({
        month: String(row.month),
        rowKind: row.row_kind,
        sectionType: row.section_type,
        sectionName: row.section_name,
        categoryName: row.category_name,
        creatorID: row.creator_id ?? null,
        planned: Number(row.planned),
        actual: Number(row.actual),
        txnCount: Number(row.txn_count),
    }));
}

function add(into: PlanActual | null, planned: number, actual: number): PlanActual {
    return { planned: (into?.planned ?? 0) + planned, actual: (into?.actual ?? 0) + actual };
}

/**
 * Groups summary rows of one section type into per-category, per-month plan and actual.
 * Categories are matched by name across sections. `monthKeys` are YYYY-MM-DD month starts, oldest first.
 */
export function buildPlanVsActual(
    rows: readonly SummaryRow[], monthKeys: readonly string[], type: 'income' | 'expense',
): PlanVsActual {
    const monthIndex = new Map(monthKeys.map((key, index) => [key, index]));
    const named = new Map<string, { name: string; months: (PlanActual | null)[] }>();
    const uncategorized: (PlanActual | null)[] = monthKeys.map(() => null);
    const totals: (PlanActual | null)[] = monthKeys.map(() => null);

    for (const row of rows) {
        const index = monthIndex.get(row.month);
        if (index === undefined || row.sectionType !== type) continue;
        totals[index] = add(totals[index], row.planned, row.actual);
        if (row.sectionName === UNCATEGORIZED) {
            uncategorized[index] = add(uncategorized[index], row.planned, row.actual);
            continue;
        }
        const key = row.categoryName.trim().toLowerCase();
        let category = named.get(key);
        if (!category) named.set(key, category = { name: row.categoryName, months: monthKeys.map(() => null) });
        category.months[index] = add(category.months[index], row.planned, row.actual);
    }

    const roundPair = (pair: PlanActual | null) => pair && { planned: round(pair.planned), actual: round(pair.actual) };
    const categories = [...named].map(([key, { name, months }]): PlanCategory => {
        const cleaned = months.map(roundPair);
        const active = cleaned.filter((pair): pair is PlanActual => Boolean(pair) && (pair!.planned > 0 || pair!.actual > 0));
        return {
            key, name, months: cleaned,
            overCount: active.filter(isOver).length,
            activeMonths: active.length,
            overage: round(active.reduce((sum, pair) => sum + Math.max(0, pair.actual - pair.planned), 0)),
            totalActual: round(active.reduce((sum, pair) => sum + pair.actual, 0)),
        };
    }).sort((a, b) => b.overage - a.overage || b.totalActual - a.totalActual || a.name.localeCompare(b.name));

    const within = monthKeys.map((_, index) => {
        const planned = categories.flatMap(category => {
            const pair = category.months[index];
            return pair && pair.planned > 0 ? [pair] : [];
        });
        return planned.length ? { within: planned.filter(pair => !isOver(pair)).length, total: planned.length } : null;
    });

    return { categories, uncategorized: uncategorized.map(roundPair), totals: totals.map(roundPair), within };
}

export interface PersonSpending {
    /** Null for transactions with no recorded creator. */
    creatorID: string | null;
    /** One entry per month, oldest first. */
    months: number[];
    total: number;
}

/** Spending per creator and month, with refunds netted, largest total first. */
export function spendingByPerson(rows: readonly SummaryRow[], monthKeys: readonly string[]): PersonSpending[] {
    const monthIndex = new Map(monthKeys.map((key, index) => [key, index]));
    const people = new Map<string | null, number[]>();
    for (const row of rows) {
        const index = monthIndex.get(row.month);
        if (index === undefined || row.rowKind !== 'actual' || row.sectionType !== 'expense') continue;
        let months = people.get(row.creatorID);
        if (!months) people.set(row.creatorID, months = monthKeys.map(() => 0));
        months[index] += row.actual;
    }
    return [...people].map(([creatorID, months]) => ({
        creatorID, months: months.map(round), total: round(months.reduce((sum, amount) => sum + amount, 0)),
    })).sort((a, b) => b.total - a.total);
}
