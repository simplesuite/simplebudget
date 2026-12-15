import { invalidateTrends } from '../../lib/trendsQueryClient';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import { Link as RouterLink } from 'react-router-dom';
import { alpha } from '@mui/material/styles';
import Button from '@mui/material/Button';
import AddIcon from '@mui/icons-material/Add';
import Tooltip from '@mui/material/Tooltip';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import AppBar from '@mui/material/AppBar';
import logo from '../../logo.png'
import { useGlobalStore } from "../../store/globalStore";
import IconButton from "@mui/material/IconButton";
import RefreshIcon from '@mui/icons-material/Refresh';
import Chip from '@mui/material/Chip';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import { useOfflineStore } from "../../store/offlineStore";
import { useTableStore } from "../../store/tableStore";
import useGrabBudgetData from "../extras/GrabBudgetData";
import { desktopToolbarHeight } from '../../lib/useDesktopLayout';

type AppToolbarProps = {
    onAddTransaction?: () => void;
};

export default function AppToolbar({ onAddTransaction }: AppToolbarProps) {
    const currentTheme = useGlobalStore(s => s.themeAtom);
    const isOnline = useOfflineStore(s => s.isOnline);
    const pendingCount = useOfflineStore(s => s.pendingCount);
    const isSyncing = useOfflineStore(s => s.isSyncing);
    const { grabBudgetData } = useGrabBudgetData();
    const currentBudget = useTableStore(s => s.currentBudgetAndMonth);

    async function handleRefresh() {
        // Soft in-app re-fetch instead of a jarring full-page reload.
        if (currentBudget?.budgetID) {
            invalidateTrends(currentBudget.budgetID);
            grabBudgetData(currentBudget.budgetID, currentBudget.year, currentBudget.month);
        } else {
            window.location.reload();
        }
    }

    const offlineLabel = !isOnline
        ? (pendingCount > 0 ? `Offline · ${pendingCount} pending` : 'Offline')
        : (isSyncing ? `Syncing ${pendingCount}...` : '');

    const status = offlineLabel && (
        <Chip icon={<CloudOffIcon />} label={offlineLabel} size="small" color="warning" variant="outlined" />
    );
    const refresh = (
        <Tooltip title="Refresh budget">
            <IconButton size="small" aria-label="Refresh budget" onClick={handleRefresh}>
                <RefreshIcon />
            </IconButton>
        </Tooltip>
    );

    if (onAddTransaction) {
        return (
            <AppBar position="sticky" elevation={0} color="inherit" sx={theme => ({
                pt: 'env(safe-area-inset-top, 0px)', backdropFilter: 'blur(12px)',
                bgcolor: alpha(theme.palette.background.paper, 0.88),
                borderBottom: 1, borderColor: 'divider',
            })}>
                <Toolbar disableGutters variant="dense" sx={{
                    minHeight: desktopToolbarHeight, width: '100%', maxWidth: 1920, mx: 'auto', px: 3,
                    justifyContent: 'space-between', gap: 1,
                }}>
                    <Link component={RouterLink} to="/budget" color="inherit" underline="none" aria-label="simpleBudget"
                        sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, whiteSpace: 'nowrap' }}>
                        <Box component="img" src={logo} alt="" sx={{ width: 30, height: 30, objectFit: 'contain' }} />
                        <Typography component="span" variant="h6" sx={{ fontWeight: 300 }}>
                            simple<Typography component="span" variant="inherit" sx={{
                                fontWeight: 700,
                                color: theme => theme.palette.primary[theme.palette.mode === 'dark' ? 'light' : 'dark'],
                            }}>Budget</Typography>
                        </Typography>
                    </Link>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {status}
                        {refresh}
                        <Button
                            size="small"
                            variant="contained"
                            disableElevation
                            startIcon={<AddIcon />}
                            onClick={onAddTransaction}
                            sx={theme => ({
                                minHeight: 36, px: 1.75, whiteSpace: 'nowrap',
                                bgcolor: theme.palette.mode === 'dark' ? 'primary.light' : 'primary.dark',
                                color: theme.palette.mode === 'dark' ? 'common.black' : 'common.white',
                            })}
                        >
                            Add transaction
                        </Button>
                    </Box>
                </Toolbar>
            </AppBar>
        );
    }

    return (
        <AppBar position="fixed" elevation={0}
            sx={{
                width: '100%',
                paddingTop: 'env(safe-area-inset-top, 0px)',
                backdropFilter: 'blur(5px)',
                backgroundColor: currentTheme === 'dark'
                    ? 'rgba(18, 18, 18, 0.7)'
                    : 'rgba(255, 255, 255, 0.7)',
                borderBottom: '1px solid',
                borderColor: 'divider',
            }}>
            <Toolbar variant="dense" sx={currentTheme === 'dark' ? undefined : { color: 'primary.main' }}>
                <img height="30" src={logo} alt="" />
                <Typography variant="h6" sx={{ ml: 1, fontWeight: 100 }}>simple</Typography>
                <Typography variant="h6" sx={{ flexGrow: 1 }}>Budget</Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>{status}{refresh}</Box>
            </Toolbar>
        </AppBar>
    );
}
