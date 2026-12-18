import React from 'react';
import { supabase } from '../../lib/supabase';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Grid from '@mui/material/Grid';
import { useModalStore } from '../../store/modalStore';
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { dialogPaperStyles, useGlobalStore } from "../../store/globalStore";
import { useTableStore } from "../../store/tableStore";
import CloseIcon from '@mui/icons-material/Close';
import IconButton from "@mui/material/IconButton";
import Button from "@mui/material/Button";
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import DownloadIcon from '@mui/icons-material/Download';
import dayjs, { Dayjs } from 'dayjs';
import { supaCategories, supaSections, supaTransactionsFromCategories } from "../extras/api_functions";
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { encodeCsv } from "../../lib/csv";

export default function ExportToCSV() {
    const setLoadingOpen = useGlobalStore(s => s.setMainLoading);
    const [fromMonth, setFromMonth] = React.useState<Dayjs | null>(dayjs());
    const [toMonth, setToMonth] = React.useState<Dayjs | null>(dayjs());
    const exportCSV = useModalStore(s => s.exportToCSV);
    const setExportCSV = useModalStore(s => s.setExportToCSV);
    const currentBudget = useTableStore(s => s.currentBudgetAndMonth);
    const setSnackText = useGlobalStore(s => s.setSnackBarText);
    const setSnackSev = useGlobalStore(s => s.setSnackBarSeverity);
    const setSnackOpen = useGlobalStore(s => s.setSnackBarOpen);
    const [csv, setCsv] = React.useState<string | null>(null);
    const [errorText, setErrorText] = React.useState('');
    const theme = useTheme();
    const bigger = useMediaQuery(theme.breakpoints.up('sm'));

    const verifyInputs = () => {
        if (fromMonth === null) {
            setErrorText('Please enter a from month');
            return false;
        }
        if (toMonth === null) {
            setErrorText('Please enter a to month');
            return false;
        }
        if (fromMonth.isAfter(toMonth)) {
            setErrorText('Please enter in the correct order');
            return false;
        }
        return true;
    };

    async function handleSubmit(event: any) {
        event.preventDefault();
        setErrorText('');
        if (!verifyInputs()) return;

        setLoadingOpen(true);
        try {
            // Build list of months to fetch
            const months: { year: string; month: string }[] = [];
            const start = dayjs(fromMonth);
            const end = dayjs(toMonth);
            for (let m = dayjs(start); m.isBefore(end) || m.isSame(end, 'month'); m = m.add(1, 'month')) {
                months.push({ year: m.format('YYYY'), month: m.format('MMMM') });
            }

            // Fetch all sections sequentially (each month is a separate query)
            const allSections: any[] = [];
            for (const m of months) {
                const sections = await supaSections(currentBudget.budgetID, m.month, m.year);
                if (sections) {
                    allSections.push(...sections);
                }
            }

            if (allSections.length === 0) {
                setErrorText('No data found for the selected months');
                setLoadingOpen(false);
                return;
            }

            // Fetch all categories for those sections
            const allCategories = await supaCategories(allSections.map(s => s.recordID));
            if (!allCategories || allCategories.length === 0) {
                setErrorText('No categories found');
                setLoadingOpen(false);
                return;
            }

            // Fetch all transactions for those categories
            const allTransactions = await supaTransactionsFromCategories(allCategories.map(c => c.recordID));

            // Resolve who added each transaction. A failed lookup leaves the column blank.
            const creatorIDs = [...new Set((allTransactions || []).map((tx: any) => tx.creatorID).filter(Boolean))];
            const creatorNames = new Map<string, string | null>();
            if (creatorIDs.length) {
                const { data: users, error: usersError } = await supabase
                    .from('users').select('recordID, fullName').in('recordID', creatorIDs);
                if (usersError) console.error('Export creator lookup:', usersError.message);
                users?.forEach((u: any) => creatorNames.set(u.recordID, u.fullName));
            }

            // Build export rows
            const exportRows = (allTransactions || []).map((tx: any) => {
                const category = allCategories.find(c => c.recordID === tx.categoryID);
                const section = category
                    ? allSections.find(s => s.recordID === category.sectionID)
                    : null;
                return [
                    section?.sectionYear,
                    section?.sectionMonth,
                    section?.sectionName,
                    section?.sectionType,
                    category?.categoryName,
                    category?.amount == null ? null : (section?.sectionType === 'expense' ? -Number(category.amount) : Number(category.amount)),
                    dayjs(tx.transactionDate).format('MM/DD/YYYY'),
                    tx.transactionType,
                    tx.transactionType === 'expense' ? -Number(tx.amount) : Number(tx.amount),
                    tx.title,
                    (tx.creatorID && creatorNames.get(tx.creatorID)) || '',
                ];
            });

            setCsv(encodeCsv([
                ['budgetYear', 'budgetMonth', 'sectionName', 'sectionType', 'categoryName',
                    'categoryBudgeted', 'transactionDate', 'transactionType', 'transactionAmount', 'transactionTitle', 'transactionAddedBy'],
                ...exportRows,
            ]));
            setSnackSev('success');
            setSnackText('Export generated!');
            setSnackOpen(true);
        } catch (err) {
            console.error('Export error:', err);
            setErrorText('Something went wrong generating the export');
        } finally {
            setLoadingOpen(false);
        }
    }

    React.useEffect(() => {
        if (exportCSV) return;
        setCsv(null);
        setErrorText('');
    }, [exportCSV]);

    return (
        <Dialog open={exportCSV}
            onClose={() => setExportCSV(false)}
            scroll='paper'
            fullScreen={!bigger}
            slotProps={{ paper: bigger ? dialogPaperStyles : undefined }}
        >
            <Box sx={{ bgcolor: 'background.paper', height: '100%' }} component='form' onSubmit={handleSubmit}>
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    Export Data to CSV <IconButton onClick={() => setExportCSV(false)}><CloseIcon /></IconButton>
                </DialogTitle>
                <DialogContent dividers>
                    <Grid container spacing={2}>
                        <Typography>Select the start and end months of the data you want</Typography>
                        <LocalizationProvider dateAdapter={AdapterDayjs}>
                            <Grid size={12}>
                                <DatePicker
                                    views={['year', 'month']}
                                    label="Start Month"
                                    value={fromMonth}
                                    onChange={(newValue) => setFromMonth(newValue)}
                                    slotProps={{
                                        textField: { fullWidth: true, helperText: null },
                                    }}
                                    sx={{ width: '100%' }}
                                />
                            </Grid>
                            <Grid size={12}>
                                <DatePicker
                                    views={['year', 'month']}
                                    label="End Month"
                                    value={toMonth}
                                    onChange={(newValue) => setToMonth(newValue)}
                                    slotProps={{
                                        textField: { fullWidth: true, helperText: null },
                                    }}
                                    sx={{ width: '100%' }}
                                />
                            </Grid>
                        </LocalizationProvider>
                    </Grid>
                </DialogContent>
                <Box sx={{ mx: 1, mt: 0.5 }}><Typography color='error'>{errorText}</Typography></Box>
                <DialogActions>
                    {csv !== null ?
                        <Button fullWidth variant="contained" onClick={() => {
                            const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
                            const link = document.createElement('a');
                            link.href = url;
                            link.download = 'budgetData.csv';
                            link.click();
                            setTimeout(() => URL.revokeObjectURL(url), 1000);
                            setExportCSV(false);
                        }}>
                            Download Export
                        </Button>
                        :
                        <Button fullWidth startIcon={<DownloadIcon />} type='submit' variant='contained'>Export</Button>
                    }
                </DialogActions>
            </Box>
        </Dialog>
    );
}
