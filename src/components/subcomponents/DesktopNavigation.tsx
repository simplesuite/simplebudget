import { Link as RouterLink, useLocation } from 'react-router-dom';
import { alpha } from '@mui/material/styles';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import Typography from '@mui/material/Typography';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import DashboardIcon from '@mui/icons-material/Dashboard';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import AssessmentIcon from '@mui/icons-material/Assessment';
import SettingsIcon from '@mui/icons-material/Settings';
import { useGlobalStore } from '../../store/globalStore';
import { useModalStore } from '../../store/modalStore';
import { useTableStore } from '../../store/tableStore';
import { desktopToolbarOffset } from '../../lib/useDesktopLayout';
import UserAvatar from './UserAvatar';

export const workspaceRoutes = [
    { path: '/budget', label: 'Budget', icon: DashboardIcon },
    { path: '/transactions', label: 'Transactions', icon: ReceiptLongIcon },
    { path: '/analytics', label: 'Analytics', icon: AssessmentIcon },
    { path: '/settings', label: 'Settings', icon: SettingsIcon },
];

export default function DesktopNavigation({ uncategorized }: { uncategorized: number }) {
    const { pathname } = useLocation();
    const budgetID = useTableStore(s => s.currentBudgetAndMonth?.budgetID);
    const budget = useTableStore(s => s.budgets.find(item => item.recordID === budgetID));
    const setSelectBudget = useModalStore(s => s.setSelectBudget);
    const user = useGlobalStore(s => s.currentUser);

    return (
        <Box component="aside" sx={{ bgcolor: 'background.paper', borderRight: 1, borderColor: 'divider', minWidth: 0 }}>
            <Box sx={{
                position: 'sticky', top: desktopToolbarOffset,
                height: `calc(100dvh - ${desktopToolbarOffset})`, overflowY: 'auto', px: 1.25, py: 2,
                display: 'flex', flexDirection: 'column',
            }}>
                <ButtonBase
                    onClick={() => setSelectBudget(true)}
                    aria-label={budget ? `Switch budget, current budget ${budget.budgetName}` : 'Select a budget'}
                    aria-haspopup="dialog"
                    sx={{
                        justifyContent: 'space-between', gap: 0.75, flexShrink: 0, px: 1.5, py: 0.75, mb: 0.75,
                        textAlign: 'left', color: 'text.secondary', borderRadius: 2.5,
                        '&:hover': { bgcolor: 'action.hover' },
                        '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
                    }}
                >
                    <Typography variant="subtitle2" noWrap title={budget?.budgetName}>
                        {budget?.budgetName || 'Select budget'}
                    </Typography>
                    <UnfoldMoreIcon sx={{ fontSize: 16, flexShrink: 0 }} />
                </ButtonBase>
                <Box component="nav" aria-label="Desktop navigation">
                    <List disablePadding>
                        {workspaceRoutes.map(({ path, label, icon: Icon }) => {
                            const active = pathname === path;
                            return (
                                <ListItem key={path} disablePadding sx={{ mb: 0.5 }}>
                                    <ListItemButton
                                        component={RouterLink} to={path} selected={active}
                                        aria-current={active ? 'page' : undefined}
                                        sx={{
                                            minHeight: 46, px: 1.5, borderRadius: 2.5,
                                            color: active
                                                ? theme => theme.palette.primary[theme.palette.mode === 'dark' ? 'light' : 'dark']
                                                : 'text.primary',
                                            '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
                                        }}
                                    >
                                        <ListItemIcon sx={{ minWidth: 34, color: 'inherit' }}>
                                            <Icon fontSize="small" />
                                        </ListItemIcon>
                                        <Typography variant="body2" sx={{ fontWeight: active ? 700 : 500 }}>{label}</Typography>
                                        {path === '/transactions' && uncategorized > 0 && (
                                            <Box
                                                component="span"
                                                aria-label={`${uncategorized} uncategorized transactions`}
                                                sx={{
                                                    ml: 'auto', px: 0.75, borderRadius: 1.25, fontSize: 12, fontWeight: 700,
                                                    bgcolor: theme => alpha(theme.palette.secondary.main, 0.19),
                                                }}
                                            >
                                                {uncategorized}
                                            </Box>
                                        )}
                                    </ListItemButton>
                                </ListItem>
                            );
                        })}
                    </List>
                </Box>
                {(user.recordID || user.fullName) && (
                    <Box sx={{
                        mt: 'auto', px: 1.5, pt: 1.5, borderTop: 1, borderColor: 'divider',
                        display: 'flex', alignItems: 'center', gap: 1.25,
                    }}>
                        <UserAvatar user={user} sx={{ width: 32, height: 32, fontSize: 12 }} />
                        <Typography noWrap variant="body2" sx={{ fontWeight: 600 }}>{user.fullName || 'User'}</Typography>
                    </Box>
                )}
            </Box>
        </Box>
    );
}
