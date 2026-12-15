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
import { supabase } from '../lib/supabase';
import { useEntitlement } from '../lib/checkout';
import { chartColors, currency, SeriesChart } from './subcomponents/AnalyticsCharts';
import EmptyState from './subcomponents/EmptyState';
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';

const panelGrid = {
    display: 'grid', gap: 2, gridTemplateColumns: 'minmax(0, 1fr)',
    [desktopLayoutQuery]: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
};

function Panel({ title, detail, children }: { title: string; detail?: string; children: ReactNode }) {
    return (
        <Paper component="section" variant="outlined" sx={{ p: { xs: 2, lg: 2.5 }, borderRadius: 3, minWidth: 0 }}>
            <Typography component="h3" variant="subtitle1" fontWeight={700}>{title}</Typography>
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
                                <Typography variant="body2" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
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

type Expense = { recordID: string; title: string; amount: number; transactionDate: number };

function LargestExpenses({ expenses }: { expenses: Expense[] }) {
    const setCurrentTransaction = useModalStore(s => s.setCurrentTransaction);
    const setEditTransaction = useModalStore(s => s.setEditTransaction);
    const largest = expenses[0].amount;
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
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>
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
                                        <Typography variant="body2" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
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

    const expenses: Expense[] = transactionsArray
        .filter(transaction => {
            const transactionDate = dayjs(transaction.transactionDate);
            return transaction.transactionType === 'expense' && transactionDate.isSame(date, 'month') && transactionDate.date() <= dayCount;
        })
        .map(transaction => ({ ...transaction, amount: Number(transaction.amount) }));

    const dailyAmounts = new Map<number, number>();
    const weekdayAmounts = Array<number>(7).fill(0);
    const weeklyCounts = Array<number>(Math.ceil(dayCount / 7)).fill(0);
    for (const expense of expenses) {
        const transactionDate = dayjs(expense.transactionDate);
        const day = transactionDate.date();
        dailyAmounts.set(day, (dailyAmounts.get(day) ?? 0) + expense.amount);
        weekdayAmounts[transactionDate.day()] += expense.amount;
        weeklyCounts[Math.floor((day - 1) / 7)] += 1;
    }

    const spendingByDay = cumulativeSpending(dailyAmounts, dayCount);
    const expenseTransactionCount = expenses.length;
    const totalExpenseAmount = expenses.reduce((sum, expense) => sum + expense.amount, 0);
    const avgTransactionSize = expenseTransactionCount ? totalExpenseAmount / expenseTransactionCount : 0;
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
                    {expenseTransactionCount ? (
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
                                        { label: 'Total spent', value: currency.format(totalExpenseAmount) },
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
                            <LargestExpenses expenses={topExpenses} />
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

interface MonthData {
    dayCount: number;
    totalSpent: number;
    totalIncome: number;
    categorySpending: Map<string, number>;
    dailySpending: Map<number, number>;
}

async function fetchMonthData(budgetID: string, month: Dayjs, today: Dayjs): Promise<MonthData | null> {
    const dayCount = observedDays(month, today);
    if (!dayCount) return null;

    const { data: sections, error: sectionsError } = await supabase
        .from('sections')
        .select('recordID, sectionType')
        .eq('budgetID', budgetID)
        .eq('sectionMonth', month.format('MMMM'))
        .eq('sectionYear', month.year());
    if (sectionsError) throw sectionsError;
    if (!sections.length) return null;

    const { data: categories, error: categoriesError } = await supabase
        .from('categories')
        .select('recordID, categoryName, sectionID')
        .in('sectionID', sections.map(section => section.recordID));
    if (categoriesError) throw categoriesError;
    if (!categories.length) return null;

    const { data: transactions, error: transactionsError } = await supabase
        .from('transactions')
        .select('amount, categoryID, transactionDate, transactionType')
        .in('categoryID', categories.map(category => category.recordID));
    if (transactionsError) throw transactionsError;

    const sectionTypes = new Map(sections.map(section => [section.recordID, section.sectionType]));
    const categoriesByID = new Map(categories.map(category => [category.recordID, category]));
    const categorySpending = new Map<string, number>();
    const dailySpending = new Map<number, number>();
    let totalSpent = 0;
    let totalIncome = 0;
    let hasRecords = false;

    for (const transaction of transactions) {
        const date = dayjs(transaction.transactionDate);
        if (!date.isSame(month, 'month') || date.date() > dayCount) continue;
        const category = categoriesByID.get(transaction.categoryID);
        if (!category || sectionTypes.get(category.sectionID) !== transaction.transactionType) continue;

        const amount = Number(transaction.amount);
        if (transaction.transactionType === 'expense') {
            const name = category.categoryName || 'Unknown';
            totalSpent += amount;
            categorySpending.set(name, (categorySpending.get(name) ?? 0) + amount);
            dailySpending.set(date.date(), (dailySpending.get(date.date()) ?? 0) + amount);
            hasRecords = true;
        } else if (transaction.transactionType === 'income') {
            totalIncome += amount;
            hasRecords = true;
        }
    }

    return hasRecords ? {
        dayCount,
        totalSpent: Math.round(totalSpent * 100) / 100,
        totalIncome: Math.round(totalIncome * 100) / 100,
        categorySpending,
        dailySpending,
    } : null;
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
                                    {cutoff && <Typography component="span" variant="caption" color="text.secondary" display="block">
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

const monthOffsets = [0, 1, 2, 12];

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
                                <Stack direction="row" spacing={1.5} justifyContent="center" sx={{ mt: 1 }}>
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

function TrendsTab() {
    const { budgetID, month, year } = useTableStore(s => s.currentBudgetAndMonth);
    const [loading, setLoading] = React.useState(true);
    const [loadFailed, setLoadFailed] = React.useState(false);
    const [monthsData, setMonthsData] = React.useState<(MonthData | null)[]>([]);

    React.useEffect(() => {
        let active = true;
        const current = reportMonth(month, year);
        const today = dayjs();
        setLoading(true);
        setLoadFailed(false);
        const requests = budgetID && current.isValid()
            ? monthOffsets.map(offset => fetchMonthData(budgetID, current.subtract(offset, 'month'), today))
            : [];
        Promise.all(requests)
            .then(data => { if (active) setMonthsData(data); })
            .catch(error => {
                if (!active) return;
                console.error('Error fetching trend data:', error);
                setLoadFailed(true);
            })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [budgetID, month, year]);

    if (loading) {
        return <TrendsSkeleton />;
    }
    if (loadFailed) {
        return <Alert severity="error">Historical data could not be loaded.</Alert>;
    }

    const currentDate = reportMonth(month, year);
    const [thisMonth, lastMonth, twoMonthsAgo, oneYearAgo] = monthsData;
    const comparisons = [
        { title: 'Month over month', prior: lastMonth, date: currentDate.subtract(1, 'month') },
        { title: 'Year over year', prior: oneYearAgo, date: currentDate.subtract(12, 'month') },
    ].filter(({ prior }) => thisMonth || prior);

    const categoryMonths = [twoMonthsAgo, lastMonth, thisMonth];
    const allCategoryNames = new Set<string>();
    categoryMonths.forEach(month => month?.categorySpending.forEach((_, name) => allCategoryNames.add(name)));

    // Generate insight text for categories
    const categoryInsights: { name: string; change: number; direction: 'up' | 'down' | 'same' }[] = [];
    allCategoryNames.forEach(name => {
        const thisMonthAmt = thisMonth?.categorySpending.get(name) || 0;
        const lastMonthAmt = lastMonth?.categorySpending.get(name) || 0;
        // Skip categories that only exist in the current month (new categories)
        if (lastMonthAmt === 0) return;
        if (thisMonthAmt > 0) {
            const amtChange = Math.round((thisMonthAmt - lastMonthAmt) * 100) / 100;
            if (amtChange !== 0) {
                categoryInsights.push({ name, change: amtChange, direction: amtChange > 0 ? 'up' : 'down' });
            }
        }
    });
    categoryInsights.sort((a, b) => Math.abs(b.change) - Math.abs(a.change));

    // Top category names for the line chart (limit to top 6 to keep it readable)
    const topCategories = [...allCategoryNames]
        .map(name => ({ name, total: (thisMonth?.categorySpending.get(name) || 0) + (lastMonth?.categorySpending.get(name) || 0) }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 6);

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
    const partialThrough = partialCutoff(currentDate, thisMonth?.dayCount);

    if (!comparisons.length && !topCategories.length) {
        return (
            <Paper variant="outlined" sx={{ borderRadius: 3 }}>
                <EmptyState icon={<AssessmentOutlinedIcon />} title="No historical trends yet"
                    description="Historical comparisons appear as you record income and expenses in your budget categories." />
            </Paper>
        );
    }

    return (
        <Stack spacing={3}>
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
                        <Panel title="Category spending" detail={partialThrough
                            ? `Top categories across the past three months · current month through ${partialThrough}`
                            : 'Top categories across the past three months'}>
                            <SeriesChart label="Category spending over three months" kind="line" height={260}
                                categories={categoryDates.map(date => date.format('MMM'))}
                                series={topCategories.map(({ name }, index) => ({
                                    name,
                                    color: chartColors[index % chartColors.length],
                                    values: categoryMonths.map(month => month ? (month.categorySpending.get(name) ?? 0) : null),
                                }))} />
                            {categoryInsights.length > 0 && (
                                <Box sx={{ mt: 1.5, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
                                    <Typography component="h4" variant="subtitle2" fontWeight={700} sx={{ mb: 0.75 }}>
                                        Changes from last month
                                    </Typography>
                                    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 0.75 }}>
                                        {categoryInsights.slice(0, 5).map(({ name, change, direction }) => (
                                            <Box component="li" key={name} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                {direction === 'up'
                                                    ? <TrendingUpIcon fontSize="small" color="warning" />
                                                    : <TrendingDownIcon fontSize="small" color="success" />}
                                                <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                                                    <strong>{name}</strong> · {currency.format(Math.abs(change))} {direction === 'up' ? 'more' : 'less'}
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
                                    categories={paceDays} series={paceSeries} />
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
                {tab === 1 && (hasPro ? <TrendsTab /> : (
                    <LockedAnalytics title="Trends is a Pro feature"
                        description="Upgrade to Pro for historical spending trends and month-over-month comparisons." />
                ))}
            </Box>
        </Box>
    );
}
