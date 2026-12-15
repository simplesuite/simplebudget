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
import { useTableStore } from "./store/tableStore";
import { useModalStore } from "./store/modalStore";
import AppToolbar from './components/subcomponents/AppToolbar'
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import type { Session } from '@supabase/supabase-js';
import { trendsQueryClient } from './lib/trendsQueryClient';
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
import { hasSupabaseSession, supabase } from "./lib/supabase";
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
  const setBudgetArray = useTableStore(s => s.setBudgets)
  const setAddNewTransaction = useModalStore(s => s.setAddTransaction)
  const setSelectBudget = useModalStore(s => s.setSelectBudget)
  const needRefresh = usePwaStore(s => s.needRefresh)
  const setNeedRefresh = usePwaStore(s => s.setNeedRefresh)
  const pwaUpdateSW = usePwaStore(s => s.updateSW)
  const setSectionArray = useTableStore(s => s.setSections)
  const setCategoryArray = useTableStore(s => s.setCategories)
  const transactionArray = useTableStore(s => s.transactions)
  const setTransactionArray = useTableStore(s => s.setTransactions)
  const currentBudget = useTableStore(s => s.currentBudgetAndMonth)
  const setCurrentBudget = useTableStore(s => s.setCurrentBudgetAndMonth)
  const setCreateNewBudget = useModalStore(s => s.setAddBudget);
  const currentUserInfo = useGlobalStore(s => s.currentUser)
  const uncategorized = transactionArray.filter(transaction => transaction.categoryID === null).length;
  const loadingOpen = useGlobalStore(s => s.mainLoading)
  const setLoadingOpen = useGlobalStore(s => s.setMainLoading)
  const [addToHomePU, setAddToHomePU] = React.useState(false)
  const [authChecked, setAuthChecked] = React.useState(() => hasSupabaseSession())
  const [isAuthenticated, setIsAuthenticated] = React.useState(() => hasSupabaseSession())

  const [accountID, setAccountID] = React.useState<string>();

  // The Trends cache follows the authenticated session, including account switches.
  React.useEffect(() => {
    if (accountID) return () => {
      trendsQueryClient.removeQueries({ predicate: query => query.queryKey[2] === accountID });
    };
  }, [accountID]);

  // Listen for auth state changes to handle login/logout properly
  React.useEffect(() => {
    const updateAuth = (session: Session | null) => {
      setAccountID(session?.user.id);
      setIsAuthenticated(!!session);
      setAuthChecked(true);
    };
    let active = true;
    let receivedAuthEvent = false;
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!active) return;
      receivedAuthEvent = true;
      updateAuth(session);

      // When a user confirms email and lands here, ensure public.users record exists
      if (session?.user && !currentUserInfo.recordID) {
        await ensureUserRecord();
      }
    });
    // Also check current session on mount
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (active && !receivedAuthEvent) updateAuth(session);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // Initialize offline sync listeners
  React.useEffect(() => {
    const cleanup = initOfflineSync();
    return cleanup;
  }, []);

  // Check for transactions due tomorrow and send a grouped notification (once per day)
  React.useEffect(() => {
    try {
      const cachedTransactions = JSON.parse(localStorage.getItem('cachedTransactions') || '[]');
      if (cachedTransactions.length > 0) {
        checkAndNotify(cachedTransactions);
      }
    } catch (err) {
      console.warn('Notification check failed on mount:', err);
    }

    // Also check when the app regains visibility (covers next-day scenario)
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        try {
          const transactions = JSON.parse(localStorage.getItem('cachedTransactions') || '[]');
          if (transactions.length > 0) checkAndNotify(transactions);
        } catch (err) {
          console.warn('Notification check failed on visibility change:', err);
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  // Re-fetch budget data when coming back online
  React.useEffect(() => {
    const handleOnline = () => {
      supaRefresh();
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  const addToHomeClose = (event?: React.SyntheticEvent | Event, reason?: string) => {
    if (reason === 'clickaway') { return }
    setAddToHomePU(false);
  };

  React.useEffect(() => {
    supaRefresh()
  }, [currentUserInfo.recordID])

  React.useEffect(() => {
    if (currentTheme === 'dark') {
      setTheme(themes.darkTheme)
    } else if (currentTheme === 'light') {
      setTheme(themes.lightTheme)
    }
  }, [currentTheme])

  // Wait for auth check to complete before rendering
  if (!authChecked && !isAuthenticated) {
    return null;
  }

  if (!isAuthenticated && authChecked) { return <Navigate to="/login" /> }

  if (location.pathname === '/') { return <Navigate to="/budget" /> }

  const snackClose = (event?: React.SyntheticEvent | Event, reason?: string) => {
    if (reason === 'clickaway') { return }
    setSnackOpen(false);
  };

  async function grabAllBudgets() {
    if (!currentUserInfo.recordID) return []
    let myBudgets = await supaBudgetsByCreator(currentUserInfo.recordID)
    if (!myBudgets) myBudgets = [];
    let foundBudgets = myBudgets
    let sharedBudgetIDs = await supaShared(currentUserInfo.recordID)
    if (sharedBudgetIDs && sharedBudgetIDs.length > 0) {
      let sharedBudgets = await supaBudgetsByID(sharedBudgetIDs.map(x => x.budgetID))
      //@ts-ignore
      foundBudgets = myBudgets.concat(sharedBudgets.data || [])
    }
    // Cache budgets for offline use
    try {
      localStorage.setItem('cachedBudgets', JSON.stringify(foundBudgets));
    } catch (e) { /* ignore */ }
    return foundBudgets
  }

  async function setBudget(allBudgets: any[] | null) {
    if (allBudgets) {
      if (allBudgets.length > 0) {
        // Close New Budget modal if it was erroneously opened (e.g. race condition)
        if (useModalStore.getState().addBudget) {
          setCreateNewBudget(false)
        }
        await setBudgetArray(allBudgets)
        let resolvedBudget = {
          budgetID: currentBudget.budgetID,
          year: currentBudget.year,
          month: currentBudget.month,
        }
        if (allBudgets.length === 1) {
          resolvedBudget = {
            budgetID: allBudgets[0].recordID,
            year: currentBudget.year,
            month: currentBudget.month,
          }
          await setCurrentBudget(resolvedBudget)
          localStorage.setItem('currentBudget', JSON.stringify(resolvedBudget))
        } else if (allBudgets.length > 1) { //if there's multiple, check if localStorage budget exists in the array
          let posCurrent = localStorage.getItem('currentBudget')
          if (posCurrent !== null) {
            const parsed = JSON.parse(posCurrent || '{}')
            if (allBudgets.find(x => x.recordID === parsed.budgetID)) {
              resolvedBudget = {
                budgetID: parsed.budgetID,
                year: currentBudget.year,
                month: currentBudget.month,
              }
              setCurrentBudget(resolvedBudget)
            } else {
              // Stored budget no longer exists, let user pick
              setSelectBudget(true)
              return
            }
          } //if there's nothing in localstorage, open the selector for the user to choose
          else {
            setSelectBudget(true)
            return
          }
        }
        await grabBudgetData(resolvedBudget.budgetID, resolvedBudget.year, resolvedBudget.month)
      } else if (allBudgets.length === 0) {
        // Only show New Budget if we have a valid user ID (not a stale/empty session query)
        if (!currentUserInfo.recordID) return
        setBudgetArray([])
        setSectionArray([])
        setCategoryArray([])
        setTransactionArray([])
        //@ts-ignore
        setCurrentBudget({})
        setCreateNewBudget(true)
        localStorage.removeItem('currentBudget')
      }
    }
  }

  async function supaRefresh() {
    // If offline, load from cache and skip network calls
    if (!navigator.onLine) {
      loadFromCache();
      return
    }
    setLoadingOpen(true)
    try {
      let allBudgets = await Promise.race([
        grabAllBudgets(),
        new Promise<null>((_, reject) => setTimeout(() => reject(new Error('timeout')), 6000))
      ]);
      // If we got null/undefined back, Supabase had a network error — fall back to cache
      if (allBudgets === null || allBudgets === undefined) {
        loadFromCache();
        return
      }
      await setBudget(allBudgets)
    } catch (err) {
      console.error('supaRefresh failed (possibly offline):', err)
      loadFromCache();
    } finally {
      setLoadingOpen(false)
    }
  }

  function loadFromCache() {
    try {
      const cachedBudgets = JSON.parse(localStorage.getItem('cachedBudgets') || '[]');
      if (cachedBudgets.length > 0) {
        setBudgetArray(cachedBudgets);
      }
      const sections = JSON.parse(localStorage.getItem('cachedSections') || '[]');
      const categories = JSON.parse(localStorage.getItem('cachedCategories') || '[]');
      const transactions = JSON.parse(localStorage.getItem('cachedTransactions') || '[]');
      setSectionArray(sections);
      setCategoryArray(categories);
      setTransactionArray(transactions);
    } catch (e) {
      console.warn('Failed to load cached data:', e);
    }
    setLoadingOpen(false)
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
                : { p: 2, mb: 11, pt: 'calc(16px + env(safe-area-inset-top, 0px))' }}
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
              <Outlet context={accountID} />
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
        <AddBudget />
        <AddTransaction />
        <EditTransaction />
        <Backdrop
          sx={{ color: '#fff', zIndex: (theme) => theme.zIndex.drawer + 200 }}
          open={loadingOpen}
        >
          <CircularProgress color="inherit" />
        </Backdrop>
        <SelectBudget />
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
