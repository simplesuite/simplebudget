import { useTableStore } from "../../store/tableStore";
import { useGlobalStore } from "../../store/globalStore";
import { supaCategories, supaSections, supaTransactions, supaTransactionsFromCategories } from './api_functions';
import { getBudgetScope, readBudgetCache, writeBudgetCache } from '../../lib/budgetScope';

interface BudgetSnapshot {
    sections: any[];
    categories: any[];
    transactions: any[];
}

let latestRequest: symbol;

export default function useGrabBudgetData() {
    async function grabBudgetData(budgetID: string, year: number, month: string) {
        const scope = getBudgetScope();
        if (!scope || !budgetID) return;

        const request = Symbol();
        latestRequest = request;
        const active = () => {
            const selection = useTableStore.getState().currentBudgetAndMonth;
            return scope === getBudgetScope() && request === latestRequest &&
                selection.budgetID === budgetID && selection.year === year && selection.month === month;
        };
        const cacheKey = 'snapshot:' + JSON.stringify([budgetID, year, month]);
        const previous = readBudgetCache<BudgetSnapshot>(scope, cacheKey);
        if (!active()) return;
        if (previous || !navigator.onLine) {
            useTableStore.setState(previous ?? { sections: [], categories: [], transactions: [] });
        }
        if (!navigator.onLine) return;

        const setLoading = useGlobalStore.getState().setMainLoading;
        setLoading(true);
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
            const snapshot = await Promise.race([
                fetchSnapshot(),
                new Promise<never>((_, reject) => {
                    timer = setTimeout(() => reject(new Error('Budget request timed out')), 6000);
                }),
            ]);
            if (!snapshot || !active()) return;
            useTableStore.setState(snapshot);
            writeBudgetCache(scope, cacheKey, snapshot);
        } catch (error) {
            if (active()) console.warn('Unable to refresh budget data:', error);
        } finally {
            clearTimeout(timer);
            if (request === latestRequest && scope === getBudgetScope()) setLoading(false);
        }

        async function fetchSnapshot(): Promise<BudgetSnapshot | undefined> {
            const sections = await supaSections(budgetID, month, year);
            if (!sections || !active()) return;
            if (!sections.length) return { sections, categories: [], transactions: [] };

            const categories = await supaCategories(sections.map(section => section.recordID));
            if (!categories || !active()) return;
            if (!categories.length) return { sections, categories, transactions: [] };

            const [uncategorized, categorized] = await Promise.all([
                supaTransactions(budgetID),
                supaTransactionsFromCategories(categories.map(category => category.recordID)),
            ]);
            if (!uncategorized || !categorized) return;
            return { sections, categories, transactions: [...categorized, ...uncategorized] };
        }
    }

    return { grabBudgetData };
}
