import { alpha, type Theme } from '@mui/material/styles';
import Box from '@mui/material/Box';
import LinearProgress from '@mui/material/LinearProgress';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { isOver, type PlanActual, type PlanVsActual } from '../../lib/planVsActual';
import { currency } from './AnalyticsCharts';

const percent = (value: number) => `${Math.round(value * 100)}%`;

function cellTint(pair: PlanActual | null, theme: Theme) {
    if (!pair || (pair.planned <= 0 && pair.actual <= 0)) return undefined;
    if (pair.planned <= 0) return alpha(theme.palette.warning.main, 0.3);
    const ratio = pair.actual / pair.planned;
    if (!isOver(pair)) return ratio < 0.9 ? alpha(theme.palette.success.main, 0.14) : undefined;
    return alpha(theme.palette.warning.main, Math.min(0.5, 0.2 + (ratio - 1) * 0.6));
}

function cellText(pair: PlanActual | null) {
    if (!pair || (pair.planned <= 0 && pair.actual <= 0)) return '—';
    return pair.planned > 0 ? percent(pair.actual / pair.planned) : 'Unplanned';
}

function cellLabel(name: string, month: string, pair: PlanActual | null) {
    if (!pair) return `${name}, ${month}: no data`;
    return `${name}, ${month}: ${currency.format(pair.actual)} spent of ${currency.format(pair.planned)} planned`;
}

export function PlanTile({ label, actual, planned, verb, caption, goodWhen }: {
    label: string; actual: number; planned: number; verb: string; caption?: string; goodWhen: 'under' | 'over';
}) {
    const used = planned > 0 ? actual / planned : null;
    const warn = used !== null && (goodWhen === 'under' ? used > 1 : false);
    return (
        <Paper component="section" variant="outlined" sx={{ p: { xs: 2, lg: 2.5 }, borderRadius: 3, minWidth: 0 }}>
            <Typography component="h3" variant="body2" color="text.secondary">{label}</Typography>
            <Typography sx={{ fontSize: { xs: 22, lg: 28 }, fontWeight: 700, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>
                {currency.format(actual)}
            </Typography>
            <Typography variant="body2" color="text.secondary">
                {planned > 0 ? `${verb} · ${percent(actual / planned)} of ${currency.format(planned)} planned` : 'Nothing planned'}
            </Typography>
            {used !== null && (
                <LinearProgress variant="determinate" value={Math.max(0, Math.min(100, used * 100))} color={warn ? 'warning' : 'primary'}
                    aria-label={`${label}: ${percent(used)} of plan`} sx={{ mt: 1, height: 6, borderRadius: 3 }} />
            )}
            {caption && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>{caption}</Typography>}
        </Paper>
    );
}

export default function PlanVsActualTable({ model, monthLabels, visible }: {
    model: PlanVsActual; monthLabels: string[]; visible: number;
}) {
    const selected = monthLabels.length - 1;
    const rows = model.categories.slice(0, visible);
    const hasUncategorized = model.uncategorized.some(pair => pair && pair.actual > 0);
    const stickyHeader = { position: 'sticky', left: 0, bgcolor: 'background.paper', zIndex: 1 } as const;
    return (
        <Box sx={{ overflowX: 'auto' }}>
            <Table size="small" aria-label="Spending as a share of plan, by category and month" sx={{
                minWidth: 420, fontVariantNumeric: 'tabular-nums',
                '& .MuiTableCell-root': { px: 0.75, py: 0.75, borderColor: 'divider' },
                '& tbody tr:last-child > *': { borderBottom: 0 },
            }}>
                <TableHead>
                    <TableRow>
                        <TableCell scope="col" sx={stickyHeader}>Category</TableCell>
                        {monthLabels.map(label => <TableCell key={label} scope="col" align="center">{label}</TableCell>)}
                        <TableCell scope="col" align="right">This month</TableCell>
                        <TableCell scope="col" align="right">Over plan</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {rows.map(category => {
                        const current = category.months[selected];
                        return (
                            <TableRow key={category.key}>
                                <TableCell component="th" scope="row" sx={{ ...stickyHeader, fontWeight: 600, maxWidth: 160, overflowWrap: 'anywhere' }}>
                                    {category.name}
                                </TableCell>
                                {category.months.map((pair, index) => (
                                    <TableCell key={index} align="center" title={cellLabel(category.name, monthLabels[index], pair)}
                                        sx={{ bgcolor: theme => cellTint(pair, theme), fontSize: 12 }}>
                                        {cellText(pair)}
                                    </TableCell>
                                ))}
                                <TableCell align="right" sx={{ whiteSpace: 'nowrap', color: current ? 'text.primary' : 'text.secondary' }}>
                                    {current ? `${currency.format(current.actual)} / ${currency.format(current.planned)}` : '—'}
                                </TableCell>
                                <TableCell align="right" sx={{ whiteSpace: 'nowrap', color: category.overCount ? 'warning.main' : 'text.secondary', fontWeight: category.overCount ? 700 : 400 }}>
                                    {category.activeMonths ? `${category.overCount} of ${category.activeMonths}` : '—'}
                                </TableCell>
                            </TableRow>
                        );
                    })}
                    {hasUncategorized && (
                        <TableRow>
                            <TableCell component="th" scope="row" sx={{ ...stickyHeader, fontWeight: 600 }}>Uncategorized</TableCell>
                            {model.uncategorized.map((pair, index) => (
                                <TableCell key={index} align="center" sx={{ fontSize: 12 }}
                                    title={pair ? `Uncategorized, ${monthLabels[index]}: ${currency.format(pair.actual)}, no plan` : undefined}>
                                    {pair && pair.actual > 0 ? currency.format(pair.actual) : '—'}
                                </TableCell>
                            ))}
                            <TableCell /><TableCell />
                        </TableRow>
                    )}
                    <TableRow>
                        <TableCell component="th" scope="row" sx={{ ...stickyHeader, fontWeight: 700 }}>Within plan</TableCell>
                        {model.within.map((entry, index) => (
                            <TableCell key={index} align="center" sx={{ fontSize: 12, fontWeight: 700 }}>
                                {entry ? `${entry.within}/${entry.total}` : '—'}
                            </TableCell>
                        ))}
                        <TableCell /><TableCell />
                    </TableRow>
                </TableBody>
            </Table>
        </Box>
    );
}
