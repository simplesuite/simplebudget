import * as React from 'react';
import '@fontsource/roboto/300.css';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/700.css';
import Box from '@mui/material/Box';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import AddIcon from "@mui/icons-material/Add";
import Fab from '@mui/material/Fab';
import {
  themes,
  useGlobalStore
} from "./store/globalStore";
import { defaultBudgetPeriod, useTableStore } from "./store/tableStore";
import { useModalStore } from "./store/modalStore";
import AppToolbar from './components/subcomponents/AppToolbar'
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import type { Session } from '@supabase/supabase-js';
import { Navigate, Outlet } from "react-router-dom";
import Snackbar from '@mui/material/Snackbar';
import MuiAlert, { AlertProps } from '@mui/material/Alert';
import FloatingTabBar from './components/subcomponents/FloatingTabBar';
import { useLocation } from "react-router-dom";
import AddBudget from "./components/modals/AddBudget";
import {
  supaBudgetsByCreator,
  supaBudgetsByID,
  supaShared,
} from "./components/extras/api_functions";
import CircularProgress from "@mui/material/CircularProgress";
import Backdrop from "@mui/material/Backdrop";
import useGrabBudgetData from "./components/extras/GrabBudgetData";
import SelectBudget from "./components/modals/SelectBudget";
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import AddTransaction from "./components/modals/AddTransaction";
import AreYouSure from "./components/subcomponents/AreYouSure";
import EditTransaction from "./components/modals/EditTransaction";
import UpdatePrompt from "./components/subcomponents/UpdatePrompt";
import { usePwaStore } from "./store/pwaStore";
import { SUPABASE_URL, supabase } from "./lib/supabase";
import { getBudgetScope, removeLegacyBudgetCache, writeBudgetCache } from "./lib/budgetScope";
import { updateBudgetSession } from "./lib/budgetSession";
import { initOfflineSync } from "./lib/offlineSync";
import { ensureUserRecord } from "./components/extras/ensureUserRecord";
import { checkAndNotify } from "./lib/notifications";
import { useIsPwa } from "./lib/useIsPwa";
import DesktopNavigation, { workspaceRoutes } from './components/subcomponents/DesktopNavigation';
import { desktopToolbarOffset, useDesktopLayout } from './lib/useDesktopLayout';

const fabStyle = {
  position: 'fixed',
  bottom: 90,
  right: 16,
};

const Alert = React.forwardRef<HTMLDivElement, AlertProps>(function Alert(
  props,
  ref,
) {
  return <MuiAlert elevation={6} ref={ref} variant="filled" {...props} />;
});

export default function App() {
  let location = useLocation();
  const currentTheme = useGlobalStore(s => s.themeAtom);
  const { grabBudgetData } = useGrabBudgetData();
  const snackText = useGlobalStore(s => s.snackBarText);
  const theme = useTheme();
  const matches = useMediaQuery(theme.breakpoints.up('sm'));
  const isPwa = useIsPwa();
  const desktop = useDesktopLayout();
  const route = workspaceRoutes.find(({ path }) => path === location.pathname);
  const isBudgetPage = route?.path === '/budget';
  const showPeriod = route?.path === '/transactions' || route?.path === '/analytics';
  const snackSev = useGlobalStore(s => s.snackBarSeverity);
  const snackOpen = useGlobalStore(s => s.snackBarOpen);
  const setSnackOpen = useGlobalStore(s => s.setSnackBarOpen);
  const [actTheme, setTheme] = React.useState(themes.darkTheme);
  const setAddNewTransaction = useModalStore(s => s.setAddTransaction)
  const setSelectBudget = useModalStore(s => s.setSelectBudget)
  const needRefresh = usePwaStore(s => s.needRefresh)
  const setNeedRefresh = usePwaStore(s => s.setNeedRefresh)
  const pwaUpdateSW = usePwaStore(s => s.updateSW)
  const transactionArray = useTableStore(s => s.transactions)
  const currentBudget = useTableStore(s => s.currentBudgetAndMonth)
  const setCurrentBudget = useTableStore(s => s.setCurrentBudgetAndMonth)
  const setCreateNewBudget = useModalStore(s => s.setAddBudget);
  const uncategorized = transactionArray.filter(transaction => transaction.categoryID === null).length;
  const loadingOpen = useGlobalStore(s => s.mainLoading)
  const setLoadingOpen = useGlobalStore(s => s.setMainLoading)
  const [addToHomePU, setAddToHomePU] = React.useState(false)
  const [authChecked, setAuthChecked] = React.useState(false);
  const [accountID, setAccountID] = React.useState<string>();

  React.useEffect(() => {
    removeLegacyBudgetCache();
    let active = true;
    let receivedAuthEvent = false;
    const client = supabase;
    const backend = SUPABASE_URL;
    const updateAuth = (session: Session | null) => {
      if (!active || client !== supabase) return;
      const user = session?.user;
      updateBudgetSession(backend, user?.id);
      const { currentUser, setCurrentUser } = useGlobalStore.getState();
      if (user && !currentUser.fullName && typeof user.user_metadata?.full_name === 'string') {
        setCurrentUser({ ...currentUser, fullName: user.user_metadata.full_name });
      }
      setAccountID(user?.id);
      setAuthChecked(true);
    };
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      receivedAuthEvent = true;
      updateAuth(session);
    });
    void client.auth.getSession().then(({ data: { session } }) => {
      if (!receivedAuthEvent) updateAuth(session);
    }).catch(() => {
      if (!receivedAuthEvent) updateAuth(null);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  React.useEffect(() => {
    if (!accountID) return;
    void ensureUserRecord().catch(error => console.warn('Unable to load user profile:', error));
    const cleanup = initOfflineSync();
    const handleOnline = () => { void supaRefresh(); };
    handleOnline();
    window.addEventListener('online', handleOnline);
    return () => {
      cleanup();
      window.removeEventListener('online', handleOnline);
    };
  }, [accountID]);

  React.useEffect(() => {
    if (!accountID) return;
    const scope = getBudgetScope();
    const notify = () => {
      if (document.visibilityState !== 'visible' || scope !== getBudgetScope()) return;
      const { transactions } = useTableStore.getState();
      if (transactions.length) checkAndNotify(transactions);
    };
    notify();
    document.addEventListener('visibilitychange', notify);
    return () => document.removeEventListener('visibilitychange', notify);
  }, [accountID, transactionArray]);

  const addToHomeClose = (_event?: React.SyntheticEvent | Event | null, reason?: string) => {
    if (reason === 'clickaway') { return }
    setAddToHomePU(false);
  };

  React.useEffect(() => {
    if (currentTheme === 'dark') {
      setTheme(themes.darkTheme)
    } else if (currentTheme === 'light') {
      setTheme(themes.lightTheme)
    }
  }, [currentTheme])

  // Wait for auth check to complete before rendering
  if (!authChecked) {
    return null;
  }

  if (!accountID) { return <Navigate to="/login" /> }

  if (location.pathname === '/') { return <Navigate to="/budget" /> }

  const snackClose = (_event?: React.SyntheticEvent | Event | null, reason?: string) => {
    if (reason === 'clickaway') { return }
    setSnackOpen(false);
  };

  async function supaRefresh() {
    const scope = getBudgetScope();
    if (!scope || scope.accountID !== accountID) return;
    const { accountID: userID } = scope;
    const active = () => scope === getBudgetScope();
    const table = useTableStore.getState();
    const restoreSelection = async () => {
      const { currentBudgetAndMonth: selection } = useTableStore.getState();
      if (active() && selection.budgetID) {
        await grabBudgetData(selection.budgetID, selection.year, selection.month);
      }
    };
    if (!navigator.onLine) {
      if (table.budgets.length && !table.currentBudgetAndMonth.budgetID) setSelectBudget(true);
      await restoreSelection();
      return;
    }

    let timeout: ReturnType<typeof setTimeout> | undefined;
    setLoadingOpen(true);
    try {
      const budgets = await Promise.race([
        fetchAllBudgets(),
        new Promise<null>(resolve => { timeout = setTimeout(() => resolve(null), 6000); }),
      ]);
      if (!active()) return;
      if (!budgets) {
        await restoreSelection();
        return;
      }

      table.setBudgets(budgets);
      writeBudgetCache(scope, 'budgets', budgets);
      const selection = useTableStore.getState().currentBudgetAndMonth;
      if (budgets.length === 0) {
        setCurrentBudget(defaultBudgetPeriod());
        setCreateNewBudget(true);
        return;
      }

      setCreateNewBudget(false);
      if (budgets.length === 1) {
        setCurrentBudget({ ...selection, budgetID: budgets[0].recordID });
      } else if (!budgets.some(budget => budget.recordID === selection.budgetID)) {
        setCurrentBudget({ ...selection, budgetID: undefined });
        setSelectBudget(true);
        return;
      }
      await restoreSelection();
    } catch (error) {
      if (active()) console.warn('Unable to refresh budgets:', error);
    } finally {
      clearTimeout(timeout);
      if (active()) setLoadingOpen(false);
    }

    async function fetchAllBudgets() {
      const [owned, sharedIDs] = await Promise.all([
        supaBudgetsByCreator(userID),
        supaShared(userID),
      ]);
      if (!active() || !owned || !sharedIDs) return null;
      if (!sharedIDs.length) return owned;
      const { data: shared, error } = await supaBudgetsByID(sharedIDs.map(row => row.budgetID));
      if (error || !shared) return null;
      return [...new Map([...owned, ...shared].map(budget => [budget.recordID, budget])).values()];
    }
  }
  return (
    <>
      <ThemeProvider theme={actTheme}>
        <CssBaseline />
        <Box sx={{ minHeight: '100dvh', bgcolor: 'background.default' }}>
          {desktop ? (
            <AppToolbar onAddTransaction={() => setAddNewTransaction(true)} />
          ) : (
            !isPwa && <AppToolbar />
          )}
          <Box sx={desktop ? {
            display: 'grid', gridTemplateColumns: { xs: '176px minmax(0, 1fr)', lg: '208px minmax(0, 1fr)' },
            minHeight: `calc(100dvh - ${desktopToolbarOffset})`, maxWidth: 1920, mx: 'auto',
          } : undefined}>
            {desktop && <DesktopNavigation uncategorized={uncategorized} />}
            <Box
              component="main"
              aria-labelledby={desktop ? 'screen-heading' : undefined}
              sx={desktop
                ? { width: '100%', minWidth: 0, maxWidth: 1560, mx: 'auto', px: { xs: 3, lg: 4 }, py: 3 }
                : { p: 2, mb: 11, pt: 'calc(16px + env(safe-area-inset-top, 0px))', pb: 'calc(16px + 30dvh)' }}
            >
              {desktop && (
                <Box sx={isBudgetPage
                  ? { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' }
                  : { display: 'flex', alignItems: 'baseline', gap: 1.75, mb: 2.5 }}>
                  <Typography id="screen-heading" component="h1" sx={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.035em' }}>
                    {route?.label ?? 'SimpleBudget'}
                  </Typography>
                  {showPeriod && currentBudget.month && currentBudget.year && (
                    <Typography variant="body2" color="text.secondary">{currentBudget.month} {currentBudget.year}</Typography>
                  )}
                </Box>
              )}
              {!desktop && !isPwa && <Toolbar />}
              <Outlet key={accountID} context={accountID} />
            </Box>
          </Box>
          {!desktop && <FloatingTabBar unCategorized={uncategorized} />}
        </Box>
        {!desktop && (matches ? (
          <Fab color="secondary" variant='extended' sx={fabStyle} onClick={() => setAddNewTransaction(true)}>
            <AddIcon /> Add Transaction
          </Fab>
        ) : (
          <Fab
            color='secondary'
            size="medium"
            aria-label="Add transaction"
            sx={{
              position: 'fixed',
              left: '50%',
              transform: 'translateX(-50%)',
              // Straddle the top edge of the floating tab bar, centered.
              bottom: 'calc(48px + env(safe-area-inset-bottom, 0px))',
              zIndex: (theme) => theme.zIndex.appBar + 1,
              boxShadow: 6,
            }}
            onClick={() => setAddNewTransaction(true)}
          >
            <AddIcon />
          </Fab>
        ))}
        <Snackbar open={snackOpen} autoHideDuration={2000} onClose={snackClose} sx={{ mb: desktop ? 0 : 8 }}>
          {/*@ts-ignore*/}
          <Alert onClose={snackClose} severity={snackSev} sx={{ width: '100%' }}>
            {snackText}
          </Alert>
        </Snackbar>
        <Snackbar open={addToHomePU} autoHideDuration={2000} onClose={addToHomeClose} sx={{ mb: 8 }}>
          {/*@ts-ignore*/}
          <Alert onClose={addToHomeClose} severity="info" sx={{ width: '100%' }}>
            "Install this webapp"
          </Alert>
        </Snackbar>
        <AddBudget key={'budget-' + accountID} />
        <AddTransaction key={'add-transaction-' + accountID} />
        <EditTransaction key={'edit-transaction-' + accountID} />
        <Backdrop
          sx={{ color: '#fff', zIndex: (theme) => theme.zIndex.drawer + 200 }}
          open={loadingOpen}
        >
          <CircularProgress color="inherit" />
        </Backdrop>
        <SelectBudget key={'select-budget-' + accountID} />
        <AreYouSure />
        <UpdatePrompt
          open={needRefresh}
          onUpdate={() => { if (pwaUpdateSW) pwaUpdateSW(true); }}
          onDismiss={() => setNeedRefresh(false)}
        />
      </ThemeProvider>
    </>
  );
}
