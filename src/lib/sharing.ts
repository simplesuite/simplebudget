import { supabase } from './supabase';

/**
 * Searches public.users by name or email (case-insensitive, partial match).
 * Returns up to 10 matching users excluding the current user.
 */
export async function searchUsers(
    query: string,
    currentUserID: string
): Promise<{ recordID: string; fullName: string; email: string }[]> {
    const trimmed = query.trim();
    if (trimmed.length < 2 || trimmed.length > 254 || trimmed.includes('*')) return [];

    const pattern = '%' + trimmed.replace(/[\\%_]/g, '\\$&') + '%';
    const results = await Promise.all(['fullName', 'email'].map(column => supabase
        .from('users')
        .select('recordID, fullName, email')
        .neq('recordID', currentUserID)
        .ilike(column, pattern)
        .limit(10)));

    const users = new Map<string, { recordID: string; fullName: string; email: string }>();
    for (const { data } of results) {
        for (const user of data ?? []) {
            users.set(user.recordID, {
                recordID: user.recordID,
                fullName: user.fullName || '',
                email: user.email || '',
            });
        }
    }
    return [...users.values()].slice(0, 10);
}

/**
 * Returns users the current user has previously shared budgets with.
 * Fetches distinct sharedToIDs from the 'shared' table and resolves user details.
 */
export async function getRecentlySharedWithUsers(
    currentUserID: string
): Promise<{ recordID: string; fullName: string; email: string }[]> {
    // The 'shared' table uses budgetID which is owned by the current user
    // We need to find all budgets owned by this user, then get shared records
    const { data: budgets } = await supabase
        .from('budgets')
        .select('recordID')
        .eq('creatorID', currentUserID);

    if (!budgets || budgets.length === 0) return [];

    const budgetIDs = budgets.map((b) => b.recordID);
    const { data: shareRecords } = await supabase
        .from('shared')
        .select('sharedToID')
        .in('budgetID', budgetIDs);

    if (!shareRecords || shareRecords.length === 0) return [];

    const ids = new Set<string>();
    shareRecords.forEach((s) => ids.add(s.sharedToID));

    const { data: users, error } = await supabase
        .from('users')
        .select('recordID, fullName, email')
        .in('recordID', Array.from(ids));

    if (error || !users) return [];

    return users.map((u) => ({
        recordID: u.recordID,
        fullName: u.fullName || '',
        email: u.email || '',
    }));
}
