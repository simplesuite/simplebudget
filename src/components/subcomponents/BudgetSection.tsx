import Paper from "@mui/material/Paper";
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import Box from '@mui/material/Box';
import { useModalStore } from "../../store/modalStore";
import { useTableStore } from "../../store/tableStore";
import PlaylistAddIcon from '@mui/icons-material/PlaylistAdd';
import IconButton from "@mui/material/IconButton";
import LinearProgress, { linearProgressClasses } from "@mui/material/LinearProgress";
import { styled } from "@mui/material/styles";
import { useDesktopLayout } from "../../lib/useDesktopLayout";
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import GlobalJS from "../extras/GlobalJS";
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import Chip from '@mui/material/Chip';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import CategoryIcon from '@mui/icons-material/Category';
import EmptyState from "./EmptyState";
import { CARD_ELEVATION, cardSx, rowHoverSx } from "./uiStyles";

const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
});

const BorderLinearProgress = styled(LinearProgress)(({ theme }) => ({
    height: 6,
    borderRadius: 5,
    [`&.${linearProgressClasses.colorPrimary}`]: {
        backgroundColor: theme.palette.grey[theme.palette.mode === 'light' ? 300 : 800],
    },
}));

const desktopColumns = 'minmax(0, 1.5fr) repeat(3, minmax(0, 1fr))';

export default function BudgetSection({ sectionID }: { sectionID: string }) {
    const setAddNewCategory = useModalStore(s => s.setAddCategory)
    const setSection = useModalStore(s => s.setCurrentSection)
    const setCategory = useModalStore(s => s.setCurrentCategory)
    const setOpenEditCategory = useModalStore(s => s.setEditCategory)
    const setOpenEditSection = useModalStore(s => s.setEditSection)
    const sectionsArray = useTableStore(s => s.sections)
    const categoriesArray = useTableStore(s => s.categories)
    const { grabCategorySum } = GlobalJS();
    const isDesktop = useDesktopLayout();
    const selectedCategory = useModalStore(s => s.currentCategory);
    const categoryArray = categoriesArray.filter(category => category.sectionID === sectionID);
    const section = sectionsArray.find(item => item.recordID === sectionID);

    const openAddCategory = () => {
        setSection(sectionID)
        setAddNewCategory(true)
    }
    const openCategory = (categoryID: string) => {
        setSection(sectionID)
        setCategory(categoryID)
        if (!isDesktop) {
            setOpenEditCategory(true)
        }
    }
    const openSection = () => {
        setSection(sectionID)
        setOpenEditSection(true)
    }
    function progPercent(catID: string, amount: number) {
        const used = catSumGrab(catID);
        if (!amount) {
            // No budget set: 0% if nothing used, otherwise treat as fully over
            return used > 0 ? 100 : 0;
        }
        return (used / amount) * 100;
    }
    function catSumGrab(catID: string) {
        let val = 0;
        if (section?.sectionType === "income") {
            val = grabCategorySum(catID);
        } else if (section?.sectionType === "expense") {
            val = -grabCategorySum(catID);
        }
        // Normalize -0 to 0 so we never render "-$0"
        return val === 0 ? 0 : val;
    }
    const isIncome = section?.sectionType === "income";

    // Section-level totals for the at-a-glance header chip.
    const sectionPlanned = categoryArray.reduce((acc, c) => acc + (Number(c.amount) || 0), 0);
    const sectionUsed = categoryArray.reduce((acc, c) => acc + catSumGrab(c.recordID), 0);
    const sectionRemaining = sectionPlanned - sectionUsed;
    const sectionOver = !isIncome && sectionRemaining < -0.001;

    const sortedCategories = [...categoryArray].sort((a, b) => b.amount - a.amount);

    return (
        <>
            <Paper
                elevation={isDesktop ? 0 : CARD_ELEVATION}
                variant={isDesktop ? 'outlined' : 'elevation'}
                sx={{ ...cardSx, width: '100%', overflow: isDesktop ? 'hidden' : undefined }}
            >
                <Box sx={{ width: '100%' }}>
                    {/* Section header: name + at-a-glance remaining/planned chip */}
                    <Box
                        display='flex'
                        alignItems='center'
                        justifyContent='space-between'
                        gap={1}
                        sx={{ px: 2, pt: isDesktop ? 1.5 : 1.25, pb: isDesktop ? 1.5 : 0.5 }}
                    >
                        <Typography
                            style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                            component="h3"
                            color={isDesktop ? 'text.primary' : 'text.secondary'}
                            variant={isDesktop ? 'subtitle1' : 'h6'}
                            sx={{ fontWeight: isDesktop ? 700 : 600, minWidth: 0 }}
                        >
                            {section?.sectionName}
                        </Typography>
                        {categoryArray.length > 0 && (
                            <Chip
                                size='small'
                                variant='outlined'
                                color={sectionOver ? 'error' : 'default'}
                                label={
                                    isIncome
                                        ? `${formatter.format(sectionUsed)} / ${formatter.format(sectionPlanned)}`
                                        : `${formatter.format(sectionRemaining)} left`
                                }
                                sx={{
                                    flexShrink: 0,
                                    fontWeight: 400,
                                    // Dim by default so it reads as a quiet reference, not a headline.
                                    ...(sectionOver
                                        ? {}
                                        : {
                                            color: 'text.secondary',
                                            borderColor: 'divider',
                                            opacity: 0.75,
                                        }),
                                }}
                            />
                        )}
                    </Box>

                    {isDesktop && categoryArray.length > 0 && (
                        <Box sx={{
                            display: 'grid', gridTemplateColumns: desktopColumns, gap: 1, px: 2, py: 0.75,
                            bgcolor: 'action.hover', borderTop: 1, borderBottom: 1, borderColor: 'divider',
                        }}>
                            {['Category', 'Planned', isIncome ? 'Earned' : 'Spent', 'Remaining'].map((label, index) => (
                                <Typography key={label} variant="caption" color="text.secondary" sx={{ fontWeight: 600, textAlign: index ? 'right' : 'left' }}>
                                    {label}
                                </Typography>
                            ))}
                        </Box>
                    )}
                    {categoryArray.length > 0 ? (
                        <List sx={{ width: '100%', pb: 0.5, pt: 0 }}>
                            {sortedCategories.map((row) => {
                                const used = catSumGrab(row.recordID);
                                const remaining = row.amount - used;
                                const pct = progPercent(row.recordID, row.amount);
                                // "over" only matters for expenses (spent more than planned)
                                const over = !isIncome && remaining < -0.001;
                                return (
                                    <ListItem disablePadding key={row.recordID} divider>
                                        <ListItemButton
                                            onClick={() => openCategory(row.recordID)}
                                            selected={isDesktop && selectedCategory === row.recordID}
                                            aria-pressed={isDesktop ? selectedCategory === row.recordID : undefined}
                                            sx={{ py: isDesktop ? 1.25 : 1, ...rowHoverSx }}
                                        >
                                            {isDesktop ? (
                                                <Box sx={{
                                                    display: 'grid', gridTemplateColumns: desktopColumns, alignItems: 'center',
                                                    gap: 1, width: '100%', fontVariantNumeric: 'tabular-nums',
                                                }}>
                                                    <Box sx={{ minWidth: 0 }}>
                                                        <Typography variant="body2" fontWeight={600} noWrap title={row.categoryName}>{row.categoryName}</Typography>
                                                        <BorderLinearProgress
                                                            variant="determinate"
                                                            aria-label={`${row.categoryName} budget ${isIncome ? 'earned' : 'used'}`}
                                                            value={Math.min(Math.max(pct, 0), 100)}
                                                            color={over ? 'error' : 'primary'}
                                                            sx={{ mt: 0.625, height: 4, maxWidth: 136 }}
                                                        />
                                                    </Box>
                                                    {[row.amount, used, remaining].map((value, index) => (
                                                        <Typography key={index} variant="body2" sx={{
                                                            textAlign: 'right', overflowWrap: 'anywhere',
                                                            color: index === 2 && over ? 'error.main' : 'text.primary',
                                                            fontWeight: index === 2 ? 700 : 400,
                                                        }}>
                                                            {formatter.format(value)}
                                                        </Typography>
                                                    ))}
                                                </Box>
                                            ) : (
                                                <Box sx={{ width: '100%' }}>
                                                    {/* Line 1: name (+ over-budget icon) + remaining headline */}
                                                    <Box display='flex' alignItems='baseline' justifyContent='space-between' gap={1}>
                                                        <Box display='flex' alignItems='center' gap={0.5} sx={{ minWidth: 0 }}>
                                                            {over && (
                                                                <WarningAmberIcon
                                                                    color='error'
                                                                    sx={{ fontSize: 16, flexShrink: 0 }}
                                                                />
                                                            )}
                                                            <Typography
                                                                variant='body1'
                                                                sx={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}
                                                            >
                                                                {row.categoryName}
                                                            </Typography>
                                                        </Box>
                                                        <Typography
                                                            variant='body1'
                                                            sx={{ fontWeight: 600, flexShrink: 0 }}
                                                            color={over ? 'error.main' : (remaining <= 0.001 ? 'success.main' : 'text.primary')}
                                                        >
                                                            {formatter.format(remaining)}
                                                        </Typography>
                                                    </Box>
                                                    {/* Line 2: spent-of-planned + percent */}
                                                    <Box display='flex' alignItems='baseline' justifyContent='space-between' gap={1} sx={{ mt: 0.25, mb: 0.5 }}>
                                                        <Typography variant='caption' color='text.secondary' sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
                                                            {formatter.format(used)} {isIncome ? 'earned of' : 'spent of'} {formatter.format(row.amount)}
                                                        </Typography>
                                                        <Typography variant='caption' sx={{ flexShrink: 0 }} color={over ? 'error.main' : 'text.secondary'}>
                                                            {Math.round(Math.max(pct, 0))}% {isIncome ? 'earned' : 'used'}
                                                        </Typography>
                                                    </Box>
                                                    {/* Line 3: progress bar */}
                                                    <BorderLinearProgress
                                                        variant='determinate'
                                                        value={Math.min(Math.max(pct, 0), 100)}
                                                        color={over ? 'error' : 'primary'}
                                                    />
                                                </Box>
                                            )}
                                        </ListItemButton>
                                    </ListItem>
                                );
                            })}
                        </List>
                    ) : (
                        <EmptyState
                            dense
                            icon={<CategoryIcon />}
                            title='No categories yet'
                            description={`Add a category to start ${isIncome ? 'planning income' : 'budgeting spending'} here.`}
                        />
                    )}

                    <Box display='flex' justifyContent='space-between' sx={{ mx: isDesktop ? 1 : 0.5, py: isDesktop ? 0.375 : 0 }}>
                        <Button size='small' variant='text' startIcon={<PlaylistAddIcon />} onClick={openAddCategory}>Add Category</Button>
                        <IconButton sx={{ ml: 2 }} onClick={openSection} size='small' aria-label={`Edit ${section?.sectionName || 'section'}`}><MoreHorizIcon /></IconButton>
                    </Box>
                </Box>
            </Paper>
        </>
    )
}
