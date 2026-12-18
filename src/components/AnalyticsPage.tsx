import { desktopLayoutQuery } from '../lib/useDesktopLayout';
import React from 'react';
import { alpha } from '@mui/material/styles';
import type { ReactNode } from 'react';
import Paper from '@mui/material/Paper';
import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import { useTableStore } from '../store/tableStore';
import Typography from '@mui/material/Typography';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import LockIcon from '@mui/icons-material/Lock';
import dayjs, { type Dayjs } from 'dayjs';
import { cumulativeSpending, observedDays, reportMonth } from '../lib/analyticsDates';
import ButtonBase from '@mui/material/ButtonBase';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import Alert from '@mui/material/Alert';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { useModalStore } from '../store/modalStore';
import { SUPABASE_URL } from '../lib/supabase';
import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { useOutletContext } from 'react-router-dom';
import { fetchTrendReport, trendRanges, type MonthData, type TrendRange } from '../lib/trendReports';
import { baselineAverage, categoryMovers, compare, cutAt, projectMonth, type Comparison } from '../lib/trendMetrics';
import { monthSpending } from '../lib/monthSpending';
import { buildPlanVsActual, fetchBudgetSummary, spendingByPerson } from '../lib/planVsActual';
import UserAvatar from './subcomponents/UserAvatar';
import PlanVsActualTable, { PlanTile } from './subcomponents/PlanVsActualTable';
import Button from '@mui/material/Button';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import { trendsQueryClient } from '../lib/trendsQueryClient';
import { useEntitlement } from '../lib/checkout';
import { chartColors, currency, SeriesChart } from './subcomponents/AnalyticsCharts';
import EmptyState from './subcomponents/EmptyState';
import AddedByAvatar from './subcomponents/AddedByAvatar';
import { useBudgetMembers } from './extras/useBudgetMembers';
import { useGlobalStore } from '../store/globalStore';
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';

const panelGrid = {
    display: 'grid', gap: 2, gridTemplateColumns: 'minmax(0, 1fr)',
    [desktopLayoutQuery]: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
};

function Panel({ title, detail, children }: { title: string; detail?: string; children: ReactNode }) {
    return (
        <Paper component="section" variant="outlined" sx={{ p: { xs: 2, lg: 2.5 }, borderRadius: 3, minWidth: 0 }}>
            <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 700 }}>{title}</Typography>
            {detail && <Typography variant="body2" color="text.secondary">{detail}</Typography>}
            <Box sx={{ mt: 1.5 }}>{children}</Box>
        </Paper>
    );
}

function SectionHeading({ children }: { children: ReactNode }) {
    return <Typography component="h2" sx={{ fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em', mb: 1.5 }}>{children}</Typography>;
}

const shareFormatter = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 });

function DistributionPanel({ title, data }: { title: string; data: { name: string; value: number }[] }) {
    const total = data.reduce((sum, entry) => sum + entry.value, 0);
    const ranked = data.length > 1;
    return (
        <Panel title={title}>
            {ranked && (
                <Typography variant="h5" sx={{ fontWeight: 700, mb: 1, fontVariantNumeric: 'tabular-nums' }}>
                    {currency.format(total)}
                </Typography>
            )}
            <Box component="ul" sx={{ p: 0, m: 0, listStyle: 'none' }}>
                {data.map((entry, index) => {
                    const share = entry.value / total;
                    return (
                        <Box component="li" key={index} sx={{ py: 1, borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}>
                            <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 1, alignItems: 'baseline' }}>
                                <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{entry.name}</Typography>
                                <Typography variant="body2" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                                    {currency.format(entry.value)}
                                </Typography>
                            </Box>
                            {ranked && (
                                <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 4.5em', gap: 1, alignItems: 'center' }}>
                                    <Box aria-hidden sx={{ height: 6, borderRadius: 2, bgcolor: 'action.hover', overflow: 'hidden' }}>
                                        <Box sx={{ width: `${share * 100}%`, height: '100%', bgcolor: 'primary.main', borderRadius: 2 }} />
                                    </Box>
                                    <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                                        {share < 0.001 ? '<0.1%' : shareFormatter.format(share)}
                                    </Typography>
                                </Box>
                            )}
                        </Box>
                    );
                })}
            </Box>
        </Panel>
    );
}

type Expense = { recordID: string; title: string; amount: number; transactionDate: number; creatorID?: string | null };

function LargestExpenses({ expenses }: { expenses: Expense[] }) {
    const setCurrentTransaction = useModalStore(s => s.setCurrentTransaction);
    const setEditTransaction = useModalStore(s => s.setEditTransaction);
    const largest = expenses[0].amount;
    const currentUserID: string | undefined = useGlobalStore(s => s.currentUser?.recordID);
    const { byID: memberByID, multiMember } = useBudgetMembers();
    return (
        <Panel title="Largest expenses">
            <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
                {expenses.map(expense => {
                    const share = largest > 0 ? Math.max(0, expense.amount / largest) : 0;
                    return (
                        <Box component="li" key={expense.recordID} sx={{ '& + li': { borderTop: 1, borderColor: 'divider' } }}>
                            <ButtonBase
                                onClick={() => {
                                    setCurrentTransaction(expense.recordID);
                                    setEditTransaction(true);
                                }}
                                sx={{
                                    width: '100%', textAlign: 'left', display: 'flex', gap: 1, px: 1, py: 1.25, borderRadius: 2,
                                    '&:hover': { bgcolor: 'action.hover' },
                                    '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
                                }}
                            >
                                {multiMember && (
                                    <Box sx={{ pt: 0.25 }}>
                                        <AddedByAvatar creatorID={expense.creatorID} currentUserID={currentUserID} members={memberByID} size={22} />
                                    </Box>
                                )}
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                                        {expense.title || 'Untitled expense'}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary">
                                        {dayjs(expense.transactionDate).format('MMM D')}
                                    </Typography>
                                    <Box sx={{
                                        display: 'grid', gridTemplateColumns: `minmax(0, ${share}fr) max-content minmax(0, ${1 - share}fr)`,
                                        gap: 1, alignItems: 'center',
                                    }}>
                                        <Box aria-hidden sx={{ height: 7, bgcolor: 'secondary.main', borderRadius: 2 }} />
                                        <Typography variant="body2" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                                            {currency.format(expense.amount)}
                                        </Typography>
                                    </Box>
                                </Box>
                                <ChevronRightIcon fontSize="small" color="action" />
                            </ButtonBase>
                        </Box>
                    );
                })}
            </Box>
        </Panel>
    );
}

function partialCutoff(date: Dayjs, dayCount: number | undefined) {
    return dayCount && dayCount < date.daysInMonth() ? date.date(dayCount).format('MMM D') : undefined;
}

function LockedAnalytics({ title, description }: { title: string; description: string }) {
    return (
        <Paper variant="outlined" sx={{ borderRadius: 3 }}>
            <EmptyState icon={<LockIcon />} title={title} description={description} />
        </Paper>
    );
}

function ThisMonthTab({ hasPro }: { hasPro: boolean }) {
    const categoriesArray = useTableStore(s => s.categories);
    const sectionsArray = useTableStore(s => s.sections);
    const transactionsArray = useTableStore(s => s.transactions);
    const { month, year } = useTableStore(s => s.currentBudgetAndMonth);
    const date = reportMonth(month, year);
    const dayCount = observedDays(date, dayjs());
    const cutoff = partialCutoff(date, dayCount);

    const incomeData = categoriesArray
        .filter(c => sectionsArray.find(s => s.recordID === c.sectionID)?.sectionType === 'income')
        .filter(c => c.amount > 0)
        .map(c => ({ name: c.categoryName, value: c.amount }))
        .sort((a, b) => b.value - a.value);

    const expenseData = sectionsArray
        .filter(s => s.sectionType === 'expense')
        .map(s => ({
            name: s.sectionName,
            value: categoriesArray
                .filter(c => c.sectionID === s.recordID)
                .reduce((acc, c) => acc + c.amount, 0),
        }))
        .filter(d => d.value > 0)
        .sort((a, b) => b.value - a.value);

    const sectionTypeOf = (categoryID: string) =>
        sectionsArray.find(section => section.recordID === categoriesArray.find(category => category.recordID === categoryID)?.sectionID)?.sectionType;
    const spending = monthSpending(transactionsArray, sectionTypeOf, date, dayCount, dayjs());
    const expenses = spending.filter(item => item.isExpense) as unknown as (Expense & { day: number })[];
    const refundTotal = spending.filter(item => !item.isExpense).reduce((sum, item) => sum + item.amount, 0);

    const dailyAmounts = new Map<number, number>();
    const weekdayAmounts = Array<number>(7).fill(0);
    const weeklyCounts = Array<number>(Math.ceil(dayCount / 7)).fill(0);
    for (const item of spending) {
        dailyAmounts.set(item.day, (dailyAmounts.get(item.day) ?? 0) + item.signed);
        weekdayAmounts[dayjs(item.transactionDate).day()] += item.signed;
        if (item.isExpense) weeklyCounts[Math.floor((item.day - 1) / 7)] += 1;
    }

    const spendingByDay = cumulativeSpending(dailyAmounts, dayCount);
    const expenseTransactionCount = expenses.length;
    const grossExpenseAmount = expenses.reduce((sum, expense) => sum + expense.amount, 0);
    const totalExpenseAmount = grossExpenseAmount - refundTotal;
    const avgTransactionSize = expenseTransactionCount ? grossExpenseAmount / expenseTransactionCount : 0;
    const topExpenses = [...expenses].sort((a, b) => b.amount - a.amount).slice(0, 5);

    return (
        <Stack spacing={3}>
            <Box>
                <SectionHeading>Budget plan</SectionHeading>
                {incomeData.length || expenseData.length ? (
                    <Box sx={panelGrid}>
                        {incomeData.length > 0 && <DistributionPanel title="Planned income" data={incomeData} />}
                        {expenseData.length > 0 && <DistributionPanel title="Planned expenses" data={expenseData} />}
                    </Box>
                ) : (
                    <Paper variant="outlined" sx={{ borderRadius: 3 }}>
                        <EmptyState icon={<AssessmentOutlinedIcon />} title="No planned amounts yet"
                            description="Set amounts in your budget categories to see the breakdown here." />
                    </Paper>
                )}
            </Box>
            {hasPro ? (
                <Box>
                    <SectionHeading>Spending activity</SectionHeading>
                    {cutoff && <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                        Through {cutoff}
                    </Typography>}
                    {spending.length ? (
                        <Stack spacing={2}>
                            <Paper component="section" variant="outlined" sx={{
                                minWidth: 0, borderRadius: 3, p: { xs: 2, lg: 2.5 },
                                backgroundImage: theme => `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.1)}, transparent 70%)`,
                            }}>
                                <Box component="dl" sx={{
                                    m: 0, display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, minmax(0, 1fr))' },
                                    gap: 2, '& > :first-of-type': { gridColumn: { xs: '1 / -1', sm: 'auto' } },
                                }}>
                                    {[
                                        { label: refundTotal > 0 ? 'Total spent (net)' : 'Total spent', value: currency.format(totalExpenseAmount) },
                                        { label: 'Expense transactions', value: String(expenseTransactionCount) },
                                        { label: 'Average expense', value: currency.format(avgTransactionSize) },
                                    ].map(({ label, value }) => (
                                        <Box key={label}>
                                            <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
                                            <Typography component="dd" sx={{
                                                m: 0, fontSize: { xs: 22, lg: 30 }, fontWeight: 700, overflowWrap: 'anywhere',
                                                letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums',
                                            }}>{value}</Typography>
                                        </Box>
                                    ))}
                                </Box>
                                {refundTotal > 0 && (
                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
                                        {currency.format(grossExpenseAmount)} of expenses less {currency.format(refundTotal)} in refunds
                                    </Typography>
                                )}
                            </Paper>
                            <Panel title="Spending over time" detail="Cumulative expenses by calendar day">
                                <SeriesChart label="Cumulative expenses" kind="area" stepped height={256}
                                    categories={spendingByDay.map((_, index) => date.date(index + 1).format('MMM D'))}
                                    series={[{ name: 'Total spent', color: chartColors[0], values: spendingByDay }]} />
                            </Panel>
                            <Box sx={panelGrid}>
                                {weekdayAmounts.some(amount => amount > 0) && (
                                    <Panel title="Spending by weekday">
                                        <SeriesChart label="Spending by weekday" categories={['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']}
                                            series={[{ name: 'Spent', color: chartColors[4], values: weekdayAmounts }]} />
                                    </Panel>
                                )}
                                <Panel title="Expenses by week" detail="Transaction count by days of the month">
                                    <SeriesChart label="Expense transactions by week" unit="count"
                                        categories={weeklyCounts.map((_, index) => {
                                            const first = index * 7 + 1;
                                            const last = Math.min(dayCount, (index + 1) * 7);
                                            return first === last ? String(first) : `${first}–${last}`;
                                        })}
                                        series={[{ name: 'Transactions', color: chartColors[6], values: weeklyCounts }]} />
                                </Panel>
                            </Box>
                            {topExpenses.length > 0 && <LargestExpenses expenses={topExpenses} />}
                        </Stack>
                    ) : (
                        <Paper variant="outlined" sx={{ borderRadius: 3 }}>
                            <EmptyState title="No expenses recorded" description="Expense transactions will appear here once you add them." />
                        </Paper>
                    )}
                </Box>
            ) : (
                <LockedAnalytics title="Spending activity is a Pro feature"
                    description="Upgrade to Pro for spending totals, transaction breakdowns, and historical trends." />
            )}
        </Stack>
    );
}

function ComparisonPanel({ title, current, prior, currentDate, priorDate }: {
    title: string;
    current: MonthData | null | undefined;
    prior: MonthData | null | undefined;
    currentDate: Dayjs;
    priorDate: Dayjs;
}) {
    const periods = [
        { date: priorDate, cutoff: partialCutoff(priorDate, prior?.dayCount) },
        { date: currentDate, cutoff: partialCutoff(currentDate, current?.dayCount) },
    ];
    const measures = [
        { label: 'Income', current: current?.totalIncome, prior: prior?.totalIncome },
        { label: 'Expenses', current: current?.totalSpent, prior: prior?.totalSpent },
    ];

    return (
        <Panel title={title}>
            <Box sx={{ overflowX: 'auto' }}>
                <Table size="small" aria-label={title} sx={{
                    minWidth: 260, fontVariantNumeric: 'tabular-nums',
                    '& .MuiTableCell-root': { px: 0.75, py: 1, borderColor: 'divider' },
                    '& tbody tr:last-child > *': { borderBottom: 0 },
                }}>
                    <TableHead>
                        <TableRow>
                            <TableCell scope="col">Measure</TableCell>
                            {periods.map(({ date, cutoff }) => (
                                <TableCell key={date.valueOf()} scope="col" align="right">
                                    {date.format('MMM YYYY')}
                                    {cutoff && <Typography component="span" variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                        Through {cutoff}
                                    </Typography>}
                                </TableCell>
                            ))}
                            <TableCell scope="col" align="right">Change</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {measures.map(({ label, current, prior }) => {
                            const change = current === undefined || prior === undefined ? null : Math.round((current - prior) * 100) / 100;
                            return (
                                <TableRow key={label}>
                                    <TableCell component="th" scope="row" sx={{ fontWeight: 600 }}>{label}</TableCell>
                                    <TableCell align="right" sx={{ color: prior === undefined ? 'text.secondary' : 'text.primary' }}>
                                        {prior === undefined ? 'No data' : currency.format(prior)}
                                    </TableCell>
                                    <TableCell align="right" sx={{ color: current === undefined ? 'text.secondary' : 'text.primary' }}>
                                        {current === undefined ? 'No data' : currency.format(current)}
                                    </TableCell>
                                    <TableCell align="right" sx={{ fontWeight: 700, color: change === null ? 'text.secondary' : 'text.primary' }}>
                                        {change === null ? '—' : `${change > 0 ? '+' : ''}${currency.format(change)}`}
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
            </Box>
        </Panel>
    );
}

function TrendsSkeleton() {
    return (
        <Box role="status">
            <Box component="span" sx={{
                position: 'absolute', width: '1px', height: '1px', overflow: 'hidden',
                clipPath: 'inset(50%)', whiteSpace: 'nowrap',
            }}>
                Loading trends…
            </Box>
            <Stack aria-hidden="true" spacing={3} sx={{
                '@media (prefers-reduced-motion: reduce)': { '& .MuiSkeleton-root': { animation: 'none' } },
            }}>
                <Box>
                    <SectionHeading>Income and expenses</SectionHeading>
                    <Box sx={panelGrid}>
                        {['Month over month', 'Year over year'].map(title => (
                            <Panel key={title} title={title}>
                                {[0, 1, 2].map(row => (
                                    <Box key={row} sx={{
                                        display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 1.25,
                                        px: 0.75, py: 1, borderBottom: row < 2 ? 1 : 0, borderColor: 'divider',
                                    }}>
                                        {[0, 1, 2, 3].map(column => (
                                            <Skeleton key={column} variant="text" height={20}
                                                sx={{ width: column === 0 ? '85%' : '75%', ml: column === 0 ? 0 : 'auto' }} />
                                        ))}
                                    </Box>
                                ))}
                            </Panel>
                        ))}
                    </Box>
                </Box>
                <Box>
                    <SectionHeading>Spending trends</SectionHeading>
                    <Stack spacing={2}>
                        {['Category spending', 'Spending pace'].map(title => (
                            <Panel key={title} title={title}>
                                <Skeleton variant="text" width="55%" height={20} sx={{ mb: 1.5 }} />
                                <Skeleton variant="rounded" height={228} />
                                <Stack direction="row" spacing={1.5} sx={{ justifyContent: "center", mt: 1 }}>
                                    <Skeleton variant="text" width={56} />
                                    <Skeleton variant="text" width={76} />
                                    <Skeleton variant="text" width={62} />
                                </Stack>
                            </Panel>
                        ))}
                    </Stack>
                </Box>
            </Stack>
        </Box>
    );
}

const rangeStorageKey = 'trendsRange';

function readRange(): TrendRange {
    try {
        const stored = Number(localStorage.getItem(rangeStorageKey));
        return trendRanges.find(range => range === stored) ?? 3;
    } catch {
        return 3;
    }
}

function signedCurrency(value: number) {
    return `${value > 0 ? '+' : value < 0 ? '-' : ''}${currency.format(Math.abs(value))}`;
}

function describeChange({ change, percent }: Comparison) {
    if (change === 0) return 'Same as average';
    const percentText = percent === null ? '' : ` (${change > 0 ? '+' : '-'}${Math.round(Math.abs(percent) * 100)}%)`;
    return `${signedCurrency(change)}${percentText} vs. average`;
}

function StatTile({ label, value, comparison, goodWhen, detail }: {
    label: string; value: number; comparison: Comparison | null; goodWhen: 'up' | 'down'; detail: string;
}) {
    const good = comparison && comparison.change !== 0 ? (comparison.change > 0) === (goodWhen === 'up') : null;
    return (
        <Paper component="section" variant="outlined" sx={{ p: { xs: 2, lg: 2.5 }, borderRadius: 3, minWidth: 0 }}>
            <Typography component="h3" variant="body2" color="text.secondary">{label}</Typography>
            <Typography sx={{ fontSize: { xs: 22, lg: 28 }, fontWeight: 700, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>
                {currency.format(value)}
            </Typography>
            <Typography variant="body2" sx={{ color: good === null ? 'text.secondary' : good ? 'success.main' : 'warning.main', fontWeight: 600 }}>
                {comparison ? describeChange(comparison) : 'No prior months to compare'}
            </Typography>
            <Typography variant="caption" color="text.secondary">{detail}</Typography>
        </Paper>
    );
}

function TrendsTab() {
    const { budgetID, month, year } = useTableStore(s => s.currentBudgetAndMonth);
    const accountID = useOutletContext<string | undefined>();
    const [range, setRange] = React.useState<TrendRange>(readRange);
    const currentDate = reportMonth(month, year);
    const today = dayjs();
    const enabled = Boolean(accountID && budgetID && currentDate.isValid());
    const { data: report, isPending, isError, isPaused } = useQuery({
        queryKey: ['trends', budgetID, accountID, SUPABASE_URL, year, month, range, today.format('YYYY-MM-DD')],
        queryFn: ({ signal }) => fetchTrendReport(budgetID, currentDate, today, signal, range),
        enabled,
        // Monthly summaries contain Maps for the charts and category breakdowns.
        structuralSharing: false,
    });

    // Plan vs. actual comes from the budget_monthly_summary function, which an older database may not have.
    const summary = useQuery({
        queryKey: ['trends', budgetID, accountID, SUPABASE_URL, 'summary', year, month, range, today.format('YYYY-MM-DD')],
        queryFn: ({ signal }) => fetchBudgetSummary(budgetID, currentDate, range, today, signal),
        enabled,
    });
    const [showAllCategories, setShowAllCategories] = React.useState(false);
    const currentUserID: string | undefined = useGlobalStore(s => s.currentUser?.recordID);
    const { members, byID: memberByID, multiMember } = useBudgetMembers();

    if (!report && isPaused) {
        return <Alert severity="info">Connect to the internet to load historical trends.</Alert>;
    }
    if (!report && (!accountID || (enabled && isPending))) {
        return <TrendsSkeleton />;
    }
    if (!report && isError) {
        return <Alert severity="error">Historical data could not be loaded.</Alert>;
    }

    const months = report?.months ?? [];
    const [thisMonth, lastMonth, twoMonthsAgo] = months;
    const oneYearAgo = report?.yearAgo;
    const priors = months.slice(1);
    const day = thisMonth?.dayCount ?? 0;
    const partialThrough = partialCutoff(currentDate, thisMonth?.dayCount);

    // Prior months are cut to the same day of the month so they compare like for like.
    const comparisons = [
        { title: 'Month over month', prior: lastMonth, date: currentDate.subtract(1, 'month') },
        { title: 'Year over year', prior: oneYearAgo, date: currentDate.subtract(12, 'month') },
    ].filter(({ prior }) => thisMonth || prior)
        .map(item => ({ ...item, prior: item.prior && thisMonth ? cutAt(item.prior, day) : item.prior }));

    const baselineDetail = (baseline: { months: number } | null) => baseline
        ? `${partialThrough ? `Through ${partialThrough} · ` : ''}average of ${baseline.months} prior ${baseline.months === 1 ? 'month' : 'months'}`
        : '';
    const incomeBaseline = baselineAverage(priors, day, m => m.totalIncome);
    const spentBaseline = baselineAverage(priors, day, m => m.totalSpent);
    const netBaseline = baselineAverage(priors, day, m => m.totalIncome - m.totalSpent);
    const stats = thisMonth ? [
        { label: 'Income', value: thisMonth.totalIncome, baseline: incomeBaseline, goodWhen: 'up' as const },
        { label: 'Expenses', value: thisMonth.totalSpent, baseline: spentBaseline, goodWhen: 'down' as const },
        { label: 'Income minus expenses', value: Math.round((thisMonth.totalIncome - thisMonth.totalSpent) * 100) / 100, baseline: netBaseline, goodWhen: 'up' as const },
    ] : [];

    const rangeDates = Array.from({ length: range }, (_, offset) => currentDate.subtract(offset, 'month')).reverse();
    const rangeMonths = [...months].reverse();
    const monthLabels = rangeDates.map(date => date.format(range === 12 ? 'MMM YY' : 'MMM'));
    const hasCashFlow = rangeMonths.some(Boolean);
    const cashFlowSeries = [
        { name: 'Income', color: chartColors[2], values: rangeMonths.map(m => m ? m.totalIncome : null) },
        { name: 'Expenses', color: chartColors[3], values: rangeMonths.map(m => m ? m.totalSpent : null) },
        {
            name: 'Income minus expenses', color: chartColors[0], type: 'line' as const,
            values: rangeMonths.map(m => m ? Math.round((m.totalIncome - m.totalSpent) * 100) / 100 : null),
        },
    ];

    const monthKeys = rangeDates.map(date => date.format('YYYY-MM-01'));
    const expensePlan = summary.data ? buildPlanVsActual(summary.data, monthKeys, 'expense') : null;
    const incomePlan = summary.data ? buildPlanVsActual(summary.data, monthKeys, 'income') : null;
    const hasPlan = [expensePlan, incomePlan].some(model => model?.totals.some(total => total && total.planned > 0));
    const expenseNow = expensePlan?.totals.at(-1);
    const incomeNow = incomePlan?.totals.at(-1);
    const elapsed = partialThrough ? day / currentDate.daysInMonth() : 1;
    const elapsedCaption = partialThrough ? `Through ${partialThrough} · ${Math.round(elapsed * 100)}% of the month elapsed` : undefined;
    const visibleCategories = showAllCategories ? Infinity : 12;

    // Who added the spending, for budgets with more than one member.
    const people = multiMember && summary.data ? spendingByPerson(summary.data, monthKeys) : [];
    const personName = (creatorID: string | null) => creatorID === null ? 'Unknown'
        : creatorID === currentUserID ? 'You'
            : memberByID.get(creatorID)?.fullName?.trim() || 'Former member';
    const memberOrder = members.map(member => member.recordID);
    const personChartColor = (creatorID: string | null, index: number) =>
        creatorID === null ? '#8a8f98' : chartColors[(memberOrder.indexOf(creatorID) >= 0 ? memberOrder.indexOf(creatorID) : index) % chartColors.length];
    const peopleTotal = people.reduce((sum, person) => sum + person.total, 0);

    const movers = categoryMovers(thisMonth, priors);
    const rangeTotals = new Map<string, number>();
    months.forEach(m => m?.categorySpending.forEach((amount, name) => rangeTotals.set(name, (rangeTotals.get(name) ?? 0) + amount)));
    const topCategories = [...rangeTotals].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name]) => name);

    const categoryMonths = [twoMonthsAgo, lastMonth, thisMonth];
    const categoryDates = [2, 1, 0].map(offset => currentDate.subtract(offset, 'month'));
    const paceColors = [chartColors[4], chartColors[1], chartColors[0]];
    const paceMonths = categoryMonths.flatMap((month, index) => month ? [{
        date: categoryDates[index], color: paceColors[index], month,
    }] : []);
    const paceDayCount = Math.max(0, ...paceMonths.map(({ date }) => date.daysInMonth()));
    const paceDays = Array.from({ length: paceDayCount }, (_, index) => index + 1);
    const paceSeries = paceMonths.map(({ date, color, month }) => ({
        name: date.format('MMM YYYY'),
        color,
        values: cumulativeSpending(month.dailySpending, month.dayCount, paceDayCount),
    }));

    const projection = partialThrough && thisMonth ? projectMonth(thisMonth, priors, currentDate.daysInMonth()) : null;
    const projectedSeries = projection ? [{
        name: `${currentDate.format('MMM YYYY')} (projected)`, color: paceColors[2], values: [
            ...projection.values, ...Array<number | null>(Math.max(0, paceDayCount - projection.values.length)).fill(null),
        ], stepped: false, dashed: true,
    }] : [];

    if (!hasCashFlow && !comparisons.length) {
        return (
            <Paper variant="outlined" sx={{ borderRadius: 3 }}>
                <EmptyState icon={<AssessmentOutlinedIcon />} title="No historical trends yet"
                    description="Historical comparisons appear as you record income and expenses in your budget categories." />
            </Paper>
        );
    }

    return (
        <Stack spacing={3}>
            {isError && <Alert severity="warning">Trends could not be refreshed. Showing the last loaded report.</Alert>}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Typography variant="body2" color="text.secondary">
                    Ending {currentDate.format('MMMM YYYY')}{partialThrough ? ` · through ${partialThrough}` : ''}
                </Typography>
                <ToggleButtonGroup exclusive size="small" value={range} aria-label="Months to show"
                    onChange={(_, next: TrendRange | null) => {
                        if (!next) return;
                        setRange(next);
                        try { localStorage.setItem(rangeStorageKey, String(next)); } catch { }
                    }}>
                    {trendRanges.map(option => <ToggleButton key={option} value={option}>{option} months</ToggleButton>)}
                </ToggleButtonGroup>
            </Box>
            {stats.length > 0 && (
                <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(3, minmax(0, 1fr))' } }}>
                    {stats.map(({ label, value, baseline, goodWhen }) => (
                        <StatTile key={label} label={label} value={value} goodWhen={goodWhen}
                            comparison={baseline ? compare(value, baseline.value) : null} detail={baselineDetail(baseline)} />
                    ))}
                </Box>
            )}
            {hasCashFlow && (
                <Box>
                    <SectionHeading>Cash flow</SectionHeading>
                    <Panel title="Income and expenses by month" detail={partialThrough
                        ? `${currentDate.format('MMM')} is through ${partialThrough}`
                        : undefined}>
                        <SeriesChart label="Income, expenses and net by month" height={260}
                            categories={monthLabels} series={cashFlowSeries} />
                    </Panel>
                </Box>
            )}
            {summary.isPending && enabled && <Skeleton variant="rounded" height={160} />}
            {summary.isError && <Alert severity="warning">Plan vs. actual could not be loaded.</Alert>}
            {expensePlan && incomePlan && hasPlan && (
                <Box>
                    <SectionHeading>Plan vs. actual</SectionHeading>
                    <Stack spacing={2}>
                        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } }}>
                            {expenseNow && <PlanTile label={`Spent in ${currentDate.format('MMMM')}`} actual={expenseNow.actual}
                                planned={expenseNow.planned} verb="Spent" goodWhen="under" caption={elapsedCaption} />}
                            {incomeNow && <PlanTile label={`Income in ${currentDate.format('MMMM')}`} actual={incomeNow.actual}
                                planned={incomeNow.planned} verb="Received" goodWhen="over" caption={elapsedCaption} />}
                        </Box>
                        <Panel title="Planned vs. actual spending" detail={partialThrough
                            ? `${currentDate.format('MMM')} actual is through ${partialThrough}; the plan is for the full month`
                            : undefined}>
                            <SeriesChart label="Planned and actual spending by month" height={240} categories={monthLabels}
                                series={[
                                    { name: 'Planned', color: chartColors[0], values: expensePlan.totals.map(total => total ? total.planned : null) },
                                    { name: 'Actual', color: chartColors[1], values: expensePlan.totals.map(total => total ? total.actual : null) },
                                ]} />
                        </Panel>
                        {expensePlan.categories.length > 0 && (
                            <Panel title="Spending vs. plan by category"
                                detail="Each cell is spending as a share of that month's plan. Shaded cells went over plan.">
                                <PlanVsActualTable model={expensePlan} monthLabels={monthLabels} visible={visibleCategories} />
                                {expensePlan.categories.length > 12 && (
                                    <Button size="small" sx={{ mt: 1 }} onClick={() => setShowAllCategories(value => !value)}>
                                        {showAllCategories ? 'Show fewer categories' : `Show all ${expensePlan.categories.length} categories`}
                                    </Button>
                                )}
                            </Panel>
                        )}
                    </Stack>
                </Box>
            )}
            {people.length > 0 && (
                <Box>
                    <SectionHeading>Spending by person</SectionHeading>
                    <Stack spacing={2}>
                        <Panel title="Spending by person each month"
                            detail="Who added the spending. Refunds reduce the person who added them.">
                            <SeriesChart label="Spending by person by month" height={240} stack categories={monthLabels}
                                series={people.map((person, index) => ({
                                    name: personName(person.creatorID), color: personChartColor(person.creatorID, index), values: person.months,
                                }))} />
                            <Box sx={{ overflowX: 'auto', mt: 1.5 }}>
                                <Table size="small" aria-label="Spending by person" sx={{
                                    minWidth: 280, fontVariantNumeric: 'tabular-nums',
                                    '& .MuiTableCell-root': { px: 0.75, py: 1, borderColor: 'divider' },
                                    '& tbody tr:last-child > *': { borderBottom: 0 },
                                }}>
                                    <TableHead>
                                        <TableRow>
                                            <TableCell scope="col">Person</TableCell>
                                            <TableCell scope="col" align="right">{currentDate.format('MMM YYYY')}</TableCell>
                                            <TableCell scope="col" align="right">Last {range} months</TableCell>
                                            <TableCell scope="col" align="right">Share</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {people.map(person => (
                                            <TableRow key={person.creatorID ?? 'unknown'}>
                                                <TableCell component="th" scope="row">
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                        <UserAvatar user={{ recordID: person.creatorID ?? '', fullName: memberByID.get(person.creatorID ?? '')?.fullName ?? null }}
                                                            sx={{ width: 24, height: 24, fontSize: 11, ...(person.creatorID === null ? { bgcolor: 'action.disabledBackground', color: 'text.secondary' } : {}) }} />
                                                        <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{personName(person.creatorID)}</Typography>
                                                    </Box>
                                                </TableCell>
                                                <TableCell align="right">{currency.format(person.months.at(-1) ?? 0)}</TableCell>
                                                <TableCell align="right">{currency.format(person.total)}</TableCell>
                                                <TableCell align="right">{peopleTotal > 0 ? `${Math.round(person.total / peopleTotal * 100)}%` : '—'}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </Box>
                        </Panel>
                    </Stack>
                </Box>
            )}
            {comparisons.length > 0 && (
                <Box>
                    <SectionHeading>Income and expenses</SectionHeading>
                    <Box sx={panelGrid}>
                        {comparisons.map(({ title, prior, date }) => (
                            <ComparisonPanel key={title} title={title} current={thisMonth} prior={prior}
                                currentDate={currentDate} priorDate={date} />
                        ))}
                    </Box>
                </Box>
            )}
            {topCategories.length > 0 && (
                <Box>
                    <SectionHeading>Spending trends</SectionHeading>
                    <Stack spacing={2}>
                        <Panel title="Category spending" detail={`Top categories over the past ${range} months${partialThrough ? ` · current month through ${partialThrough}` : ''}`}>
                            <SeriesChart label={`Category spending over ${range} months`} kind="line" height={260}
                                categories={monthLabels}
                                series={topCategories.map((name, index) => ({
                                    name,
                                    color: chartColors[index % chartColors.length],
                                    values: rangeMonths.map(m => m ? (m.categorySpending.get(name) ?? 0) : null),
                                }))} />
                            {movers.length > 0 && (
                                <Box sx={{ mt: 1.5, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
                                    <Typography component="h4" variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75 }}>
                                        Biggest changes from your average
                                    </Typography>
                                    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 0.75 }}>
                                        {movers.map(({ name, current, average, change, percent, kind }) => (
                                            <Box component="li" key={name} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                {change > 0
                                                    ? <TrendingUpIcon fontSize="small" color="warning" />
                                                    : <TrendingDownIcon fontSize="small" color="success" />}
                                                <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                                                    <strong>{name}</strong> · {kind === 'new'
                                                        ? `${currency.format(current)} with no spending in prior months`
                                                        : kind === 'dropped'
                                                            ? `nothing this month, averaged ${currency.format(average)}`
                                                            : `${currency.format(Math.abs(change))} ${change > 0 ? 'more' : 'less'}${percent === null ? '' : ` (${Math.round(Math.abs(percent) * 100)}%)`}`}
                                                </Typography>
                                            </Box>
                                        ))}
                                    </Box>
                                </Box>
                            )}
                        </Panel>
                        {paceSeries.length >= 2 && (
                            <Panel title="Spending pace" detail={partialThrough
                                ? `Cumulative expenses by day · current month through ${partialThrough}`
                                : 'Cumulative expenses by day of the month'}>
                                <SeriesChart label="Cumulative spending pace by month" kind="line" stepped height={260}
                                    categories={paceDays} series={[...paceSeries, ...projectedSeries]} />
                                {projection && (
                                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                                        On pace for about <strong>{currency.format(projection.total)}</strong> by {currentDate.endOf('month').format('MMM D')}
                                        {expenseNow && expenseNow.planned > 0 ? ` against ${currency.format(expenseNow.planned)} planned` : ''}
                                        {' · '}{projection.basis === 'pattern'
                                            ? `based on how your last ${projection.months} months filled up`
                                            : 'at your current daily average'}
                                    </Typography>
                                )}
                            </Panel>
                        )}
                    </Stack>
                </Box>
            )}
        </Stack>
    );
}

export default function AnalyticsPage() {
    const [tab, setTab] = React.useState(0);
    const { subscriptionState } = useEntitlement();
    const hasPro = subscriptionState !== 'free';

    React.useEffect(() => { window.scrollTo(0, 0); }, []);

    return (
        <Box sx={{ width: '100%', mx: 'auto', maxWidth: 680, [desktopLayoutQuery]: { maxWidth: 'none' } }}>
            <Tabs value={tab} onChange={(_, next) => setTab(next)} aria-label="Analytics reports"
                sx={{ mb: 2.5, borderBottom: 1, borderColor: 'divider' }}>
                <Tab label="This month" id="analytics-month-tab" aria-controls="analytics-month" />
                <Tab label="Trends" id="analytics-trends-tab" aria-controls="analytics-trends"
                    icon={!hasPro ? <LockIcon fontSize="small" /> : undefined} iconPosition="end" />
            </Tabs>

            <Box role="tabpanel" id="analytics-month" aria-labelledby="analytics-month-tab" hidden={tab !== 0}>
                {tab === 0 && <ThisMonthTab hasPro={hasPro} />}
            </Box>
            <Box role="tabpanel" id="analytics-trends" aria-labelledby="analytics-trends-tab" hidden={tab !== 1}>
                {tab === 1 && (hasPro ? (
                    <QueryClientProvider client={trendsQueryClient}>
                        <TrendsTab />
                    </QueryClientProvider>
                ) : (
                    <LockedAnalytics title="Trends is a Pro feature"
                        description="Upgrade to Pro for historical spending trends and month-over-month comparisons." />
                ))}
            </Box>
        </Box>
    );
}
