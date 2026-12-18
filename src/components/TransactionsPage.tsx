import React from 'react';
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import { useTableStore } from "../store/tableStore";
import { useModalStore } from "../store/modalStore";
import ListItem from "@mui/material/ListItem";
import List from '@mui/material/List';
import Divider from "@mui/material/Divider";
import dayjs from "dayjs";
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { useDesktopLayout } from '../lib/useDesktopLayout';
import ListItemButton from '@mui/material/ListItemButton';
import Chip from '@mui/material/Chip';
import Avatar from '@mui/material/Avatar';
import TextField from "@mui/material/TextField";
import InputAdornment from '@mui/material/InputAdornment';
import SearchIcon from '@mui/icons-material/Search';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import Collapse from '@mui/material/Collapse';
import { alpha } from '@mui/material/styles';
import EmptyState from "./subcomponents/EmptyState";
import SearchOffIcon from '@mui/icons-material/SearchOff';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import { CARD_ELEVATION, cardSx, rowHoverSx } from "./subcomponents/uiStyles";
import { useGlobalStore } from "../store/globalStore";
import { useBudgetMembers } from "./extras/useBudgetMembers";
import { addedByLabel, creatorKey, UNKNOWN_CREATOR } from "../lib/budgetMembers";
import AddedByAvatar from "./subcomponents/AddedByAvatar";
import UserAvatar from "./subcomponents/UserAvatar";

const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
});

export default function TransactionsPage() {
    const transactionsArray = useTableStore(s => s.transactions)
    const [searchText, setSearchText] = React.useState('');
    const categoryArray = useTableStore(s => s.categories);
    const sectionsArray = useTableStore(s => s.sections);
    const desktop = useDesktopLayout();
    const currentUserID: string | undefined = useGlobalStore(s => s.currentUser?.recordID);
    const { members, byID, multiMember } = useBudgetMembers();
    const [selectedCreators, setSelectedCreators] = React.useState<string[]>([]);
    const query = searchText.trim().toLowerCase();
    const hasUnknownCreator = multiMember && transactionsArray.some(t => !t.creatorID);
    const byCreator = multiMember && selectedCreators.length
        ? transactionsArray.filter(t => selectedCreators.includes(creatorKey(t.creatorID)))
        : transactionsArray;
    const filteredTransactions = query ? byCreator.filter(transaction => {
        const category = categoryArray.find(item => item.recordID === transaction.categoryID);
        const section = sectionsArray.find(item => item.recordID === category?.sectionID);
        return [transaction.title, transaction.amount, category?.categoryName, section?.sectionName]
            .filter(value => value != null)
            .join(' ')
            .toLowerCase()
            .includes(query);
    }) : byCreator;
    const setCurrentTransaction = useModalStore(s => s.setCurrentTransaction)
    const setOpenEditTransaction = useModalStore(s => s.setEditTransaction)
    const openTransaction = (trsID: string) => {
        setCurrentTransaction(trsID)
        setOpenEditTransaction(true)
    }
    React.useEffect(() => {
        window.scrollTo(0, 0)
    }, [])

    // Section collapse states
    const [uncategorizedExpanded, setUncategorizedExpanded] = React.useState(() => {
        try { return localStorage.getItem('txUncategorizedExpanded') !== 'false'; } catch { return true; }
    });
    const [upcomingExpanded, setUpcomingExpanded] = React.useState(() => {
        try { return localStorage.getItem('txUpcomingExpanded') !== 'false'; } catch { return true; }
    });
    const [todayExpanded, setTodayExpanded] = React.useState(() => {
        try { return localStorage.getItem('txTodayExpanded') !== 'false'; } catch { return true; }
    });
    const [yesterdayExpanded, setYesterdayExpanded] = React.useState(() => {
        try { return localStorage.getItem('txYesterdayExpanded') !== 'false'; } catch { return true; }
    });
    const [lastWeekExpanded, setLastWeekExpanded] = React.useState(() => {
        try { return localStorage.getItem('txLastWeekExpanded') !== 'false'; } catch { return true; }
    });
    const [earlierExpanded, setEarlierExpanded] = React.useState(() => {
        try { return localStorage.getItem('txEarlierExpanded') !== 'false'; } catch { return true; }
    });

    // Date buckets for categorized transactions
    const today = dayjs().startOf('day');
    const yesterday = today.subtract(1, 'day');
    const lastWeekStart = today.subtract(7, 'day');

    const uncategorizedTransactions = filteredTransactions
        .filter(x => x.categoryID === null)
        .sort((a, b) => b.transactionDate - a.transactionDate);

    const categorizedTransactions = filteredTransactions
        .filter(x => x.categoryID !== null)
        .sort((a, b) => b.transactionDate - a.transactionDate);

    const upcomingTransactions = categorizedTransactions.filter(t => dayjs(t.transactionDate).isAfter(today.endOf('day')));
    const todayTransactions = categorizedTransactions.filter(t => dayjs(t.transactionDate).isSame(today, 'day'));
    const yesterdayTransactions = categorizedTransactions.filter(t => dayjs(t.transactionDate).isSame(yesterday, 'day'));
    const lastWeekTransactions = categorizedTransactions.filter(t => {
        const d = dayjs(t.transactionDate);
        return d.isBefore(yesterday) && (d.isAfter(lastWeekStart) || d.isSame(lastWeekStart, 'day'));
    });
    const earlierTransactions = categorizedTransactions.filter(t => dayjs(t.transactionDate).isBefore(lastWeekStart));

    const columns = `minmax(0, 2fr) ${multiMember ? '32px ' : ''}minmax(0, 1.3fr) 96px minmax(100px, 0.7fr) 20px`;
    const renderRow = (row: typeof transactionsArray[number], index: number, rows: typeof transactionsArray) => {
        const category = categoryArray.find(item => item.recordID === row.categoryID);
        const section = sectionsArray.find(item => item.recordID === category?.sectionID);
        const uncategorized = row.categoryID === null;
        const expense = row.transactionType === 'expense';
        const date = dayjs(row.transactionDate).format('MMM DD');
        const name = <Typography variant={desktop ? 'body2' : 'body1'} sx={{ fontWeight: desktop ? 600 : undefined }} noWrap title={row.title}>{row.title}</Typography>;
        const categoryChip = (
            <Chip
                size="small"
                label={uncategorized ? 'Uncategorized' : category?.categoryName || 'Unknown category'}
                color={uncategorized ? 'warning' : 'default'}
                variant={desktop ? 'outlined' : 'filled'}
                sx={{ maxWidth: '100%', bgcolor: !desktop && !uncategorized ? theme => alpha(
                    section?.sectionType === 'expense' ? theme.palette.warning.main : theme.palette.success.main, 0.2
                ) : undefined }}
            />
        );
        const addedBy = multiMember
            ? <AddedByAvatar creatorID={row.creatorID} currentUserID={currentUserID} members={byID} size={desktop ? 24 : 20} />
            : null;
        const amount = (
            <Typography variant={desktop ? 'body2' : 'body1'} color={expense ? (desktop ? 'text.primary' : 'error.main') : 'success.main'}
                sx={{ textAlign: 'right', fontWeight: desktop ? 700 : undefined, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>
                {(expense ? '-' : '+') + formatter.format(row.amount)}
            </Typography>
        );

        return (
            <ListItem key={row.recordID} disablePadding divider={index < rows.length - 1}>
                <ListItemButton
                    onClick={() => openTransaction(row.recordID)}
                    sx={{
                        ...rowHoverSx, display: 'grid', alignItems: 'center',
                        gridTemplateColumns: desktop ? columns : '42px minmax(0, 1fr) auto',
                        gap: desktop ? 1.5 : 1, px: desktop ? 2.5 : 1.5, minHeight: desktop ? 52 : 56,
                    }}
                >
                    {desktop ? (
                        <>
                            {name}
                            {addedBy && <Box sx={{ display: 'flex', justifyContent: 'center' }}>{addedBy}</Box>}
                            <Box sx={{ minWidth: 0 }}>{categoryChip}</Box>
                            <Typography variant="body2" color="text.secondary">{date}</Typography>
                            {amount}
                            <ChevronRightIcon fontSize="small" color="action" />
                        </>
                    ) : (
                        <>
                            <Avatar sx={{ fontSize: 13, textAlign: 'center', bgcolor: 'text.secondary' }}>{date}</Avatar>
                            <Box sx={{ minWidth: 0 }}>
                                {name}
                                {addedBy ? (
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>{addedBy}{categoryChip}</Box>
                                ) : categoryChip}
                            </Box>
                            {amount}
                        </>
                    )}
                </ListItemButton>
            </ListItem>
        );
    };

    type SectionConfig = {
        key: string;
        label: string;
        transactions: typeof categorizedTransactions;
        expanded: boolean;
        setExpanded: (v: boolean) => void;
        storageKey: string;
        color?: 'warning' | 'success';
    };

    const sections: SectionConfig[] = [
        { key: 'uncategorized', label: 'Uncategorized', transactions: uncategorizedTransactions, expanded: uncategorizedExpanded, setExpanded: setUncategorizedExpanded, storageKey: 'txUncategorizedExpanded', color: 'warning' },
        { key: 'upcoming', label: 'Upcoming', transactions: upcomingTransactions, expanded: upcomingExpanded, setExpanded: setUpcomingExpanded, storageKey: 'txUpcomingExpanded', color: 'success' },
        { key: 'today', label: 'Today', transactions: todayTransactions, expanded: todayExpanded, setExpanded: setTodayExpanded, storageKey: 'txTodayExpanded' },
        { key: 'yesterday', label: 'Yesterday', transactions: yesterdayTransactions, expanded: yesterdayExpanded, setExpanded: setYesterdayExpanded, storageKey: 'txYesterdayExpanded' },
        { key: 'lastWeek', label: 'Last Week', transactions: lastWeekTransactions, expanded: lastWeekExpanded, setExpanded: setLastWeekExpanded, storageKey: 'txLastWeekExpanded' },
        { key: 'earlier', label: 'Earlier', transactions: earlierTransactions, expanded: earlierExpanded, setExpanded: setEarlierExpanded, storageKey: 'txEarlierExpanded' },
    ];

    return (
        <Stack spacing={2} sx={{ maxWidth: desktop ? 'none' : 600, width: '100%', mx: 'auto' }}>
            <TextField
                fullWidth
                size="small"
                value={searchText}
                onChange={event => setSearchText(event.target.value)}
                type="search"
                label="Search transactions"
                sx={desktop ? { maxWidth: 400, '& .MuiOutlinedInput-root': { bgcolor: 'background.paper' } } : undefined}
                slotProps={{
                    input: {
                        startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment>,
                    },
                }}
            />
            {multiMember && (
                <Stack direction="row" role="group" aria-label="Filter by who added" sx={{ flexWrap: 'wrap', gap: 0.75 }}>
                    {[...members.map(m => m.recordID), ...(hasUnknownCreator ? [UNKNOWN_CREATOR] : [])].map(id => {
                        const selected = selectedCreators.includes(id);
                        const member = byID.get(id);
                        const name = id === UNKNOWN_CREATOR ? 'Unknown'
                            : id === currentUserID ? 'You' : member?.fullName?.trim() || 'Unknown user';
                        return (
                            <Chip key={id} size="small" label={name} clickable aria-pressed={selected}
                                title={id === UNKNOWN_CREATOR ? addedByLabel(null, currentUserID, byID) : addedByLabel(id, currentUserID, byID)}
                                color={selected ? 'primary' : 'default'} variant={selected ? 'filled' : 'outlined'}
                                avatar={<UserAvatar user={{ recordID: id === UNKNOWN_CREATOR ? '' : id, fullName: member?.fullName ?? null }} />}
                                onClick={() => setSelectedCreators(prev => selected ? prev.filter(x => x !== id) : [...prev, id])} />
                        );
                    })}
                </Stack>
            )}

            {transactionsArray.length === 0 ? (
                <EmptyState icon={<ReceiptLongIcon />} title="No transactions yet"
                    description="Transactions you add will show up here, grouped by date." />
            ) : filteredTransactions.length === 0 ? (
                <EmptyState icon={<SearchOffIcon />} title="No matches"
                    description={`Nothing matched "${searchText.trim()}". Try a different search.`} />
            ) : (
                sections.filter(section => section.transactions.length > 0).map(section => (
                    <Box key={section.key}>
                        <ButtonBase
                            aria-expanded={section.expanded}
                            onClick={() => {
                                const expanded = !section.expanded;
                                section.setExpanded(expanded);
                                try { localStorage.setItem(section.storageKey, String(expanded)); } catch { }
                            }}
                            sx={{
                                justifyContent: 'flex-start', gap: 0.5, mb: 0.5, px: 1, py: 0.5, borderRadius: 1,
                                '&:hover': { bgcolor: 'action.hover' },
                                '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
                            }}
                        >
                            {section.expanded
                                ? <ExpandLessIcon fontSize="small" color={section.color} />
                                : <ExpandMoreIcon fontSize="small" color={section.color} />}
                            <Typography variant="body2" color={section.color ? `${section.color}.main` : 'text.secondary'} sx={{ fontWeight: 700 }}>
                                {section.label} ({section.transactions.length})
                            </Typography>
                        </ButtonBase>
                        <Collapse in={section.expanded}>
                            <Paper
                                variant={desktop ? 'outlined' : 'elevation'}
                                elevation={desktop ? 0 : CARD_ELEVATION}
                                sx={{ ...cardSx, overflow: desktop ? 'hidden' : undefined }}
                            >
                                {desktop && (
                                    <Box sx={{
                                        display: 'grid', gridTemplateColumns: columns, gap: 1.5, px: 2.5, py: 1,
                                        bgcolor: 'action.hover', borderBottom: 1, borderColor: 'divider',
                                    }}>
                                        {['Transaction', ...(multiMember ? ['By'] : []), 'Category', 'Date', 'Amount'].map(label => (
                                            <Typography key={label} variant="caption" color="text.secondary"
                                                sx={{ fontWeight: 600, textAlign: label === 'Amount' ? 'right' : label === 'By' ? 'center' : 'left' }}>
                                                {label}
                                            </Typography>
                                        ))}
                                    </Box>
                                )}
                                <List dense disablePadding>{section.transactions.map(renderRow)}</List>
                            </Paper>
                        </Collapse>
                    </Box>
                ))
            )}
        </Stack>
    );
}
