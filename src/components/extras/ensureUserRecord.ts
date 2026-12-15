import { supabase } from "../../lib/supabase";
import { getBudgetScope } from "../../lib/budgetScope";
import { useGlobalStore } from "../../store/globalStore";

/**
 * Ensures the public.users record exists for the current authenticated user.
 * If the record doesn't exist (e.g. user confirmed email but never went through login),
 * it creates one. Also populates the global store if needed.
 * 
 * Returns true if the user record is confirmed to exist, false otherwise.
 */
export async function ensureUserRecord(): Promise<boolean> {
    const scope = getBudgetScope();
    if (!scope) return false;
    const { setCurrentUser } = useGlobalStore.getState();

    // Get the current session
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user.id !== scope.accountID || scope !== getBudgetScope()) return false;

    const userId = session.user.id;
    const fullName = session.user.user_metadata?.full_name || '';

    // Check if public.users record exists
    const { data: existingUser, error: lookupError } = await supabase
        .from('users')
        .select('fullName,userType')
        .setHeader('Authorization', 'Bearer ' + session.access_token)
        .eq('recordID', userId)
        .maybeSingle();

    if (lookupError || scope !== getBudgetScope()) return false;

    if (existingUser) {
        setCurrentUser({
            recordID: userId,
            fullName: existingUser.fullName,
            userType: existingUser.userType,
        });
        return true;
    }

    // Create the record
    const userEmail = session.user.email || '';
    const { error } = await supabase
        .from('users')
        .insert({
            recordID: userId,
            fullName: fullName,
            userType: 'free',
            email: userEmail,
        })
        .setHeader('Authorization', 'Bearer ' + session.access_token);

    if (error) {
        console.error('ensureUserRecord: failed to create public.users record:', error.message);
        return false;
    }

    if (scope !== getBudgetScope()) return false;
    setCurrentUser({
        recordID: userId,
        fullName: fullName,
        userType: 'free',
    });
    return true;
}
