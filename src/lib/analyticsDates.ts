import dayjs, { type Dayjs } from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';

dayjs.extend(customParseFormat);

export function reportMonth(month: string | undefined, year: number | undefined): Dayjs {
    return dayjs(`${month} ${year}`, 'MMMM YYYY', true).startOf('month');
}

export function observedDays(month: Dayjs, today: Dayjs): number {
    if (!month.isValid() || month.isAfter(today, 'month')) return 0;
    return month.isSame(today, 'month') ? today.date() : month.daysInMonth();
}

/**
 * The day of `month` that a transaction counts on. A transaction filed under a month's budget
 * belongs to that month even when its date is outside it, so earlier dates count on day 1 and
 * later ones on the last day.
 */
export function dayInMonth(date: Dayjs, month: Dayjs): number {
    if (date.isBefore(month.startOf('month'))) return 1;
    if (date.isAfter(month.endOf('month'))) return month.daysInMonth();
    return date.date();
}

export function cumulativeSpending(
    dailyAmounts: ReadonlyMap<number, number>,
    observedDayCount: number,
    axisDayCount = observedDayCount,
): (number | null)[] {
    let cumulative = 0;
    return Array.from({ length: axisDayCount }, (_, index) => {
        const day = index + 1;
        if (day > observedDayCount) return null;
        cumulative += dailyAmounts.get(day) ?? 0;
        return Math.round(cumulative * 100) / 100;
    });
}
