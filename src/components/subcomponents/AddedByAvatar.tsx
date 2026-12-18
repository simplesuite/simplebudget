import Box from '@mui/material/Box';
import Tooltip from '@mui/material/Tooltip';
import UserAvatar from './UserAvatar';
import { addedByLabel, type BudgetMember } from '../../lib/budgetMembers';

export default function AddedByAvatar({ creatorID, currentUserID, members, size = 24 }: {
    creatorID: string | null | undefined;
    currentUserID: string | undefined;
    members: ReadonlyMap<string, BudgetMember>;
    size?: number;
}) {
    const label = addedByLabel(creatorID, currentUserID, members);
    const known = creatorID ? members.get(creatorID) : undefined;
    return (
        <Tooltip title={label} arrow>
            <Box component="span" role="img" aria-label={label} tabIndex={0}
                sx={{ display: 'inline-flex', borderRadius: '50%', '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' } }}>
                <UserAvatar
                    user={{ recordID: known ? creatorID! : '', fullName: known?.fullName ?? null }}
                    sx={{ width: size, height: size, fontSize: size * 0.45, ...(known ? {} : { bgcolor: 'action.disabledBackground', color: 'text.secondary' }) }}
                />
            </Box>
        </Tooltip>
    );
}
