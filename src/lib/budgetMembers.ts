export interface BudgetMember {
    recordID: string;
    fullName: string | null;
}

export const UNKNOWN_CREATOR = 'unknown';

/** Owner first, then shared users, without duplicates or empty IDs. */
export function memberIDs(ownerID: string | null | undefined, sharedToIDs: readonly (string | null | undefined)[]): string[] {
    return [...new Set([ownerID, ...sharedToIDs].filter((id): id is string => Boolean(id)))];
}

/** Text for the "added by" tooltip, label and edit dialog. */
export function addedByLabel(
    creatorID: string | null | undefined,
    currentUserID: string | undefined,
    members: ReadonlyMap<string, BudgetMember>,
): string {
    if (!creatorID) return 'Added by: unknown';
    if (creatorID === currentUserID) return 'Added by you';
    const name = members.get(creatorID)?.fullName?.trim();
    return name ? `Added by ${name}` : 'Added by: unknown user';
}

/** Filter key for a transaction: its creator ID, or UNKNOWN_CREATOR when none was recorded. */
export function creatorKey(creatorID: string | null | undefined): string {
    return creatorID || UNKNOWN_CREATOR;
}
