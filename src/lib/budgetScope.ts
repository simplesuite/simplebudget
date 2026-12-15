export interface BudgetScope {
    backend: string;
    accountID: string;
    storageKey: string;
}

let currentScope: BudgetScope | undefined;

export function removeLegacyBudgetCache() {
    // These snapshots can be fetched again. The legacy IndexedDB queue is left
    // intact because it may contain unsynced transactions without backend IDs.
    try {
        for (const key of ['currentBudget', 'cachedBudgets', 'cachedSections', 'cachedCategories', 'cachedTransactions', 'fullName']) {
            localStorage.removeItem(key);
        }
    } catch {
        // Browser storage may be disabled.
    }
}

export function getBudgetScope() {
    return currentScope;
}

export function setBudgetScope(backend: string, accountID?: string): boolean {
    if (currentScope?.backend === backend && currentScope.accountID === accountID) return false;
    if (!currentScope && !accountID) return false;
    currentScope = accountID ? {
        backend,
        accountID,
        storageKey: 'simplebudget:' + JSON.stringify([backend, accountID]),
    } : undefined;
    return true;
}

export function readBudgetCache<T>(scope: BudgetScope | undefined, key: string): T | undefined {
    if (!scope || scope !== currentScope) return;
    try {
        return JSON.parse(localStorage.getItem(scope.storageKey + ':' + key) ?? 'null') ?? undefined;
    } catch {
        return undefined;
    }
}

export function writeBudgetCache(scope: BudgetScope | undefined, key: string, value: unknown) {
    if (!scope || scope !== currentScope) return;
    try {
        localStorage.setItem(scope.storageKey + ':' + key, JSON.stringify(value));
    } catch {
        // A full or disabled browser cache must not interrupt cloud use.
    }
}
