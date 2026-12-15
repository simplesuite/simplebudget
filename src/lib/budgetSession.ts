import { resetBudgetTable } from '../store/tableStore';
import { useGlobalStore } from '../store/globalStore';
import { useOfflineStore } from '../store/offlineStore';
import { useModalStore } from '../store/modalStore';
import { setBudgetScope } from './budgetScope';
import { trendsQueryClient } from './trendsQueryClient';

export function updateBudgetSession(backend: string, accountID?: string) {
    if (!setBudgetScope(backend, accountID)) return;
    trendsQueryClient.clear();
    useGlobalStore.setState({
        currentUser: { recordID: accountID ?? '', fullName: null, userType: 'free' },
        snackBarOpen: false,
        mainLoading: false,
    });
    useModalStore.setState(useModalStore.getInitialState());
    useOfflineStore.setState(useOfflineStore.getInitialState());
    resetBudgetTable();
}
