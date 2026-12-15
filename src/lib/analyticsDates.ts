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
