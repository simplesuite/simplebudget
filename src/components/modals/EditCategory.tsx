import React from 'react';
import TextField from "@mui/material/TextField";
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Grid from '@mui/material/Grid';
import BalanceIcon from '@mui/icons-material/Balance';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import { useModalStore } from '../../store/modalStore';
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { dialogPaperStyles, useGlobalStore } from "../../store/globalStore";
import { useTableStore } from "../../store/tableStore";
import InputAdornment from '@mui/material/InputAdornment';
import SaveIcon from '@mui/icons-material/Save';
import CloseIcon from '@mui/icons-material/Close';
import IconButton from "@mui/material/IconButton";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import DeleteIcon from '@mui/icons-material/Delete';
import Stack from "@mui/material/Stack";
import MoreVertIcon from '@mui/icons-material/MoreVert';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import EditIcon from '@mui/icons-material/Edit';
import Grow from '@mui/material/Grow';
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Avatar from "@mui/material/Avatar";
import dayjs from "dayjs";
import Paper from "@mui/material/Paper";
import Collapse from '@mui/material/Collapse';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import AddIcon from "@mui/icons-material/Add";
import Fab from "@mui/material/Fab";
import CategorySummary from "../subcomponents/CategorySummary";
import EmptyState from "../subcomponents/EmptyState";
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import { CARD_ELEVATION, cardSx, rowHoverSx } from "../subcomponents/uiStyles";
import useCategoryActions from "../extras/useCategoryActions";
import OfflineAlert, { useIsOffline } from "../extras/OfflineAlert";
import { useHistoricalBudget } from "../extras/useHistoricalBudget";
import { useBudgetMembers } from "../extras/useBudgetMembers";
import AddedByAvatar from "../subcomponents/AddedByAvatar";
import HistoryIcon from '@mui/icons-material/History';

const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
});
const fabStyle = { position: 'fixed', bottom: 16, right: 16 };

export default function EditCategory() {
    const openEditCategory = useModalStore(s => s.editCategory);
    const setOpenEditCategory = useModalStore(s => s.setEditCategory);
    const offline = useIsOffline();
    const [categoryName, setCategoryName] = React.useState('');
    const [categoryAmount, setCategoryAmount] = React.useState(0);
    const [categoryNote, setCategoryNote] = React.useState('');
    const [editMode, setEditMode] = React.useState(false);
    const transactionsArray = useTableStore(s => s.transactions);
    const currentBudget = useTableStore(s => s.currentBudgetAndMonth);
    const currentCategoryID = useModalStore(s => s.currentCategory);
    const categoryArray = useTableStore(s => s.categories);
    const currentCategoryDetails = categoryArray.find(x => x.recordID === currentCategoryID);
    const [errorText, setErrorText] = React.useState('');
    const theme = useTheme();
    const bigger = useMediaQuery(theme.breakpoints.up('sm'));
    const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
    const moreOpen = Boolean(anchorEl);
    const [categoryDelete, setCategoryDelete] = React.useState(false);

    const {
        balanceCategory,
        allocateRestOfBudget,
        promptDeleteCategory,
        deleteCategory,
        updateCategory,
        currentSection,
        currentSectionType,
        balanceTarget,
        allocateTarget,
    } = useCategoryActions();

    const { oneMonthAgo, oneYearAgo, loading: histLoading } = useHistoricalBudget(
        currentCategoryDetails?.categoryName,
        editMode
    );

    const setTransactionCategory = useGlobalStore(s => s.setAddTransactionCategory);
    const setAddNewTransaction = useModalStore(s => s.setAddTransaction);
    const setTransactionType = useGlobalStore(s => s.setAddTransactionType);
    const setCurrentTransaction = useModalStore(s => s.setCurrentTransaction);
    const currentUserID: string | undefined = useGlobalStore(s => s.currentUser?.recordID);
    const { byID: memberByID, multiMember } = useBudgetMembers();
    const setOpenEditTransaction = useModalStore(s => s.setEditTransaction);
    const areYouSureOpen = useModalStore(s => s.areYouSure);
    const checkAccept = useGlobalStore(s => s.areYouSureAccept);
    const setCheckAccept = useGlobalStore(s => s.setAreYouSureAccept);

    const addNewTransClick = () => {
        setTransactionCategory({
            sectionName: currentSection?.sectionName,
            id: currentCategoryID,
            label: currentCategoryDetails?.categoryName,
        });
        setTransactionType(currentSectionType);
        setAddNewTransaction(true);
    };

    const openTransaction = (trsID: string) => {
        setCurrentTransaction(trsID);
        setOpenEditTransaction(true);
    };

    // Menu actions
    async function handleBalanceClick() {
        setAnchorEl(null);
        const err = await balanceCategory();
        if (err) { setErrorText(err); return; }
        setOpenEditCategory(false);
    }
    async function handleAllocateClick() {
        setAnchorEl(null);
        const err = await allocateRestOfBudget();
        if (err) { setErrorText(err); return; }
        // Refresh local state
        const updated = useTableStore.getState().categories.find(c => c.recordID === currentCategoryID);
        if (updated) setCategoryAmount(updated.amount);
    }
    function handleDeleteClick() {
        setCategoryDelete(true);
        setAnchorEl(null);
        promptDeleteCategory();
    }

    React.useEffect(() => {
        if (!areYouSureOpen && categoryDelete) {
            if (checkAccept) {
                deleteCategory();
                setOpenEditCategory(false);
                setCheckAccept(false);
            }
            setCategoryDelete(false);
        }
    }, [areYouSureOpen]);

    async function handleSubmit(event: any) {
        event.preventDefault();
        setErrorText('');
        if (categoryName === '' || categoryName === null) {
            setErrorText('Please enter a category name');
            return;
        }
        const amt = (categoryAmount === null || (categoryAmount as any) === '') ? 0 : Number(categoryAmount);
        const err = await updateCategory(categoryName, amt, categoryNote);
        if (err) { setErrorText(err); return; }
        setOpenEditCategory(false);
    }

    const handleFocus = (event: any) => { if (event) event.target.select(); };

    // Date buckets for category transactions
    const categoryTransactions = transactionsArray
        .filter(x => x.categoryID === currentCategoryDetails?.recordID)
        .sort((a, b) => b.transactionDate - a.transactionDate);

    const today = dayjs().startOf('day');
    const yesterday = today.subtract(1, 'day');
    const lastWeekStart = today.subtract(7, 'day');

    const upcomingTransactions = categoryTransactions.filter(t => dayjs(t.transactionDate).isAfter(today.endOf('day')));
    const todayTransactions = categoryTransactions.filter(t => dayjs(t.transactionDate).isSame(today, 'day'));
    const yesterdayTransactions = categoryTransactions.filter(t => dayjs(t.transactionDate).isSame(yesterday, 'day'));
    const lastWeekTransactions = categoryTransactions.filter(t => {
        const d = dayjs(t.transactionDate);
        return d.isBefore(yesterday) && (d.isAfter(lastWeekStart) || d.isSame(lastWeekStart, 'day'));
    });
    const earlierTransactions = categoryTransactions.filter(t => dayjs(t.transactionDate).isBefore(lastWeekStart));

    // Section collapse states
    const [upcomingExpanded, setUpcomingExpanded] = React.useState(() => {
        try { return localStorage.getItem('ecUpcomingExpanded') !== 'false'; } catch { return true; }
    });
    const [todayExpanded, setTodayExpanded] = React.useState(() => {
        try { return localStorage.getItem('ecTodayExpanded') !== 'false'; } catch { return true; }
    });
    const [yesterdayExpanded, setYesterdayExpanded] = React.useState(() => {
        try { return localStorage.getItem('ecYesterdayExpanded') !== 'false'; } catch { return true; }
    });
    const [lastWeekExpanded, setLastWeekExpanded] = React.useState(() => {
        try { return localStorage.getItem('ecLastWeekExpanded') !== 'false'; } catch { return true; }
    });
    const [earlierExpanded, setEarlierExpanded] = React.useState(() => {
        try { return localStorage.getItem('ecEarlierExpanded') !== 'false'; } catch { return true; }
    });

    const dateSections = [
        { key: 'upcoming', label: 'Upcoming', transactions: upcomingTransactions, expanded: upcomingExpanded, setExpanded: setUpcomingExpanded, storageKey: 'ecUpcomingExpanded', color: 'success' },
        { key: 'today', label: 'Today', transactions: todayTransactions, expanded: todayExpanded, setExpanded: setTodayExpanded, storageKey: 'ecTodayExpanded' },
        { key: 'yesterday', label: 'Yesterday', transactions: yesterdayTransactions, expanded: yesterdayExpanded, setExpanded: setYesterdayExpanded, storageKey: 'ecYesterdayExpanded' },
        { key: 'lastWeek', label: 'Last Week', transactions: lastWeekTransactions, expanded: lastWeekExpanded, setExpanded: setLastWeekExpanded, storageKey: 'ecLastWeekExpanded' },
        { key: 'earlier', label: 'Earlier', transactions: earlierTransactions, expanded: earlierExpanded, setExpanded: setEarlierExpanded, storageKey: 'ecEarlierExpanded' },
    ];

    React.useEffect(() => {
        if (!openEditCategory) return;
        if (currentCategoryDetails) {
            setCategoryName(currentCategoryDetails.categoryName);
            setCategoryAmount(currentCategoryDetails.amount);
            setCategoryNote(currentCategoryDetails.categoryNote || '');
            setEditMode(false);
        }
        setErrorText('');
    }, [openEditCategory]);

    return (
        <>
            <Dialog open={openEditCategory}
                onClose={() => setOpenEditCategory(false)}
                scroll='paper'
                fullScreen={!bigger}
                slotProps={{ paper: bigger ? dialogPaperStyles : undefined }}
            >
                <Box sx={{ bgcolor: 'background.paper', overflow: 'auto', minHeight: '100%' }} component='form' onSubmit={handleSubmit}>
                    <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Stack direction='row' sx={{ alignItems: "center" }} spacing={1}>
                            <IconButton size='small' onClick={(e) => setAnchorEl(e.currentTarget)}>
                                <MoreVertIcon />
                            </IconButton>
                            <Stack spacing={-1}>
                                <Typography variant='overline'>
                                    {currentSection?.sectionName}
                                    {currentSectionType === 'income' ? ' · Income' : ' · Expense'}
                                </Typography>
                                {editMode ?
                                    <Grow in={editMode}>
                                        <TextField fullWidth size='small' variant='filled' onFocus={handleFocus}
                                            value={categoryName} onChange={(e: any) => setCategoryName(e.target.value)}
                                            type="text" label="Category Name" />
                                    </Grow>
                                    : <Typography variant='h6'>{categoryName}</Typography>
                                }
                            </Stack>
                        </Stack>
                        <IconButton onClick={() => setOpenEditCategory(false)}><CloseIcon /></IconButton>
                    </DialogTitle>
                    <DialogContent dividers>
                        <Grid container spacing={1}>
                            <Grid size={12}>
                                {editMode ?
                                    <>
                                        <TextField fullWidth sx={{ mb: 1 }} onFocus={handleFocus}
                                            value={categoryAmount} onChange={(e: any) => setCategoryAmount(e.target.value)}
                                            type="number"
                                            slotProps={{
                                                input: { startAdornment: <InputAdornment position="start">$</InputAdornment> },
                                                htmlInput: { step: 'any' },
                                            }}
                                            placeholder='Budget Amount' label="Budget Amount" />
                                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 1 }}>
                                            <HistoryIcon fontSize='small' color='action' />
                                            <Typography variant='body2' color='text.secondary'>
                                                1 month ago: {histLoading ? '...' : oneMonthAgo !== null ? formatter.format(oneMonthAgo) : 'N/A'}
                                            </Typography>
                                            <Typography variant='body2' color='text.secondary' sx={{ ml: 2 }}>
                                                1 year ago: {histLoading ? '...' : oneYearAgo !== null ? formatter.format(oneYearAgo) : 'N/A'}
                                            </Typography>
                                        </Box>
                                    </>
                                    : null}
                                <Stack direction='row' sx={{ justifyContent: "space-between", alignItems: "flex-start" }} spacing={1}>
                                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                                        <CategorySummary
                                            planned={Number(categoryAmount) || 0}
                                            transactions={categoryTransactions}
                                            isIncome={currentSectionType === 'income'}
                                            budgetMonth={currentBudget?.month}
                                            budgetYear={currentBudget?.year}
                                        />
                                    </Box>
                                    {bigger ?
                                        <Fab color="secondary" variant='extended' onClick={addNewTransClick}>
                                            <AddIcon /> Add Transaction
                                        </Fab> : null}
                                </Stack>
                            </Grid>
                            <Box sx={{ mx: 1, mt: 0.5 }}><Typography color='error'>{errorText}</Typography></Box>
                            <Grid size={12}>
                                <TextField
                                    fullWidth
                                    multiline
                                    minRows={2}
                                    maxRows={6}
                                    value={categoryNote}
                                    onChange={(e: any) => setCategoryNote(e.target.value)}
                                    onBlur={async () => {
                                        if (categoryNote !== (currentCategoryDetails?.categoryNote || '')) {
                                            await updateCategory(
                                                currentCategoryDetails?.categoryName ?? categoryName,
                                                currentCategoryDetails?.amount ?? categoryAmount,
                                                categoryNote
                                            );
                                        }
                                    }}
                                    label="Notes"
                                    placeholder="Add notes for this category..."
                                    sx={{ mb: 1 }}
                                    disabled={offline}
                                />
                            </Grid>
                            {editMode ?
                                <Grid size={12}>
                                    <Grow in={editMode}>
                                        <DialogActions>
                                            <Button fullWidth startIcon={<SaveIcon />} variant='contained' type='submit' disabled={offline}>Save Changes</Button>
                                        </DialogActions>
                                    </Grow>
                                </Grid> : null}
                            <Grid size={12} container>
                                {categoryTransactions.length > 0 ? (
                                    <Stack spacing={1.5} sx={{ width: '100%' }}>
                                        {dateSections.filter(s => s.transactions.length > 0).map(section => (
                                            <Box key={section.key}>
                                                <Box
                                                    onClick={() => { const next = !section.expanded; section.setExpanded(next); try { localStorage.setItem(section.storageKey, String(next)); } catch { } }}
                                                    sx={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        cursor: 'pointer',
                                                        mb: 0.5,
                                                        px: 1,
                                                        py: 0.5,
                                                        borderRadius: 1,
                                                        '&:hover': { opacity: 0.7 },
                                                    }}
                                                >
                                                    {section.expanded ? <ExpandLessIcon fontSize="small" color={section.color as any || undefined} /> : <ExpandMoreIcon fontSize="small" color={section.color as any || undefined} />}
                                                    <Typography variant="body2" color={section.color ? `${section.color}.main` : 'text.secondary'} sx={{ ml: 0.5, fontWeight: 600 }}>
                                                        {section.label} ({section.transactions.length})
                                                    </Typography>
                                                </Box>
                                                <Collapse in={section.expanded}>
                                                    <Paper elevation={CARD_ELEVATION} sx={{ ...cardSx, width: '100%' }}>
                                                        <List dense disablePadding>
                                                            {section.transactions.map((row, index, arr) => (
                                                                <React.Fragment key={row.recordID}>
                                                                    <ListItem disablePadding divider={index < arr.length - 1}>
                                                                        <ListItemButton onClick={() => openTransaction(row.recordID)} sx={rowHoverSx}>
                                                                            <Grid container columnSpacing={1} sx={{ alignItems: "center", width: '100%' }}>
                                                                                <Grid size={1.3}>
                                                                                    <Avatar sx={{ ml: -1, fontSize: 15, textAlign: 'center', bgcolor: 'text.secondary' }}>
                                                                                        {dayjs(row.transactionDate).format('MMM DD')}
                                                                                    </Avatar>
                                                                                </Grid>
                                                                                {multiMember && (
                                                                                    <Grid size="auto" sx={{ display: 'flex' }}>
                                                                                        <AddedByAvatar creatorID={row.creatorID} currentUserID={currentUserID} members={memberByID} />
                                                                                    </Grid>
                                                                                )}
                                                                                <Grid size='grow'>
                                                                                    <Typography sx={{ mt: 0.5, ml: 0.5 }} style={{ overflow: "hidden", textOverflow: "ellipsis" }} variant='body1'>{row.title}</Typography>
                                                                                </Grid>
                                                                                <Grid size="auto" sx={{ textAlign: 'right' }}>
                                                                                    <Typography color={row.transactionType === 'expense' ? 'error.main' : 'success.main'} style={{ overflow: "hidden", textOverflow: "ellipsis" }} sx={{ display: "inline" }} variant='body1'>
                                                                                        {(row.transactionType === 'expense' ? '-' : '+') + formatter.format(row.amount)}
                                                                                    </Typography>
                                                                                </Grid>
                                                                            </Grid>
                                                                        </ListItemButton>
                                                                    </ListItem>
                                                                </React.Fragment>
                                                            ))}
                                                        </List>
                                                    </Paper>
                                                </Collapse>
                                            </Box>
                                        ))}
                                    </Stack>
                                ) : (
                                    <Box sx={{ width: '100%' }}>
                                        <EmptyState
                                            dense
                                            icon={<ReceiptLongIcon />}
                                            title='Nothing tracked here'
                                            description='Add a transaction to this category to see it listed here.'
                                            actionLabel='Add Transaction'
                                            actionIcon={<AddIcon />}
                                            onAction={addNewTransClick}
                                            actionDisabled={offline}
                                        />
                                    </Box>
                                )}
                            </Grid>
                        </Grid>
                    </DialogContent>
                    {bigger ? null :
                        <Fab color="secondary" sx={fabStyle} onClick={addNewTransClick}><AddIcon /></Fab>}
                </Box>
            </Dialog>
            <Menu anchorEl={anchorEl} open={moreOpen} onClose={() => setAnchorEl(null)}>
                <MenuItem onClick={() => { setAnchorEl(null); setEditMode(!editMode); }}>
                    <EditIcon sx={{ mr: 1 }} />Edit Category
                </MenuItem>
                <MenuItem onClick={handleBalanceClick} disabled={offline} sx={{ alignItems: 'flex-start', py: 1, maxWidth: 320, whiteSpace: 'normal' }}>
                    <ListItemIcon sx={{ mt: 0.5 }}><BalanceIcon fontSize='small' /></ListItemIcon>
                    <ListItemText
                        primary='Balance Category'
                        secondary={`Set the planned amount to match what you've ${currentSectionType === 'income' ? 'earned' : 'spent'} so far (${formatter.format(balanceTarget)}).`}
                        slotProps={{ secondary: { variant: 'caption' } }}
                    />
                </MenuItem>
                <MenuItem onClick={handleAllocateClick} disabled={offline} sx={{ alignItems: 'flex-start', py: 1, maxWidth: 320, whiteSpace: 'normal' }}>
                    <ListItemIcon sx={{ mt: 0.5 }}><AccountBalanceWalletIcon fontSize='small' /></ListItemIcon>
                    <ListItemText
                        primary='Allocate Rest of Budget'
                        secondary={`Assign all unbudgeted income to this category (${formatter.format(allocateTarget)}).`}
                        slotProps={{ secondary: { variant: 'caption' } }}
                    />
                </MenuItem>
                <MenuItem onClick={handleDeleteClick} disabled={offline}>
                    <DeleteIcon sx={{ mr: 1 }} />Delete Category
                </MenuItem>
            </Menu>
        </>
    );
}
