import AsyncStorage from '@react-native-async-storage/async-storage';
import FastImage from '@d11/react-native-fast-image';
import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { useIsFetching, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL } from '../utility/constants/apiConfig';
import { queryKeys } from '../utility/constants/queryKeys';
import { extractErrorMessage } from '../utility/api';

// Refresh this many ms before the access token's JWT `exp` claim so a
// request never races an about-to-expire token. React Native doesn't
// reliably provide a global atob/Buffer, so the base64url payload segment
// is decoded by hand rather than pulling in a JWT library for one field.
const REFRESH_MARGIN_MS = 60_000;
const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

const decodeJwtExpiryMs = (token: string): number | null => {
    const payload = token.split('.')[1];
    if (!payload) {
        return null;
    }
    try {
        const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
        let bitBuffer = 0;
        let bitCount = 0;
        let decoded = '';
        for (const char of normalized) {
            const value = BASE64_CHARS.indexOf(char);
            if (value === -1) {
                continue;
            }
            // eslint-disable-next-line no-bitwise
            bitBuffer = (bitBuffer << 6) | value;
            bitCount += 6;
            if (bitCount >= 8) {
                bitCount -= 8;
                // eslint-disable-next-line no-bitwise
                decoded += String.fromCharCode((bitBuffer >> bitCount) & 0xff);
            }
        }
        const { exp } = JSON.parse(decoded) as { exp?: number };
        return typeof exp === 'number' ? exp * 1000 : null;
    } catch {
        return null;
    }
};

export type MobileCurrentUser = {
    id: string;
    phone: string;
    role: string;
    fullName: string | null;
};

type LoginResult = {
    message: string;
    accessToken: string;
    refreshToken: string;
};

type RefreshResult = {
    message: string;
    accessToken: string;
    refreshToken: string;
};

type AuthContextValue = {
    isBootstrapping: boolean;
    isRequestingOtp: boolean;
    isLoggingIn: boolean;
    isFetchingUser: boolean;
    isRefreshingToken: boolean;
    accessToken: string | null;
    refreshToken: string | null;
    user: MobileCurrentUser | null;
    isAuthenticated: boolean;
    requestOtp: (phone: string) => Promise<string>;
    login: (phone: string, otp: string) => Promise<LoginResult>;
    getMe: (token?: string) => Promise<MobileCurrentUser>;
    refreshAccessToken: (token?: string) => Promise<RefreshResult>;
    authFetch: (input: string, init?: RequestInit) => Promise<Response>;
    logout: () => Promise<void>;
};
const login_type = "CITIZEN"
const ACCESS_TOKEN_KEY = 'marg_access_token';
const REFRESH_TOKEN_KEY = 'marg_refresh_token';

// Thrown by refreshSessionApi when the backend rejects the refresh token
// itself, so the caller can tell "session is dead, log out" apart from a
// transient network/server failure.
class SessionExpiredError extends Error {}

type TokenPairResponse = { message: string; access_token: string; refresh_token: string };

const requestOtpApi = async (phone: string): Promise<string> => {
    const response = await fetch(`${API_BASE_URL}/auth/mobile/otp-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, login_type }),
    });
    if (!response.ok) {
        throw new Error(await extractErrorMessage(response, 'Failed to send OTP.'));
    }
    const data: { message: string } = await response.json();
    return data.message;
};

const loginApi = async ({ phone, otp }: { phone: string; otp: string }): Promise<TokenPairResponse> => {
    const response = await fetch(`${API_BASE_URL}/auth/mobile/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, otp, login_type }),
    });
    if (!response.ok) {
        throw new Error(await extractErrorMessage(response, 'Invalid or expired OTP.'));
    }
    return response.json();
};

const refreshSessionApi = async (refreshToken: string): Promise<TokenPairResponse> => {
    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!response.ok) {
        const message = await extractErrorMessage(response, 'Failed to refresh session.');
        throw response.status === 401 ? new SessionExpiredError(message) : new Error(message);
    }
    return response.json();
};

const fetchMeApi = async (token: string): Promise<MobileCurrentUser> => {
    const response = await fetch(`${API_BASE_URL}/auth/mobile/me`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
        throw new Error(await extractErrorMessage(response, 'Failed to load your profile.'));
    }
    const data: { id: string; phone: string; role: string; full_name: string | null } =
        await response.json();
    return {
        id: data.id,
        phone: data.phone,
        role: data.role,
        fullName: data.full_name,
    };
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const queryClient = useQueryClient();
    const [isBootstrapping, setIsBootstrapping] = useState(true);
    const [accessToken, setAccessToken] = useState<string | null>(null);
    const [refreshToken, setRefreshToken] = useState<string | null>(null);
    // In-flight refresh call, shared by concurrent callers (the proactive
    // timer below and authFetch's reactive retry can otherwise both fire at
    // once — since the backend rotates the refresh token, a second call
    // would be rejected with 401 and trigger a spurious auto-logout).
    const refreshPromiseRef = useRef<Promise<RefreshResult> | null>(null);
    const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // The current user lives in the query cache. It's only enabled once a
    // token is set; bootstrap/login seed it via getMe() first,
    // and staleTime: Infinity keeps this observer from refetching on top.
    const { data: user = null } = useQuery({
        queryKey: queryKeys.me,
        queryFn: () => fetchMeApi(accessToken as string),
        enabled: Boolean(accessToken),
        staleTime: Infinity,
    });
    const isFetchingUser = useIsFetching({ queryKey: queryKeys.me }) > 0;

    const otpMutation = useMutation({ mutationFn: requestOtpApi });
    const refreshMutation = useMutation({ mutationFn: refreshSessionApi });

    const requestOtp = otpMutation.mutateAsync;

    // Explicit token lets bootstrap/login load the profile before the token
    // is committed to state (so isAuthenticated flips only once both exist).
    const getMe = useCallback(
        (token?: string): Promise<MobileCurrentUser> => {
            const authToken = token ?? accessToken;
            if (!authToken) {
                return Promise.reject(new Error('Not authenticated.'));
            }
            return queryClient.query({
                queryKey: queryKeys.me,
                queryFn: () => fetchMeApi(authToken),
                staleTime: 0,
            });
        },
        [accessToken, queryClient],
    );

    const logout = useCallback(async () => {
        await AsyncStorage.removeMany([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY]);
        setAccessToken(null);
        setRefreshToken(null);
        // Drop every cached response (profile, my-reports, …) so a different
        // citizen logging in on this device never sees the previous one's data.
        queryClient.clear();
        // Same for issue photos cached by FastImage (memory + disk).
        await Promise.all([FastImage.clearMemoryCache(), FastImage.clearDiskCache()]).catch(
            () => {},
        );
    }, [queryClient]);

    // Rotates the refresh token and issues a new access token. A 401 means
    // the refresh token itself is missing/invalid/expired, so the session
    // can't be salvaged — this is the one place that auto-logs-out, since
    // it's the only signal that actually proves the session is dead (a
    // merely-expired access token is recoverable via this same call).
    const { mutateAsync: refreshSession } = refreshMutation;
    const refreshAccessToken = useCallback(
        (token?: string): Promise<RefreshResult> => {
            if (refreshPromiseRef.current) {
                return refreshPromiseRef.current;
            }

            const run = async (): Promise<RefreshResult> => {
                const currentRefreshToken = token ?? refreshToken;
                if (!currentRefreshToken) {
                    throw new Error('Not authenticated.');
                }
                let data: TokenPairResponse;
                try {
                    data = await refreshSession(currentRefreshToken);
                } catch (error) {
                    if (error instanceof SessionExpiredError) {
                        await logout();
                    }
                    throw error;
                }
                await AsyncStorage.setMany({
                    [ACCESS_TOKEN_KEY]: data.access_token,
                    [REFRESH_TOKEN_KEY]: data.refresh_token,
                });
                setAccessToken(data.access_token);
                setRefreshToken(data.refresh_token);
                return {
                    message: data.message,
                    accessToken: data.access_token,
                    refreshToken: data.refresh_token,
                };
            };

            const promise = run().finally(() => {
                refreshPromiseRef.current = null;
            });
            refreshPromiseRef.current = promise;
            return promise;
        },
        [refreshToken, refreshSession, logout],
    );

    // Attaches the current access token and, on a 401, refreshes once and
    // retries the request with the new token — so callers (useIssue, etc.)
    // don't each need to handle expiry themselves. If refreshing fails,
    // refreshAccessToken() has already logged out; the original 401 is
    // returned so the caller's existing error handling still applies.
    const authFetch = useCallback(
        async (input: string, init: RequestInit = {}): Promise<Response> => {
            const withAuth = (token: string | null): RequestInit => ({
                ...init,
                headers: {
                    ...(init.headers as Record<string, string> | undefined),
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                },
            });

            const response = await fetch(input, withAuth(accessToken));
            if (response.status !== 401 || !refreshToken) {
                return response;
            }

            try {
                const refreshed = await refreshAccessToken();
                return await fetch(input, withAuth(refreshed.accessToken));
            } catch {
                return response;
            }
        },
        [accessToken, refreshToken, refreshAccessToken],
    );

    // The profile fetch is part of the mutation so isPending (the
    // "Verifying…" state) covers the whole flow, and tokens are only
    // persisted once the profile has loaded — a failure leaves nothing
    // half-logged-in in storage.
    const loginMutation = useMutation({
        mutationFn: async ({ phone, otp }: { phone: string; otp: string }): Promise<LoginResult> => {
            const data = await loginApi({ phone, otp });
            await getMe(data.access_token);
            await AsyncStorage.setMany({
                [ACCESS_TOKEN_KEY]: data.access_token,
                [REFRESH_TOKEN_KEY]: data.refresh_token,
            });
            setAccessToken(data.access_token);
            setRefreshToken(data.refresh_token);
            return {
                message: data.message,
                accessToken: data.access_token,
                refreshToken: data.refresh_token,
            };
        },
    });

    const { mutateAsync: loginWithOtp } = loginMutation;
    const login = useCallback(
        (phone: string, otp: string) => loginWithOtp({ phone, otp }),
        [loginWithOtp],
    );

    useEffect(() => {
        (async () => {
            const stored = await AsyncStorage.getMany([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY]);
            const storedAccessToken = stored[ACCESS_TOKEN_KEY];
            const storedRefreshToken = stored[REFRESH_TOKEN_KEY];

            if (!storedAccessToken) {
                setIsBootstrapping(false);
                return;
            }

            try {
                await getMe(storedAccessToken);
                setAccessToken(storedAccessToken);
                setRefreshToken(storedRefreshToken);
            } catch {
                // The stored access token may simply have expired — try a
                // silent refresh before giving up, so a citizen isn't logged
                // out on every cold start just because the access token
                // (short-lived) outlived the app being closed.
                try {
                    if (!storedRefreshToken) {
                        throw new Error('No refresh token stored.');
                    }
                    const refreshed = await refreshAccessToken(storedRefreshToken);
                    await getMe(refreshed.accessToken);
                } catch {
                    await AsyncStorage.removeMany([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY]);
                    setAccessToken(null);
                    setRefreshToken(null);
                    queryClient.removeQueries({ queryKey: queryKeys.me });
                }
            } finally {
                setIsBootstrapping(false);
            }
        })();
        // Only run once on mount to restore a persisted session.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Silently refreshes the access token shortly before it expires, so
    // requests (and things like HistoryScreen's <Image> Authorization
    // header, which can't retry a failed load with a new token) almost
    // never hit an expired token in the first place. Reruns whenever
    // accessToken changes, so a successful refresh reschedules itself for
    // the new token's expiry — a self-perpetuating chain while logged in.
    useEffect(() => {
        if (refreshTimerRef.current) {
            clearTimeout(refreshTimerRef.current);
            refreshTimerRef.current = null;
        }
        if (!accessToken) {
            return;
        }
        const expiryMs = decodeJwtExpiryMs(accessToken);
        if (expiryMs === null) {
            // Not a JWT (or unparseable) — fall back to reactive-only
            // refresh via authFetch's retry-on-401.
            return;
        }
        const delay = Math.max(expiryMs - Date.now() - REFRESH_MARGIN_MS, 0);
        refreshTimerRef.current = setTimeout(() => {
            refreshAccessToken().catch(() => {
                // Refresh failure is already handled inside
                // refreshAccessToken (logout on 401); nothing further to do
                // here for other errors — the next request will retry
                // reactively via authFetch.
            });
        }, delay);

        return () => {
            if (refreshTimerRef.current) {
                clearTimeout(refreshTimerRef.current);
                refreshTimerRef.current = null;
            }
        };
    }, [accessToken, refreshAccessToken]);

    const isRequestingOtp = otpMutation.isPending;
    const isLoggingIn = loginMutation.isPending;
    const isRefreshingToken = refreshMutation.isPending;

    const value = useMemo<AuthContextValue>(
        () => ({
            isBootstrapping,
            isRequestingOtp,
            isLoggingIn,
            isFetchingUser,
            isRefreshingToken,
            accessToken,
            refreshToken,
            user,
            isAuthenticated: Boolean(accessToken && user),
            requestOtp,
            login,
            getMe,
            refreshAccessToken,
            authFetch,
            logout,
        }),
        [
            isBootstrapping,
            isRequestingOtp,
            isLoggingIn,
            isFetchingUser,
            isRefreshingToken,
            accessToken,
            refreshToken,
            user,
            requestOtp,
            login,
            getMe,
            refreshAccessToken,
            authFetch,
            logout,
        ],
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
