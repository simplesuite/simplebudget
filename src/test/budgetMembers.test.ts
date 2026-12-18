import { describe, it, expect } from 'vitest';
import { addedByLabel, creatorKey, memberIDs, UNKNOWN_CREATOR } from '../lib/budgetMembers';

const members = new Map([['a', { recordID: 'a', fullName: 'Jane Doe' }], ['b', { recordID: 'b', fullName: null }]]);

describe('budget members', () => {
    it('lists the owner first without duplicates or empty IDs', () => {
        expect(memberIDs('o', ['x', 'o', null, 'x'])).toEqual(['o', 'x']);
        expect(memberIDs(undefined, [])).toEqual([]);
    });

    it('labels who added a transaction', () => {
        expect(addedByLabel('me', 'me', members)).toBe('Added by you');
        expect(addedByLabel('a', 'me', members)).toBe('Added by Jane Doe');
        expect(addedByLabel('b', 'me', members)).toBe('Added by: unknown user');
        expect(addedByLabel('zzz', 'me', members)).toBe('Added by: unknown user');
        expect(addedByLabel(null, 'me', members)).toBe('Added by: unknown');
    });

    it('groups missing creators under one filter key', () => {
        expect(creatorKey(null)).toBe(UNKNOWN_CREATOR);
        expect(creatorKey('a')).toBe('a');
    });
});
