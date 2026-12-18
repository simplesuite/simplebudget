import dayjs, { type Dayjs } from 'dayjs';
import { dayInMonth } from './analyticsDates';

interface Tx {
    categoryID: string | null;
    transactionDate: number;
    transactionType: string;
    amount: number | string;
}

export type SpendingItem<T extends Tx> = Omit<T, 'amount'> & {
    amount: number;
    /** The day of the month it counts on. */
    day: number;
    isExpense: boolean;
    /** Positive for an expense, negative for a refund. */
    signed: number;
};

/**
 * Transactions that make up spending for `month`, through day `dayCount`.
 *
 * A transaction filed under a category belongs to the month of that category whatever its date;
 * one with no category counts by its own date. Like the budget screen, a refund (income filed
 * under an expense category) reduces spending. Categories in income sections are not spending.
 * Transactions dated after `today` are upcoming and left out.
 */
export function monthSpending<T extends Tx>(
    transactions: readonly T[],
    sectionTypeOf: (categoryID: string) => string | undefined,
    month: Dayjs,
    dayCount: number,
    today: Dayjs,
): SpendingItem<T>[] {
    const endOfToday = today.endOf('day');
    return transactions.flatMap((transaction): SpendingItem<T>[] => {
        const date = dayjs(transaction.transactionDate);
        const isExpense = transaction.transactionType === 'expense';
        let day: number;
        if (transaction.categoryID === null) {
            if (!isExpense || !date.isSame(month, 'month')) return [];
            day = date.date();
        } else {
            if (sectionTypeOf(transaction.categoryID) !== 'expense' || date.isAfter(endOfToday)) return [];
            day = dayInMonth(date, month);
        }
        if (day < 1 || day > dayCount) return [];
        const amount = Number(transaction.amount);
        return [{ ...transaction, amount, day, isExpense, signed: isExpense ? amount : -amount }];
    });
}
