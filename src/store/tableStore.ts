import { create } from "zustand";
import dayjs from "dayjs";

import { getBudgetScope, readBudgetCache, writeBudgetCache } from "../lib/budgetScope";

export const defaultBudgetPeriod = () => ({
    budgetID: undefined,
    year: dayjs().year(),
    month: dayjs().format('MMMM'),
});

interface TableState {
    shared: any;
    setShared: (val: any) => void;
    budgets: any[];
    setBudgets: (val: any[] | ((prev: any[]) => any[])) => void;
    currentBudgetAndMonth: any;
    setCurrentBudgetAndMonth: (val: any) => void;
    transactions: any[];
    setTransactions: (val: any[] | ((prev: any[]) => any[])) => void;
    categories: any[];
    setCategories: (val: any[] | ((prev: any[]) => any[])) => void;
    sections: any[];
    setSections: (val: any[] | ((prev: any[]) => any[])) => void;
}

export const useTableStore = create<TableState>((set) => ({
    shared: null,
    setShared: (val) => set({ shared: val }),
    budgets: [],
    setBudgets: (val) => set((state) => ({
        budgets: typeof val === 'function' ? val(state.budgets) : val,
    })),
    currentBudgetAndMonth: defaultBudgetPeriod(),
    setCurrentBudgetAndMonth: (val) => {
        writeBudgetCache(getBudgetScope(), 'selection', val);
        set(({ currentBudgetAndMonth }) => {
            const changed = currentBudgetAndMonth.budgetID !== val.budgetID ||
                currentBudgetAndMonth.year !== val.year || currentBudgetAndMonth.month !== val.month;
            return {
                currentBudgetAndMonth: val,
                ...(changed ? { sections: [], categories: [], transactions: [] } : {}),
            };
        });
    },
    transactions: [],
    setTransactions: (val) => set((state) => {
        const transactions = typeof val === 'function' ? val(state.transactions) : val;
        const { budgetID } = state.currentBudgetAndMonth;
        if (budgetID) {
            writeBudgetCache(getBudgetScope(), 'uncategorized:' + budgetID,
                transactions.filter(row => row.categoryID === null && row.budgetID === budgetID));
        }
        return { transactions };
    }),
    categories: [],
    setCategories: (val) => set((state) => ({
        categories: typeof val === 'function' ? val(state.categories) : val,
    })),
    sections: [],
    setSections: (val) => set((state) => ({
        sections: typeof val === 'function' ? val(state.sections) : val,
    })),
}));

// Mounted components can retain their actions across an await. Bind the actions
// to the scope that rendered them so an old response cannot update a new session.
export function resetBudgetTable() {
    const scope = getBudgetScope();
    const initial = useTableStore.getInitialState();
    function forScope<T>(action: (value: T) => void) {
        return (value: T) => {
            if (scope && scope === getBudgetScope()) action(value);
        };
    }
    useTableStore.setState({
        shared: null,
        currentBudgetAndMonth: readBudgetCache(scope, 'selection') ?? defaultBudgetPeriod(),
        budgets: readBudgetCache(scope, 'budgets') ?? [],
        sections: [],
        categories: [],
        transactions: [],
        setShared: forScope(initial.setShared),
        setCurrentBudgetAndMonth: forScope(initial.setCurrentBudgetAndMonth),
        setBudgets: forScope(initial.setBudgets),
        setSections: forScope(initial.setSections),
        setCategories: forScope(initial.setCategories),
        setTransactions: forScope(initial.setTransactions),
    });
}
