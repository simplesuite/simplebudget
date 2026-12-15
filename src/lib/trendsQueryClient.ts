import { QueryClient } from '@tanstack/react-query';

export const trendsQueryClient = new QueryClient({
    defaultOptions: {
        queries: { staleTime: 2 * 60 * 1000, retry: false },
    },
});

export function invalidateTrends(budgetID: string | undefined) {
    const filters = { queryKey: budgetID ? ['trends', budgetID] : ['trends'] };
    // An edit may finish before the first report request does.
    void trendsQueryClient.cancelQueries(filters).then(() => trendsQueryClient.invalidateQueries(filters));
}
