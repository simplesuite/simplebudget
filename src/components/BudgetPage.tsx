import React from 'react';
import Typography from '@mui/material/Typography';
import Stack from "@mui/material/Stack";
import BudgetSection from "./subcomponents/BudgetSection";
import Button from '@mui/material/Button';
import { useModalStore } from "../store/modalStore";
import { useTableStore } from "../store/tableStore";
import { useGlobalStore } from "../store/globalStore";
import AddSection from "./modals/AddSection";
import Box from '@mui/material/Box';
import AddCategory from "./modals/AddCategory";
import MenuItem from '@mui/material/MenuItem';
import Menu from '@mui/material/Menu';
import dayjs, { type Dayjs } from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import PostAddIcon from '@mui/icons-material/PostAdd';
import EditCategory from "./modals/EditCategory";
import LinearProgress from '@mui/material/LinearProgress';

import Collapse from '@mui/material/Collapse';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import Paper from "@mui/material/Paper";
import useGrabBudgetData from "./extras/GrabBudgetData";
import EditSection from "./modals/EditSection";
import MoreVertIcon from '@mui/icons-material/MoreVert';
import IconButton from '@mui/material/IconButton';
import CopyAllIcon from '@mui/icons-material/CopyAll';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CopyBudget from "./modals/CopyBudget";
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { useTheme, alpha } from '@mui/material/styles';
import { desktopToolbarOffset, useDesktopLayout } from "../lib/useDesktopLayout";
import ButtonBase from '@mui/material/ButtonBase';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import SwapVertIcon from '@mui/icons-material/SwapVert';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import useCategoryActions from "./extras/useCategoryActions";
import BalanceIcon from '@mui/icons-material/Balance';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import SaveIcon from '@mui/icons-material/Save';
import { useIsOffline } from "./extras/OfflineAlert";
import { useHistoricalBudget } from "./extras/useHistoricalBudget";
import { useBudgetMembers } from "./extras/useBudgetMembers";
import AddedByAvatar from "./subcomponents/AddedByAvatar";
import { ensureUserRecord } from "./extras/ensureUserRecord";
import HistoryIcon from '@mui/icons-material/History';
import SwipeableNet from "./subcomponents/SwipeableNet";
import CategorySummary from "./subcomponents/CategorySummary";
import BudgetSectionSkeleton from "./subcomponents/BudgetSectionSkeleton";
import EmptyState from "./subcomponents/EmptyState";
import { rowHoverSx, cardSx } from "./subcomponents/uiStyles";
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import TouchAppIcon from '@mui/icons-material/TouchApp';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import Tooltip from '@mui/material/Tooltip';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { useIsPwa } from "../lib/useIsPwa";

dayjs.extend(customParseFormat);

const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
});

export default function BudgetPage() {
    const setAddNewSection = useModalStore(s => s.setAddSection)
    const sectionsArray = useTableStore(s => s.sections)
    const transactionsArray = useTableStore(s => s.transactions)
    const setOpenCopyBudget = useModalStore(s => s.setCopyBudget)
    const { balanceCategory, allocateRestOfBudget, promptDeleteCategory, deleteCategory, updateCategory, balanceTarget, allocateTarget, currentSectionType } = useCategoryActions();
    const offline = useIsOffline();
    const [sidebarAnchorEl, setSidebarAnchorEl] = React.useState<null | HTMLElement>(null);
    const sidebarMenuOpen = Boolean(sidebarAnchorEl);
    const [sidebarEditMode, setSidebarEditMode] = React.useState(false);
    const [sidebarEditName, setSidebarEditName] = React.useState('');
    const [sidebarEditAmount, setSidebarEditAmount] = React.useState(0);
    const [sidebarNote, setSidebarNote] = React.useState('');
    const [pendingDelete, setPendingDelete] = React.useState(false);
    const [overBudgetExpanded, setOverBudgetExpanded] = React.useState(false);
    const areYouSureOpen = useModalStore(s => s.areYouSure);
    const checkAccept = useGlobalStore(s => s.areYouSureAccept);
    const setCheckAccept = useGlobalStore(s => s.setAreYouSureAccept);
    const mainLoading = useGlobalStore(s => s.mainLoading);
    const { grabBudgetData } = useGrabBudgetData();
    const currentBudget = useTableStore(s => s.currentBudgetAndMonth)
    const setCurrentBudget = useTableStore(s => s.setCurrentBudgetAndMonth)
    const [anchorEl1, setAnchorEl1] = React.useState<null | HTMLElement>(null);
    const categoryArray = useTableStore(s => s.categories)
    const moreOpen = Boolean(anchorEl1);
    const selectedMonth = dayjs(`${currentBudget.year}-${currentBudget.month}-01`, 'YYYY-MMMM-DD');
    const theme = useTheme();
    const isDesktop = useDesktopLayout();
    const isPwa = useIsPwa();
    // When not running as a PWA, a fixed dense AppBar (48px) is shown; the sticky
    // net card must clear it so it doesn't tuck underneath.
    const stickyTop = isPwa
        ? 'calc(8px + env(safe-area-inset-top, 0px))'
        : 'calc(48px + 8px + env(safe-area-inset-top, 0px))';
    // Detect when the net card is pinned so we can emphasize it while stuck.
    const [netStuck, setNetStuck] = React.useState(false);
    const netSentinelRef = React.useRef<HTMLDivElement>(null);
    React.useEffect(() => {
        const el = netSentinelRef.current;
        if (!el || typeof IntersectionObserver === 'undefined') return;
        const observer = new IntersectionObserver(
            ([entry]) => setNetStuck(!entry.isIntersecting),
            { threshold: 0 }
        );
        observer.observe(el);
        return () => observer.disconnect();
    }, [isDesktop]);
    const selectedCategoryID = useModalStore(s => s.currentCategory);
    const setCurrentCategory = useModalStore(s => s.setCurrentCategory);
    const setCurrentSection = useModalStore(s => s.setCurrentSection);
    const setOpenEditCategory = useModalStore(s => s.setEditCategory);
    const openCategoryDetail = (categoryID: string, sectionID: string) => {
        setCurrentSection(sectionID);
        setCurrentCategory(categoryID);
        if (!isDesktop) {
            setOpenEditCategory(true);
        }
    };
    const setCurrentTransaction = useModalStore(s => s.setCurrentTransaction);
    const currentUserID: string | undefined = useGlobalStore(s => s.currentUser?.recordID);
    const { byID: memberByID, multiMember } = useBudgetMembers();
    const setOpenEditTransaction = useModalStore(s => s.setEditTransaction);

    // Desktop sidebar: selected category details
    const selectedCategory = categoryArray.find(c => c.recordID === selectedCategoryID);
    const selectedSection = sectionsArray.find(s => s.recordID === selectedCategory?.sectionID);
    const sidebarTransactions = transactionsArray
        .filter(t => t.categoryID === selectedCategoryID)
        .sort((a, b) => b.transactionDate - a.transactionDate);

    // Desktop sidebar: date buckets
    const sidebarToday = dayjs().startOf('day');
    const sidebarYesterday = sidebarToday.subtract(1, 'day');
    const sidebarLastWeekStart = sidebarToday.subtract(7, 'day');

    const sidebarUpcoming = sidebarTransactions.filter(t => dayjs(t.transactionDate).isAfter(sidebarToday.endOf('day')));
    const sidebarTodayTx = sidebarTransactions.filter(t => dayjs(t.transactionDate).isSame(sidebarToday, 'day'));
    const sidebarYesterdayTx = sidebarTransactions.filter(t => dayjs(t.transactionDate).isSame(sidebarYesterday, 'day'));
    const sidebarLastWeekTx = sidebarTransactions.filter(t => {
        const d = dayjs(t.transactionDate);
        return d.isBefore(sidebarYesterday) && (d.isAfter(sidebarLastWeekStart) || d.isSame(sidebarLastWeekStart, 'day'));
    });
    const sidebarEarlierTx = sidebarTransactions.filter(t => dayjs(t.transactionDate).isBefore(sidebarLastWeekStart));

    // Desktop sidebar: section collapse states
    const [sbUpcomingExpanded, setSbUpcomingExpanded] = React.useState(() => {
        try { return localStorage.getItem('sbUpcomingExpanded') !== 'false'; } catch { return true; }
    });
    const [sbTodayExpanded, setSbTodayExpanded] = React.useState(() => {
        try { return localStorage.getItem('sbTodayExpanded') !== 'false'; } catch { return true; }
    });
    const [sbYesterdayExpanded, setSbYesterdayExpanded] = React.useState(() => {
        try { return localStorage.getItem('sbYesterdayExpanded') !== 'false'; } catch { return true; }
    });
    const [sbLastWeekExpanded, setSbLastWeekExpanded] = React.useState(() => {
        try { return localStorage.getItem('sbLastWeekExpanded') !== 'false'; } catch { return true; }
    });
    const [sbEarlierExpanded, setSbEarlierExpanded] = React.useState(() => {
        try { return localStorage.getItem('sbEarlierExpanded') !== 'false'; } catch { return true; }
    });

    const sidebarDateSections: { key: string; label: string; transactions: typeof sidebarTransactions; expanded: boolean; setExpanded: (v: boolean) => void; storageKey: string; color?: "success" }[] = [
        { key: 'upcoming', label: 'Upcoming', transactions: sidebarUpcoming, expanded: sbUpcomingExpanded, setExpanded: setSbUpcomingExpanded, storageKey: 'sbUpcomingExpanded', color: 'success' },
        { key: 'today', label: 'Today', transactions: sidebarTodayTx, expanded: sbTodayExpanded, setExpanded: setSbTodayExpanded, storageKey: 'sbTodayExpanded' },
        { key: 'yesterday', label: 'Yesterday', transactions: sidebarYesterdayTx, expanded: sbYesterdayExpanded, setExpanded: setSbYesterdayExpanded, storageKey: 'sbYesterdayExpanded' },
        { key: 'lastWeek', label: 'Last Week', transactions: sidebarLastWeekTx, expanded: sbLastWeekExpanded, setExpanded: setSbLastWeekExpanded, storageKey: 'sbLastWeekExpanded' },
        { key: 'earlier', label: 'Earlier', transactions: sidebarEarlierTx, expanded: sbEarlierExpanded, setExpanded: setSbEarlierExpanded, storageKey: 'sbEarlierExpanded' },
    ];

    const handleMonthChange = (newValue: Dayjs | null) => {
        if (!newValue?.isValid() || !currentBudget.budgetID) return;
        const year = Number(newValue.format('YYYY'));
        const month = newValue.format('MMMM');
        setCurrentBudget({
            budgetID: currentBudget.budgetID,
            year,
            month,
        });
        grabBudgetData(currentBudget.budgetID, year, month);
    };
    let totalIncomeStart = categoryArray.reduce((accumulator, object) => {
        let section = sectionsArray.find(x => x.recordID === object.sectionID)
        if (section?.sectionType === 'income') {
            return accumulator + object.amount;
        }
        return accumulator
    }, 0)
    let totalExpensesStart = categoryArray.reduce((accumulator, object) => {
        let section = sectionsArray.find(x => x.recordID === object.sectionID)
        if (section?.sectionType === 'expense') {
            return accumulator + object.amount;
        }
        return accumulator
    }, 0)
    let totalActualExpensesStart = transactionsArray.reduce((accumulator, object) => {
        if (object.transactionType === "expense") {
            return accumulator + (Number(object.amount) || 0);
        } else {
            return accumulator
        }
    }, 0)
    let totalActualIncomeStart = transactionsArray.reduce((accumulator, object) => {
        if (object.transactionType === "income") {
            return accumulator + (Number(object.amount) || 0);
        } else {
            return accumulator
        }
    }, 0)

    const [totalIncome, setTotalIncome] = React.useState(totalIncomeStart)
    const [totalExpenses, setTotalExpenses] = React.useState(totalExpensesStart)
    const [totalActualExpenses, setTotalActualExpenses] = React.useState(totalActualExpensesStart)
    const [totalActualIncome, setTotalActualIncome] = React.useState(totalActualIncomeStart)
    React.useEffect(() => {
        setTotalIncome(
            categoryArray.reduce((accumulator, object) => {
                let section = sectionsArray.find(x => x.recordID === object.sectionID)
                if (section?.sectionType === 'income') {
                    return accumulator + object.amount;
                }
                return accumulator
            }, 0)
        )
        setTotalExpenses(
            categoryArray.reduce((accumulator, object) => {
                let section = sectionsArray.find(x => x.recordID === object.sectionID)
                if (section?.sectionType === 'expense') {
                    return accumulator + object.amount;
                }
                return accumulator
            }, 0)
        )
        setTotalActualExpenses(
            transactionsArray.reduce((accumulator, object) => {
                if (object.transactionType === "expense") {
                    return accumulator + (Number(object.amount) || 0);
                } else {
                    return accumulator
                }
            }, 0)
        )
        setTotalActualIncome(
            transactionsArray.reduce((accumulator, object) => {
                if (object.transactionType === "income") {
                    return accumulator + (Number(object.amount) || 0);
                } else {
                    return accumulator
                }
            }, 0)
        )
    }, [categoryArray, sectionsArray, transactionsArray])
    const handleOpenOptions = (event: React.MouseEvent<HTMLElement>) => {
        setAnchorEl1(event.currentTarget);
    };
    const closeOptions = () => {
        setAnchorEl1(null);
    };
    function copyBudgetClick() {
        setAnchorEl1(null);
        setOpenCopyBudget(true)
    }
    React.useEffect(() => {
        window.scrollTo(0, 0)
    }, [])

    // Handle sidebar delete confirmation
    React.useEffect(() => {
        if (!areYouSureOpen && pendingDelete) {
            if (checkAccept) {
                deleteCategory();
                setCheckAccept(false);
            }
            setPendingDelete(false);
        }
    }, [areYouSureOpen]);

    // Reset sidebar edit mode when category changes
    React.useEffect(() => {
        setSidebarEditMode(false);
        if (selectedCategory) {
            setSidebarEditName(selectedCategory.categoryName);
            setSidebarEditAmount(selectedCategory.amount);
            setSidebarNote(selectedCategory.categoryNote || '');
        }
    }, [selectedCategoryID, selectedCategory?.categoryName, selectedCategory?.amount, selectedCategory?.categoryNote]);

    const { oneMonthAgo, oneYearAgo, loading: histLoading } = useHistoricalBudget(
        selectedCategory?.categoryName,
        sidebarEditMode
    );

    function sumCat(idVal: string) {
        return categoryArray.filter(x => x.sectionID === idVal).reduce((accumulator, object) => {
            return accumulator + object.amount;
        }, 0)
    }

    // Compute over-budget expense categories
    const overBudgetCategories = categoryArray.filter(cat => {
        const section = sectionsArray.find(s => s.recordID === cat.sectionID);
        if (section?.sectionType !== 'expense') return false;
        if (cat.amount <= 0) return false;
        const expenses = transactionsArray
            .filter(t => t.categoryID === cat.recordID && t.transactionType === 'expense')
            .reduce((acc, t) => acc + t.amount, 0);
        const incomes = transactionsArray
            .filter(t => t.categoryID === cat.recordID && t.transactionType === 'income')
            .reduce((acc, t) => acc + t.amount, 0);
        const netSpent = expenses - incomes;
        return netSpent > cat.amount + 0.01 && netSpent > 0;
    });
    const overBudgetTotal = overBudgetCategories.reduce((acc, cat) => {
        const expenses = transactionsArray
            .filter(t => t.categoryID === cat.recordID && t.transactionType === 'expense')
            .reduce((a, t) => a + t.amount, 0);
        const incomes = transactionsArray
            .filter(t => t.categoryID === cat.recordID && t.transactionType === 'income')
            .reduce((a, t) => a + t.amount, 0);
        const netSpent = expenses - incomes;
        return acc + (netSpent - cat.amount);
    }, 0);

    const monthControls = (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.25 }}>
            {!isDesktop && (
                <IconButton size="small" id="budget-options" aria-label="Budget options" aria-expanded={moreOpen}
                    aria-haspopup="menu" onClick={handleOpenOptions}>
                    <MoreVertIcon />
                </IconButton>
            )}
            <IconButton size="small" aria-label="Previous month" onClick={() => handleMonthChange(selectedMonth.subtract(1, 'month'))}>
                <ChevronLeftIcon />
            </IconButton>
            <LocalizationProvider dateAdapter={AdapterDayjs}>
                <DatePicker
                    sx={isDesktop ? { width: 210, '& .MuiPickersOutlinedInput-root': { bgcolor: 'background.paper' } } : { flexGrow: 1 }}
                    views={['year', 'month']}
                    format={isDesktop ? 'MMMM YYYY' : undefined}
                    value={selectedMonth.isValid() ? selectedMonth : null}
                    onChange={handleMonthChange}
                    slotProps={{ textField: { size: 'small', variant: 'outlined', label: isDesktop ? 'Budget month' : undefined } }}
                />
            </LocalizationProvider>
            <IconButton size="small" aria-label="Next month" onClick={() => handleMonthChange(selectedMonth.add(1, 'month'))}>
                <ChevronRightIcon />
            </IconButton>
        </Box>
    );

    const addSection = (
        <Button
            variant="outlined" color={isDesktop ? 'primary' : 'secondary'} startIcon={<PostAddIcon />}
            sx={isDesktop ? { borderRadius: 2, color: 'text.primary', borderColor: 'divider', bgcolor: 'background.paper' } : undefined}
            onClick={async () => { await ensureUserRecord(); setAddNewSection(true); }}
            disabled={offline}
        >
            Add Section
        </Button>
    );

    return (
        <>
            {isDesktop && (
                <Box sx={{ mb: 3 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 2 }}>
                        <Typography component="h2" sx={{ fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em' }}>
                            Monthly overview
                        </Typography>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                            {monthControls}
                            <IconButton id="budget-options" aria-label="Budget options" aria-expanded={moreOpen}
                                aria-haspopup="menu" onClick={handleOpenOptions}>
                                <MoreVertIcon fontSize="small" />
                            </IconButton>
                        </Box>
                    </Box>
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                        {[
                            { label: 'Planned net', income: totalIncome, expenses: totalExpenses, icon: CalendarMonthOutlinedIcon, accent: 'primary' as const },
                            { label: 'Actual net', income: totalActualIncome, expenses: totalActualExpenses, icon: SwapVertIcon, accent: 'success' as const },
                        ].map(({ label, income, expenses, icon: Icon, accent }) => {
                            const net = income - expenses;
                            return (
                                <Paper key={label} elevation={0} sx={{
                                    border: 1, borderColor: 'divider', borderRadius: 3, px: 2.5, py: 2,
                                    backgroundImage: theme => `linear-gradient(135deg, ${alpha(theme.palette[accent].main, 0.1)}, transparent 72%)`,
                                }}>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
                                        <Box>
                                            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>{label}</Typography>
                                            <Typography sx={{
                                                mt: 0.25, fontSize: { xs: 30, lg: 36 }, fontWeight: 700, letterSpacing: '-0.045em',
                                                fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere',
                                                color: net < 0 ? 'error.main' : 'text.primary',
                                            }}>
                                                {formatter.format(net)}
                                            </Typography>
                                        </Box>
                                        <Box sx={{
                                            display: 'grid', placeItems: 'center', width: 36, height: 36, flexShrink: 0, borderRadius: 2,
                                            color: theme => theme.palette[accent][theme.palette.mode === 'dark' ? 'light' : 'dark'],
                                            bgcolor: theme => alpha(theme.palette[accent].main, 0.13),
                                        }}>
                                            <Icon fontSize="small" />
                                        </Box>
                                    </Box>
                                    <Box component="dl" sx={{ m: 0, mt: 1.25, pt: 1.5, borderTop: 1, borderColor: 'divider', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                                        {([['Income', income], ['Expenses', expenses]] as const).map(([name, value]) => (
                                            <Box key={name} sx={{ minWidth: 0 }}>
                                                <Typography component="dt" variant="caption" color="text.secondary">{name}</Typography>
                                                <Typography component="dd" variant="body2" sx={{ m: 0, fontWeight: 600, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>
                                                    {formatter.format(value)}
                                                </Typography>
                                            </Box>
                                        ))}
                                    </Box>
                                </Paper>
                            );
                        })}
                    </Box>
                </Box>
            )}
            <Box sx={isDesktop
                ? { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(270px, 30%)', gap: 2.5, alignItems: 'start' }
                : { display: 'flex', justifyContent: 'center' }}>
                <Box sx={{ width: '100%', minWidth: 0, maxWidth: isDesktop ? undefined : 600 }}>
                    <Stack spacing={2} sx={{ alignItems: "stretch", width: '100%' }}>
                        {isDesktop ? (
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, minHeight: 36 }}>
                                <Typography component="h2" sx={{ fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em' }}>Budget sections</Typography>
                                {addSection}
                            </Box>
                        ) : (
                            <>
                                <Box sx={{ mt: -0.5 }}>{monthControls}</Box>
                                {/* Sentinel: when it scrolls out of view, the net card is pinned */}
                                <Box ref={netSentinelRef} sx={{ height: 0 }} />

                                <Box
                                    sx={{
                                        position: 'sticky',
                                        top: stickyTop,
                                        zIndex: (theme) => theme.zIndex.appBar - 1,
                                        mt: -1,
                                        pt: 1,
                                        backgroundColor: 'transparent',
                                    }}
                                >
                                    {/* Top scrim: content fades out as it scrolls up toward the AppBar */}
                                    <Box
                                        sx={{
                                            position: 'absolute',
                                            left: 0,
                                            right: 0,
                                            top: -24,
                                            height: 32,
                                            background: (theme) =>
                                                `linear-gradient(to top, ${alpha(theme.palette.background.default, 0)} 0%, ${theme.palette.background.default} 60%)`,
                                            opacity: netStuck ? 1 : 0,
                                            transition: 'opacity 0.2s ease',
                                            pointerEvents: 'none',
                                        }}
                                    />
                                    {/* Bottom scrim: sections fade out as they scroll up into the card */}
                                    <Box
                                        sx={{
                                            position: 'absolute',
                                            left: 0,
                                            right: 0,
                                            bottom: -16,
                                            height: 16,
                                            background: (theme) =>
                                                `linear-gradient(to bottom, ${theme.palette.background.default} 0%, ${alpha(theme.palette.background.default, 0)} 100%)`,
                                            opacity: netStuck ? 1 : 0,
                                            transition: 'opacity 0.2s ease',
                                            pointerEvents: 'none',
                                        }}
                                    />
                                    <Paper
                                        elevation={netStuck ? 10 : 6}
                                        sx={{
                                            position: 'relative',
                                            borderRadius: 3,
                                            p: 1.5,
                                            border: '1px solid',
                                            borderColor: (theme) => alpha(theme.palette.primary.main, netStuck ? 0.6 : 0.35),
                                            // opaque base so content can't bleed through the card...
                                            backgroundColor: 'background.paper',
                                            // ...with a subtle primary tint on top so it reads as a header
                                            backgroundImage: (theme) =>
                                                `linear-gradient(180deg, ${alpha(theme.palette.primary.main, 0.08)} 0%, ${alpha(theme.palette.primary.main, 0.02)} 100%)`,
                                            boxShadow: (theme) =>
                                                netStuck
                                                    ? `0 8px 24px ${alpha(theme.palette.common.black, 0.35)}, 0 0 0 1px ${alpha(theme.palette.primary.main, 0.25)}`
                                                    : undefined,
                                            transition: 'box-shadow 0.2s ease, border-color 0.2s ease',
                                        }}
                                    >
                                        <SwipeableNet
                                            slides={[
                                                (
                                                    // Planned panel
                                                    <Box key="planned">
                                                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                                                            <Typography variant='body1' color='text.secondary'>
                                                                Planned net (budgeted): <strong style={{ color: totalIncome - totalExpenses < 0 ? theme.palette.error.main : theme.palette.success.main }}>
                                                                    {formatter.format(totalIncome - totalExpenses)}
                                                                </strong>
                                                            </Typography>
                                                            <Tooltip
                                                                enterTouchDelay={0}
                                                                leaveTouchDelay={4000}
                                                                title="What you've budgeted this month: planned income minus planned expenses across all categories. A positive number means you planned to save; negative means you planned to spend more than you earn."
                                                            >
                                                                <IconButton size='small' sx={{ p: 0.25 }} aria-label="About planned net">
                                                                    <InfoOutlinedIcon fontSize='inherit' color='action' />
                                                                </IconButton>
                                                            </Tooltip>
                                                        </Box>
                                                        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", mb: 0.25 }}>
                                                            <Typography variant='caption' color='text.secondary'>
                                                                {formatter.format(totalIncome)} in / {formatter.format(totalExpenses)} out
                                                            </Typography>
                                                        </Box>
                                                        <LinearProgress
                                                            variant="determinate"
                                                            value={Math.min(totalIncome > 0 ? (totalExpenses / totalIncome) * 100 : 0, 100)}
                                                            color={totalExpenses > totalIncome ? 'error' : 'warning'}
                                                            sx={{
                                                                height: 15,
                                                                borderRadius: 2,
                                                                [`& .MuiLinearProgress-bar`]: {
                                                                    backgroundColor: alpha(
                                                                        totalExpenses > totalIncome ? theme.palette.error.main : theme.palette.warning.main,
                                                                        0.7
                                                                    ),
                                                                },
                                                            }}
                                                        />
                                                    </Box>
                                                ),
                                                (
                                                    // Tracked panel
                                                    <Box key="tracked">
                                                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                                                            <Typography variant='body1' color='text.secondary' sx={{ textAlign: 'left' }} >
                                                                Actual net (so far): <strong style={{ color: totalActualIncome - totalActualExpenses < 0 ? theme.palette.error.main : theme.palette.success.main }}>
                                                                    {formatter.format(totalActualIncome - totalActualExpenses)}
                                                                </strong>
                                                            </Typography>
                                                            <Tooltip
                                                                enterTouchDelay={0}
                                                                leaveTouchDelay={4000}
                                                                title="What has actually happened: real income minus real expenses from the transactions you've logged this month. Compare this against your planned net to see how you're tracking."
                                                            >
                                                                <IconButton size='small' sx={{ p: 0.25 }} aria-label="About actual net">
                                                                    <InfoOutlinedIcon fontSize='inherit' color='action' />
                                                                </IconButton>
                                                            </Tooltip>
                                                        </Box>
                                                        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", mb: 0.25 }}>
                                                            <Typography variant='caption' color='text.secondary'>
                                                                {formatter.format(totalActualIncome)} in / {formatter.format(totalActualExpenses)} out
                                                            </Typography>
                                                        </Box>
                                                        <LinearProgress
                                                            variant="determinate"
                                                            value={Math.min(totalActualIncome > 0 ? (totalActualExpenses / totalActualIncome) * 100 : 0, 100)}
                                                            color={totalActualExpenses > totalActualIncome ? 'error' : 'success'}
                                                            sx={{
                                                                height: 15,
                                                                borderRadius: 2,
                                                                [`& .MuiLinearProgress-bar`]: {
                                                                    backgroundColor: alpha(
                                                                        totalActualExpenses > totalActualIncome ? theme.palette.error.main : theme.palette.success.main,
                                                                        0.7
                                                                    ),
                                                                },
                                                            }}
                                                        />
                                                    </Box>
                                                ),
                                            ]}
                                        />
                                    </Paper>
                                </Box>

                            </>
                        )}

                        {overBudgetCategories.length > 0 && (
                            <Paper
                                elevation={0}
                                sx={{
                                    ...cardSx,
                                    overflow: 'hidden',
                                    border: '1px solid',
                                    borderColor: (theme) => alpha(theme.palette.error.main, 0.4),
                                    backgroundColor: (theme) => alpha(theme.palette.error.main, 0.06),
                                }}
                            >
                                <ButtonBase
                                    aria-expanded={overBudgetExpanded}
                                    onClick={() => setOverBudgetExpanded(prev => !prev)}
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 1,
                                        px: 1.5,
                                        py: 1,
                                        width: '100%',
                                        textAlign: 'left',
                                        '&.Mui-focusVisible': { outline: '2px solid', outlineOffset: -2, outlineColor: 'error.main' },
                                        '&:hover': { backgroundColor: (theme) => alpha(theme.palette.error.main, 0.08) },
                                    }}
                                >
                                    <Box
                                        sx={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            width: 32,
                                            height: 32,
                                            borderRadius: '50%',
                                            flexShrink: 0,
                                            color: 'error.main',
                                            bgcolor: (theme) => alpha(theme.palette.error.main, 0.15),
                                        }}
                                    >
                                        <WarningAmberIcon fontSize='small' />
                                    </Box>
                                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                                        <Typography variant='body2' sx={{ fontWeight: 700, color: 'error.main', lineHeight: 1.2 }}>
                                            {overBudgetCategories.length} {overBudgetCategories.length === 1 ? 'category' : 'categories'} over budget
                                        </Typography>
                                        <Typography variant='caption' color='text.secondary'>
                                            {formatter.format(overBudgetTotal)} over plan
                                        </Typography>
                                    </Box>
                                    {overBudgetExpanded ? <ExpandLessIcon color='action' /> : <ExpandMoreIcon color='action' />}
                                </ButtonBase>
                                <Collapse in={overBudgetExpanded}>
                                    <List disablePadding sx={{ pb: 0.5 }}>
                                        {overBudgetCategories.map(cat => {
                                            const expenses = transactionsArray
                                                .filter(t => t.categoryID === cat.recordID && t.transactionType === 'expense')
                                                .reduce((a, t) => a + t.amount, 0);
                                            const incomes = transactionsArray
                                                .filter(t => t.categoryID === cat.recordID && t.transactionType === 'income')
                                                .reduce((a, t) => a + t.amount, 0);
                                            const overBy = (expenses - incomes) - cat.amount;
                                            return (
                                                <ListItem key={cat.recordID} disablePadding divider>
                                                    <ListItemButton
                                                        onClick={() => openCategoryDetail(cat.recordID, cat.sectionID)}
                                                        sx={{ px: 1.5, py: 0.75, ...rowHoverSx }}
                                                    >
                                                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 1 }}>
                                                            <Typography variant='body2' sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
                                                                {cat.categoryName}
                                                            </Typography>
                                                            <Typography variant='body2' sx={{ fontWeight: 700, flexShrink: 0 }} color='error.main'>
                                                                +{formatter.format(overBy)}
                                                            </Typography>
                                                        </Box>
                                                    </ListItemButton>
                                                </ListItem>
                                            );
                                        })}
                                    </List>
                                </Collapse>
                            </Paper>
                        )}

                        {mainLoading && sectionsArray.length === 0 && (
                            <>
                                <BudgetSectionSkeleton rows={2} />
                                <BudgetSectionSkeleton rows={4} />
                                <BudgetSectionSkeleton rows={3} />
                            </>
                        )}
                        {sectionsArray.filter(x => x.sectionType === 'income').map((row) => (
                            <BudgetSection sectionID={row.recordID} key={row.recordID} />
                        )
                        )}
                        {sectionsArray.filter(x => x.sectionType === 'expense').sort(function (a, b) {
                            //@ts-ignore
                            return sumCat(b.recordID) - sumCat(a.recordID);
                        }).map((row) => (
                            <BudgetSection sectionID={row.recordID} key={row.recordID} />
                        )
                        )}
                        {!isDesktop && !(mainLoading && sectionsArray.length === 0) && addSection}
                        {isDesktop && !mainLoading && sectionsArray.length === 0 && (
                            <Paper variant="outlined" sx={{ borderRadius: 3 }}>
                                <EmptyState icon={<PostAddIcon />} title="No budget sections yet"
                                    description="Add a section to start planning income or expenses." />
                            </Paper>
                        )}
                    </Stack>
                </Box>

                {isDesktop && (
                    <Box component="aside" aria-label="Category details" sx={{ minWidth: 0, position: 'sticky', top: `calc(${desktopToolbarOffset} + 16px)` }}>
                        <Typography component="h2" sx={{ fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em', minHeight: 36, display: 'flex', alignItems: 'center', mb: 2 }}>
                            Category details
                        </Typography>
                        {selectedCategory ? (
                            <Paper variant="outlined" sx={{ borderRadius: 3, maxHeight: `max(240px, calc(100dvh - ${desktopToolbarOffset} - 80px))`, overflow: 'auto' }}>
                                <Box sx={{ p: 2 }}>
                                    <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                                        <Box sx={{ flex: 1, minWidth: 0 }}>
                                            <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                                                {selectedSection?.sectionName}
                                            </Typography>
                                            {sidebarEditMode ? (
                                                <Box sx={{ mt: 0.5, mb: 1 }}>
                                                    <TextField size='small' variant='filled' fullWidth
                                                        value={sidebarEditName}
                                                        onChange={(e) => setSidebarEditName(e.target.value)}
                                                        label="Category Name" sx={{ mb: 1 }} />
                                                    <TextField size='small' variant='filled' fullWidth type="number"
                                                        value={sidebarEditAmount}
                                                        onChange={(e) => setSidebarEditAmount(Number(e.target.value))}
                                                        label="Amount"
                                                        slotProps={{
                                                            input: { startAdornment: <InputAdornment position="start">$</InputAdornment> },
                                                            htmlInput: { step: 'any' },
                                                        }} />
                                                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mt: 1 }}>
                                                        <HistoryIcon fontSize='small' color='action' />
                                                        <Typography variant='body2' color='text.secondary'>
                                                            1 month ago: {histLoading ? '...' : oneMonthAgo !== null ? formatter.format(oneMonthAgo) : 'N/A'}
                                                        </Typography>
                                                        <Typography variant='body2' color='text.secondary' sx={{ ml: 2 }}>
                                                            1 year ago: {histLoading ? '...' : oneYearAgo !== null ? formatter.format(oneYearAgo) : 'N/A'}
                                                        </Typography>
                                                    </Box>
                                                    <Button size='small' fullWidth variant='contained' startIcon={<SaveIcon />}
                                                        sx={{ mt: 1 }}
                                                        disabled={offline}
                                                        onClick={async () => {
                                                            const err = await updateCategory(sidebarEditName, sidebarEditAmount);
                                                            if (!err) setSidebarEditMode(false);
                                                        }}>
                                                        Save
                                                    </Button>
                                                </Box>
                                            ) : (
                                                <Typography component="h3" variant="h6" sx={{ mt: 0.25, mb: 1, fontWeight: 700, overflowWrap: 'anywhere' }}>{selectedCategory.categoryName}</Typography>
                                            )}
                                        </Box>
                                        <IconButton size="small" aria-label="Category actions" aria-haspopup="menu" aria-expanded={sidebarMenuOpen} onClick={(e) => setSidebarAnchorEl(e.currentTarget)}>
                                            <MoreVertIcon />
                                        </IconButton>
                                    </Box>
                                    <Box sx={{ my: 1 }}>
                                        <CategorySummary
                                            planned={selectedCategory.amount}
                                            transactions={sidebarTransactions}
                                            isIncome={selectedSection?.sectionType === 'income'}
                                            budgetMonth={currentBudget?.month}
                                            budgetYear={currentBudget?.year}
                                            dense
                                        />
                                    </Box>
                                </Box>
                                <Box sx={{ px: 2, pb: 2 }}>
                                    <TextField
                                        fullWidth
                                        multiline
                                        minRows={2}
                                        maxRows={6}
                                        size="small"
                                        value={sidebarNote}
                                        onChange={(e) => setSidebarNote(e.target.value)}
                                        onBlur={async () => {
                                            if (sidebarNote !== (selectedCategory?.categoryNote || '')) {
                                                await updateCategory(
                                                    selectedCategory.categoryName,
                                                    selectedCategory.amount,
                                                    sidebarNote
                                                );
                                            }
                                        }}
                                        label="Notes"
                                        placeholder="Add notes for this category..."
                                        disabled={offline}
                                    />
                                </Box>
                                <Box sx={{ px: 2, pt: 1.75, pb: 2, borderTop: 1, borderColor: 'divider' }}>
                                    <Typography component="h4" variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>Transactions</Typography>
                                    {sidebarTransactions.length > 0 ? (
                                        <Stack spacing={1}>
                                            {sidebarDateSections.filter(s => s.transactions.length > 0).map(section => (
                                                <Box key={section.key}>
                                                    <ButtonBase
                                                        aria-expanded={section.expanded}
                                                        onClick={() => { const next = !section.expanded; section.setExpanded(next); try { localStorage.setItem(section.storageKey, String(next)); } catch { } }}
                                                        sx={{
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
                                                            mb: 0.5,
                                                            px: 0.5,
                                                            py: 0.25,
                                                            borderRadius: 1,
                                                            '&:hover': { opacity: 0.7 },
                                                        }}
                                                    >
                                                        {section.expanded ? <ExpandLessIcon fontSize="small" color={section.color} /> : <ExpandMoreIcon fontSize="small" color={section.color} />}
                                                        <Typography variant="body2" color={section.color ? `${section.color}.main` : 'text.secondary'} sx={{ ml: 0.5, fontWeight: 600 }}>
                                                            {section.label} ({section.transactions.length})
                                                        </Typography>
                                                    </ButtonBase>
                                                    <Collapse in={section.expanded}>
                                                        <Paper elevation={2} sx={{ borderRadius: 2 }}>
                                                            <List dense disablePadding>
                                                                {section.transactions.map((row, index, arr) => (
                                                                    <React.Fragment key={row.recordID}>
                                                                        <ListItem disablePadding divider={index < arr.length - 1}>
                                                                            <ListItemButton sx={rowHoverSx} onClick={() => {
                                                                                setCurrentTransaction(row.recordID);
                                                                                setOpenEditTransaction(true);
                                                                            }}>
                                                                                <Box sx={{ display: 'grid', gridTemplateColumns: multiMember ? '34px 20px minmax(0, 1fr) auto' : '34px minmax(0, 1fr) auto', gap: 1, alignItems: 'center', width: '100%' }}>
                                                                                    <Typography variant="caption" color="text.secondary">
                                                                                        {dayjs(row.transactionDate).format('MMM D')}
                                                                                    </Typography>
                                                                                    {multiMember && <AddedByAvatar creatorID={row.creatorID} currentUserID={currentUserID} members={memberByID} size={20} />}
                                                                                    <Typography variant="body2" noWrap title={row.title}>{row.title}</Typography>
                                                                                    <Typography variant="body2" color={row.transactionType === 'expense' ? 'error.main' : 'success.main'} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                                                                                        {(row.transactionType === 'expense' ? '-' : '+') + formatter.format(row.amount)}
                                                                                    </Typography>
                                                                                </Box>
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
                                        <EmptyState
                                            dense
                                            icon={<ReceiptLongIcon />}
                                            title='No transactions yet'
                                            description='Transactions in this category will appear here.'
                                        />
                                    )}
                                </Box>
                            </Paper>
                        ) : (
                            <Paper variant="outlined" sx={{ borderRadius: 3 }}>
                                <EmptyState
                                    icon={<TouchAppIcon />}
                                    title='Select a category'
                                    description="Select a row to view its spending, notes, and transactions."
                                />
                            </Paper>
                        )}
                    </Box>
                )}
            </Box>
            <Menu
                anchorEl={sidebarAnchorEl}
                open={sidebarMenuOpen}
                onClose={() => setSidebarAnchorEl(null)}
            >
                <MenuItem onClick={() => {
                    setSidebarAnchorEl(null);
                    setSidebarEditName(selectedCategory?.categoryName || '');
                    setSidebarEditAmount(selectedCategory?.amount || 0);
                    setSidebarEditMode(!sidebarEditMode);
                }}>
                    <EditIcon sx={{ mr: 1 }} />Edit Category
                </MenuItem>
                <MenuItem onClick={() => { setSidebarAnchorEl(null); balanceCategory(); }} disabled={offline} sx={{ alignItems: 'flex-start', py: 1, maxWidth: 320, whiteSpace: 'normal' }}>
                    <ListItemIcon sx={{ mt: 0.5 }}><BalanceIcon fontSize='small' /></ListItemIcon>
                    <ListItemText
                        primary='Balance Category'
                        secondary={`Set the planned amount to match what you've ${currentSectionType === 'income' ? 'earned' : 'spent'} so far (${formatter.format(balanceTarget)}).`}
                        slotProps={{ secondary: { variant: 'caption' } }}
                    />
                </MenuItem>
                <MenuItem onClick={() => { setSidebarAnchorEl(null); allocateRestOfBudget(); }} disabled={offline} sx={{ alignItems: 'flex-start', py: 1, maxWidth: 320, whiteSpace: 'normal' }}>
                    <ListItemIcon sx={{ mt: 0.5 }}><AccountBalanceWalletIcon fontSize='small' /></ListItemIcon>
                    <ListItemText
                        primary='Allocate Rest of Budget'
                        secondary={`Assign all unbudgeted income to this category (${formatter.format(allocateTarget)}).`}
                        slotProps={{ secondary: { variant: 'caption' } }}
                    />
                </MenuItem>
                <MenuItem onClick={() => { setSidebarAnchorEl(null); setPendingDelete(true); promptDeleteCategory(); }} disabled={offline}>
                    <DeleteIcon sx={{ mr: 1 }} />Delete Category
                </MenuItem>
            </Menu>
            <Menu
                slotProps={{
                    list: {
                        'aria-labelledby': 'budget-options',
                    },
                }}
                anchorEl={anchorEl1}
                open={moreOpen}
                onClose={closeOptions}
            >
                <MenuItem onClick={copyBudgetClick} disabled={offline}>
                    <CopyAllIcon sx={{ mr: 1 }} />
                    Copy budget outline
                </MenuItem>
            </Menu>
            <AddCategory />
            <AddSection />
            <EditCategory />
            <EditSection />
            <CopyBudget />
        </>
    )
}
