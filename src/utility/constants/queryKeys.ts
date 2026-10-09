// All TanStack Query keys in one place, so invalidation (e.g. after a report
// is submitted) can't drift out of sync with the query that reads the data.
export const queryKeys = {
    me: ['auth', 'me'] as const,
    categories: ['categories'] as const,
    myReports: ['issues', 'my-reports'] as const,
};
