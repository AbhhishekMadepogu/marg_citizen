import { AppState, AppStateStatus, Platform } from 'react-native';
import { focusManager, QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            // One retry is enough on mobile — the default (3, with backoff)
            // keeps the loading skeleton up for several seconds before an
            // error/retry state can be shown on a flaky connection.
            retry: 1,
            staleTime: 30_000,
        },
        mutations: {
            retry: false,
        },
    },
});

// React Native has no window "focus" event, so feed app foreground/background
// transitions into TanStack's focusManager — stale queries then refetch when
// the citizen returns to the app.
const onAppStateChange = (status: AppStateStatus) => {
    if (Platform.OS !== 'web') {
        focusManager.setFocused(status === 'active');
    }
};

AppState.addEventListener('change', onAppStateChange);
