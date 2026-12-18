import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { memberIDs, type BudgetMember } from '../../lib/budgetMembers';
import { useTableStore } from '../../store/tableStore';
import { ensureSession } from './ensureSession';

const CACHE_MS = 60_000;
// Several lists mount at once, so share one lookup per budget instead of one each.
const lookups = new Map<string, { at: number; promise: Promise<BudgetMember[]> }>();

/** Drop cached members, e.g. after the budget is shared with or unshared from someone. */
export function invalidateBudgetMembers() {
    lookups.clear();
}

async function fetchMembers(budgetID: string, ownerID: string): Promise<BudgetMember[]> {
    await ensureSession();
    const { data: shared, error } = await supabase.from('shared').select('sharedToID').eq('budgetID', budgetID);
    if (error) throw error;
    const ids = memberIDs(ownerID, (shared ?? []).map((row: any) => row.sharedToID));
    const { data: users, error: usersError } = await supabase
        .from('users').select('recordID, fullName').in('recordID', ids);
    if (usersError) throw usersError;
    const names = new Map((users ?? []).map((u: any) => [u.recordID, u.fullName as string | null]));
    return ids.map(recordID => ({ recordID, fullName: names.get(recordID) ?? null }));
}

function loadMembers(budgetID: string, ownerID: string) {
    const key = `${budgetID}:${ownerID}`;
    const cached = lookups.get(key);
    if (cached && Date.now() - cached.at < CACHE_MS) return cached.promise;
    const promise = fetchMembers(budgetID, ownerID);
    lookups.set(key, { at: Date.now(), promise });
    promise.catch(() => { if (lookups.get(key)?.promise === promise) lookups.delete(key); });
    return promise;
}

/**
 * Members of the current budget (owner plus shared users) with their names.
 * `multiMember` is false until the lookup succeeds, so a solo budget, an
 * offline load or a failed request all leave the UI unchanged.
 */
export function useBudgetMembers() {
    const budgetID: string | undefined = useTableStore(s => s.currentBudgetAndMonth.budgetID);
    const ownerID: string | undefined = useTableStore(s => s.budgets.find(b => b.recordID === budgetID)?.creatorID);
    const [loaded, setLoaded] = useState<{ budgetID: string; members: BudgetMember[] } | null>(null);

    useEffect(() => {
        if (!budgetID || !ownerID) return;
        let cancelled = false;
        loadMembers(budgetID, ownerID)
            .then(members => { if (!cancelled) setLoaded({ budgetID, members }); })
            .catch(err => console.error('useBudgetMembers:', err));
        return () => { cancelled = true; };
    }, [budgetID, ownerID]);

    const members = useMemo(() => loaded && loaded.budgetID === budgetID ? loaded.members : [], [loaded, budgetID]);
    const byID = useMemo(() => new Map(members.map(m => [m.recordID, m])), [members]);
    return { members, byID, multiMember: members.length > 1 };
}
