import { invalidateTrends } from '../../lib/trendsQueryClient';
import { useGlobalStore } from "../../store/globalStore";
import { useModalStore } from "../../store/modalStore";
import { useTableStore } from "../../store/tableStore";
import { supabase } from "../../lib/supabase";
import { ensureSession } from "./ensureSession";
import { withNetworkTimeout } from "../../lib/networkUtils";
import GlobalJS from "./GlobalJS";

const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
});

export default function useCategoryActions() {
    const categoryArray = useTableStore(s => s.categories);
    const setCategoryArray = useTableStore(s => s.setCategories);
    const transactionsArray = useTableStore(s => s.transactions);
    const setTransactionsArray = useTableStore(s => s.setTransactions);
    const sectionsArray = useTableStore(s => s.sections);
    const currentCategoryID = useModalStore(s => s.currentCategory);
    const setLoadingOpen = useGlobalStore(s => s.setMainLoading);
    const setSnackText = useGlobalStore(s => s.setSnackBarText);
    const setSnackSev = useGlobalStore(s => s.setSnackBarSeverity);
    const setSnackOpen = useGlobalStore(s => s.setSnackBarOpen);
    const setAreYouSureOpen = useModalStore(s => s.setAreYouSure);
    const setCheckTitle = useGlobalStore(s => s.setAreYouSureTitle);
    const setCheckDetails = useGlobalStore(s => s.setAreYouSureDetails);
    const { grabCategorySum } = GlobalJS();

    const currentCategory = categoryArray.find(c => c.recordID === currentCategoryID);
    const currentSection = sectionsArray.find(s => s.recordID === currentCategory?.sectionID);
    const currentSectionType = currentSection?.sectionType;

    // --- Preview values so the UI can explain what each action will do ---

    // Balance: planned amount becomes the absolute tracked total for this category.
    const balanceTarget = Math.round(Math.abs(grabCategorySum(currentCategoryID)) * 100) / 100;

    // Allocate: planned amount becomes the leftover unbudgeted income.
    const allocateTarget = (() => {
        const totalIncome = categoryArray
            .filter(c => sectionsArray.find(s => s.recordID === c.sectionID)?.sectionType === 'income')
            .reduce((acc, c) => acc + Number(c.amount), 0);
        let remaining: number;
        if (currentSectionType === 'income') {
            const otherIncome = categoryArray
                .filter(c => sectionsArray.find(s => s.recordID === c.sectionID)?.sectionType === 'income')
                .filter(c => c.recordID !== currentCategoryID)
                .reduce((acc, c) => acc + Number(c.amount), 0);
            remaining = totalIncome - otherIncome;
        } else {
            const totalExpense = categoryArray
                .filter(c => sectionsArray.find(s => s.recordID === c.sectionID)?.sectionType === 'expense')
                .filter(c => c.recordID !== currentCategoryID)
                .reduce((acc, c) => acc + Number(c.amount), 0);
            remaining = totalIncome - totalExpense;
        }
        return Math.round(Math.max(remaining, 0) * 100) / 100;
    })();

    async function balanceCategory(): Promise<string | null> {
        const categorySum = grabCategorySum(currentCategoryID);
        setLoadingOpen(true);
        try {
            await withNetworkTimeout(ensureSession());
            const { error } = await withNetworkTimeout(
                Promise.resolve(supabase.from('categories').update({ amount: Math.abs(categorySum) }).eq('recordID', currentCategoryID))
            ) as { error: any };
            if (error) {
                setLoadingOpen(false);
                return error.message;
            }
            setCategoryArray(categoryArray.map(obj =>
                obj.recordID === currentCategoryID
                    ? { ...obj, amount: Number(Math.abs(categorySum)) }
                    : obj
            ));
            invalidateTrends(useTableStore.getState().currentBudgetAndMonth.budgetID);
            setLoadingOpen(false);
            setSnackSev('success');
            setSnackText('Category Balanced!');
            setSnackOpen(true);
            return null;
        } catch (err: any) {
            setLoadingOpen(false);
            return err.message || 'Network error — try again when online';
        }
    }

    async function allocateRestOfBudget(): Promise<string | null> {
        const remaining = allocateTarget;

        setLoadingOpen(true);
        try {
            await withNetworkTimeout(ensureSession());
            const { error } = await withNetworkTimeout(
                Promise.resolve(supabase.from('categories').update({ amount: remaining }).eq('recordID', currentCategoryID))
            ) as { error: any };
            if (error) {
                setLoadingOpen(false);
                return error.message;
            }
            setCategoryArray(categoryArray.map(obj =>
                obj.recordID === currentCategoryID
                    ? { ...obj, amount: remaining }
                    : obj
            ));
            invalidateTrends(useTableStore.getState().currentBudgetAndMonth.budgetID);
            setLoadingOpen(false);
            setSnackSev('success');
            setSnackText('Allocated ' + formatter.format(remaining) + ' to this category');
            setSnackOpen(true);
            return null;
        } catch (err: any) {
            setLoadingOpen(false);
            return err.message || 'Network error — try again when online';
        }
    }

    function promptDeleteCategory() {
        setCheckTitle('Are you sure you want to delete this category?');
        setCheckDetails('WARNING: This will delete all transactions assigned to this category as well.');
        setAreYouSureOpen(true);
    }

    async function deleteCategory(): Promise<string | null> {
        setLoadingOpen(true);
        try {
            await withNetworkTimeout(ensureSession());
            await withNetworkTimeout(
                Promise.resolve(supabase.from('transactions').delete().eq('categoryID', currentCategoryID))
            );
            const { error } = await withNetworkTimeout(
                Promise.resolve(supabase.from('categories').delete().eq('recordID', currentCategoryID))
            ) as { error: any };
            if (error) {
                setLoadingOpen(false);
                return error.message;
            }
            setCategoryArray(categoryArray.filter(el => el.recordID !== currentCategoryID));
            setTransactionsArray(transactionsArray.filter(el => el.categoryID !== currentCategoryID));
            setLoadingOpen(false);
            setSnackSev('success');
            setSnackText('Category deleted');
            setSnackOpen(true);
            return null;
        } catch (err: any) {
            setLoadingOpen(false);
            return err.message || 'Network error — try again when online';
        } finally {
            invalidateTrends(currentSection?.budgetID);
        }
    }

    async function updateCategory(name: string, amount: number, categoryNote?: string): Promise<string | null> {
        setLoadingOpen(true);
        try {
            await withNetworkTimeout(ensureSession());
            const updatePayload: any = {
                categoryName: name,
                amount: amount === null || (amount as any) === '' ? 0 : amount,
            };
            if (categoryNote !== undefined) {
                updatePayload.categoryNote = categoryNote;
            }
            const { error } = await withNetworkTimeout(
                Promise.resolve(supabase.from('categories').update(updatePayload).eq('recordID', currentCategoryID))
            ) as { error: any };
            if (error) {
                setLoadingOpen(false);
                return error.message;
            }
            setCategoryArray(categoryArray.map(obj =>
                obj.recordID === currentCategoryID
                    ? { ...obj, categoryName: name, amount: Number(amount), ...(categoryNote !== undefined && { categoryNote }) }
                    : obj
            ));
            invalidateTrends(currentSection?.budgetID);
            setLoadingOpen(false);
            setSnackSev('success');
            setSnackText('Category updated!');
            setSnackOpen(true);
            return null;
        } catch (err: any) {
            setLoadingOpen(false);
            return err.message || 'Network error — try again when online';
        }
    }

    return {
        balanceCategory,
        allocateRestOfBudget,
        promptDeleteCategory,
        deleteCategory,
        updateCategory,
        currentCategory,
        currentSection,
        currentSectionType,
        balanceTarget,
        allocateTarget,
    };
}
