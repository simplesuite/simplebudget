import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';
import { cumulativeSpending, dayInMonth, observedDays, reportMonth } from '../lib/analyticsDates';

describe('analytics reporting dates', () => {
    it('uses the actual length of past months and caps the current month at today', () => {
        const today = dayjs('2024-04-12');
        expect(observedDays(reportMonth('February', 2024), today)).toBe(29);
        expect(observedDays(reportMonth('April', 2024), today)).toBe(12);
        expect(observedDays(reportMonth('May', 2024), today)).toBe(0);
        expect(observedDays(reportMonth(undefined, undefined), today)).toBe(0);
    });

    it('carries totals across quiet days and leaves dates beyond the cutoff empty', () => {
        const amounts = new Map([[2, 12.01], [4, 7.24], [6, 100]]);
        expect(cumulativeSpending(amounts, 5, 7)).toEqual([0, 12.01, 12.01, 19.25, 19.25, null, null]);
    });

    it('reaches the end of a historical month even when the last expense was earlier', () => {
        const amounts = new Map([[28, 18]]);
        expect(cumulativeSpending(amounts, 29, 31).slice(26)).toEqual([0, 18, 18, null, null]);
    });

    it('counts a transaction on the nearest day of the month it is filed under', () => {
        const april = reportMonth('April', 2026);
        expect(dayInMonth(dayjs('2026-03-28'), april)).toBe(1);
        expect(dayInMonth(dayjs('2026-04-09'), april)).toBe(9);
        expect(dayInMonth(dayjs('2026-05-03'), april)).toBe(30);
    });
});
