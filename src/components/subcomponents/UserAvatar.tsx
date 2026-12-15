import Avatar, { type AvatarProps } from '@mui/material/Avatar';

type UserAvatarProps = Pick<AvatarProps, 'sx'> & {
    user: { recordID: string; fullName: string | null };
};

export default function UserAvatar({ user, sx = [] }: UserAvatarProps) {
    const names = user.fullName?.trim().split(/\s+/) ?? [];
    const initials = [names[0]?.[0], names.length > 1 ? names.at(-1)?.[0] : ''].join('').toUpperCase();

    return (
        <Avatar
            alt=""
            src={user.recordID ? `https://api.dicebear.com/9.x/shapes/svg?seed=${encodeURIComponent(user.recordID)}` : undefined}
            sx={[
                { bgcolor: 'primary.main', color: 'primary.contrastText', fontWeight: 700 },
                ...(Array.isArray(sx) ? sx : [sx]),
            ]}
        >
            {initials || '?'}
        </Avatar>
    );
}
