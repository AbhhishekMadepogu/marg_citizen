import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { API_BASE_URL } from '../utility/constants/apiConfig';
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

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [isBootstrapping, setIsBootstrapping] = useState(true);
    const [isRequestingOtp, setIsRequestingOtp] = useState(false);
    const [isLoggingIn, setIsLoggingIn] = useState(false);
    const [isFetchingUser, setIsFetchingUser] = useState(false);
    const [isRefreshingToken, setIsRefreshingToken] = useState(false);
    const [accessToken, setAccessToken] = useState<string | null>(null);
    const [refreshToken, setRefreshToken] = useState<string | null>(null);
    const [user, setUser] = useState<MobileCurrentUser | null>(null);
    // In-flight refresh call, shared by concurrent callers (the proactive
    // timer below and authFetch's reactive retry can otherwise both fire at
    // once — since the backend rotates the refresh token, a second call
    // would be rejected with 401 and trigger a spurious auto-logout).
    const refreshPromiseRef = useRef<Promise<RefreshResult> | null>(null);
    const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const requestOtp = useCallback(async (phone: string) => {
        setIsRequestingOtp(true);
        try {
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
        } finally {
            setIsRequestingOtp(false);
        }
    }, []);

    const getMe = useCallback(async (token?: string): Promise<MobileCurrentUser> => {
        const authToken = token ?? accessToken;
        if (!authToken) {
            throw new Error('Not authenticated.');
        }
        setIsFetchingUser(true);
        try {
            const response = await fetch(`${API_BASE_URL}/auth/mobile/me`, {
                headers: { Authorization: `Bearer ${authToken}` },
            });
            if (!response.ok) {
                throw new Error(await extractErrorMessage(response, 'Failed to load your profile.'));
            }
            const data: { id: string; phone: string; role: string; full_name: string | null } =
                await response.json();
            const currentUser: MobileCurrentUser = {
                id: data.id,
                phone: data.phone,
                role: data.role,
                fullName: data.full_name,
            };
            setUser(currentUser);
            return currentUser;
        } finally {
            setIsFetchingUser(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [accessToken]);

    const logout = useCallback(async () => {
        await AsyncStorage.removeMany([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY]);
        setAccessToken(null);
        setRefreshToken(null);
        setUser(null);
    }, []);

    // Rotates the refresh token and issues a new access token. A 401 means
    // the refresh token itself is missing/invalid/expired, so the session
    // can't be salvaged — this is the one place that auto-logs-out, since
    // it's the only signal that actually proves the session is dead (a
    // merely-expired access token is recoverable via this same call).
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
                setIsRefreshingToken(true);
                try {
                    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ refresh_token: currentRefreshToken }),
                    });
                    if (!response.ok) {
                        if (response.status === 401) {
                            await logout();
                        }
                        throw new Error(
                            await extractErrorMessage(response, 'Failed to refresh session.'),
                        );
                    }
                    const data: { message: string; access_token: string; refresh_token: string } =
                        await response.json();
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
                } finally {
                    setIsRefreshingToken(false);
                }
            };

            const promise = run().finally(() => {
                refreshPromiseRef.current = null;
            });
            refreshPromiseRef.current = promise;
            return promise;
        },
        [refreshToken, logout],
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

    const login = useCallback(async (phone: string, otp: string): Promise<LoginResult> => {
        setIsLoggingIn(true);
        try {
            const response = await fetch(`${API_BASE_URL}/auth/mobile/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone, otp, login_type }),
            });
            if (!response.ok) {
                throw new Error(await extractErrorMessage(response, 'Invalid or expired OTP.'));
            }
            const data: { message: string; access_token: string; refresh_token: string } =
                await response.json();
            await AsyncStorage.setMany({
                [ACCESS_TOKEN_KEY]: data.access_token,
                [REFRESH_TOKEN_KEY]: data.refresh_token,
            });
            setAccessToken(data.access_token);
            setRefreshToken(data.refresh_token);
            await getMe(data.access_token);
            return {
                message: data.message,
                accessToken: data.access_token,
                refreshToken: data.refresh_token,
            };
        } finally {
            setIsLoggingIn(false);
        }
    }, [getMe]);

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
                    setUser(null);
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
