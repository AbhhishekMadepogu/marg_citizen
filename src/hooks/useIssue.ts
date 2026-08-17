import { useCallback, useEffect, useState } from 'react';
import { Asset } from 'react-native-image-picker';
import { useAuth } from './useAuth';
import { API_BASE_URL } from '../utility/constants/apiConfig';
import { extractErrorMessage } from '../utility/api';
import { appString } from '../utility/constants/appString';

// Assumed response shape for GET /categories: an array of
// { id: <uuid>, name: <label> }. Adjust the mapping below if the API
// returns different field names.
export type IssueType = {
    id: string;
    name: string;
};

// Confirmed statuses: REPORTED (seen in production response). ASSIGNED,
// IN_PROGRESS, RESOLVED, REJECTED are inferred from accepted_at/eta_date/
// resolved_at/rejection_reason existing on the response — treat any status
// string not covered by STATUS_META in HistoryScreen as unknown and fall
// back gracefully rather than assume this list is exhaustive.
export type MyReportStatus = 'REPORTED' | 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED' | 'REJECTED';

// Actual response shape for GET /issues/my-reports (snake_case, as returned
// by the API).
type MyReportApiResponse = {
    id: string;
    category_id: string;
    category_name: string;
    worker_id: string | null;
    worker_name: string | null;
    status: MyReportStatus;
    lat: number;
    lng: number;
    address: string | null;
    priority: string;
    report_count: number;
    created_at: string;
    updated_at: string;
    rejection_reason: string | null;
    eta_date: string | null;
    accepted_at: string | null;
    resolved_at: string | null;
};

export type MyReport = {
    id: string;
    categoryName: string;
    status: MyReportStatus;
    workerName: string | null;
    lat: number;
    lng: number;
    address: string | null;
    priority: string;
    createdAt: string;
    etaDate: string | null;
    resolvedAt: string | null;
    rejectionReason: string | null;
};

type ReportIssuePayload = {
    categoryId: string;
    latitude: number;
    longitude: number;
    landmark: string;
    photo: Asset;
};

// GET /media/{issue_id}/{type} serves the issue's photo directly (type is
// "before" or "after") — there's no photo URL on the /issues/my-reports
// response itself, so callers build the URL from the report id.
export const getIssueMediaUrl = (issueId: string, type: 'before' | 'after') =>
    `${API_BASE_URL}/media/${issueId}/${type}`;

export const useIssue = () => {
    const { authFetch } = useAuth();

    const [issueTypes, setIssueTypes] = useState<IssueType[]>([]);
    const [isLoadingIssueTypes, setIsLoadingIssueTypes] = useState(false);
    const [issueTypesError, setIssueTypesError] = useState<string | null>(null);

    const [myReports, setMyReports] = useState<MyReport[]>([]);
    const [isLoadingMyReports, setIsLoadingMyReports] = useState(false);
    const [myReportsError, setMyReportsError] = useState<string | null>(null);

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    const loadIssueTypes = useCallback(async () => {
        setIsLoadingIssueTypes(true);
        setIssueTypesError(null);
        try {
            const response = await authFetch(`${API_BASE_URL}/categories`);
            if (!response.ok) {
                throw new Error(
                    await extractErrorMessage(response, appString.ReportIssueScreen.issueTypesError),
                );
            }
            const data: IssueType[] = await response.json();
            setIssueTypes(data);
        } catch (error) {
            setIssueTypesError(
                error instanceof Error ? error.message : appString.ReportIssueScreen.issueTypesError,
            );
        } finally {
            setIsLoadingIssueTypes(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [authFetch]);

    useEffect(() => {
        loadIssueTypes();
    }, [loadIssueTypes]);

    const loadMyReports = useCallback(async () => {
        setIsLoadingMyReports(true);
        setMyReportsError(null);
        try {
            const response = await authFetch(`${API_BASE_URL}/issues/my-reports`);
            if (!response.ok) {
                throw new Error(
                    await extractErrorMessage(response, appString.historyScreen.loadErrorFallback),
                );
            }
            const data: MyReportApiResponse[] = await response.json();
            setMyReports(
                data
                    .map(item => ({
                        id: item.id,
                        categoryName: item.category_name,
                        status: item.status,
                        workerName: item.worker_name,
                        lat: item.lat,
                        lng: item.lng,
                        address: item.address,
                        priority: item.priority,
                        createdAt: item.created_at,
                        etaDate: item.eta_date,
                        resolvedAt: item.resolved_at,
                        rejectionReason: item.rejection_reason,
                    }))
                    // Newest first, so a report just filed surfaces at the
                    // top of History without the user having to hunt for it.
                    .sort(
                        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
                    ),
            );
        } catch (error) {
            setMyReportsError(
                error instanceof Error ? error.message : appString.historyScreen.loadErrorFallback,
            );
        } finally {
            setIsLoadingMyReports(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [authFetch]);

    const submitIssue = useCallback(
        async (payload: ReportIssuePayload): Promise<boolean> => {
            setSubmitError(null);
            setIsSubmitting(true);
            try {
                const formData = new FormData();
                formData.append('category_id', payload.categoryId);
                formData.append('lat', String(payload.latitude));
                formData.append('lng', String(payload.longitude));
                if (payload.landmark.trim()) {
                    formData.append('address', payload.landmark.trim());
                }
                formData.append('photo', {
                    uri: payload.photo.uri,
                    type: payload.photo.type ?? 'image/jpeg',
                    name: payload.photo.fileName ?? 'issue-photo.jpg',
                } as unknown as Blob);

                const response = await authFetch(`${API_BASE_URL}/issues/report`, {
                    method: 'POST',
                    body: formData,
                });
                if (!response.ok) {
                    throw new Error(
                        await extractErrorMessage(response, appString.ReportIssueScreen.reportErrorFallback),
                    );
                }
                return true;
            } catch (error) {
                setSubmitError(
                    error instanceof Error ? error.message : appString.ReportIssueScreen.reportErrorFallback,
                );
                return false;
            } finally {
                setIsSubmitting(false);
            }
        },
        [authFetch],
    );

    return {
        issueTypes,
        isLoadingIssueTypes,
        issueTypesError,
        loadIssueTypes,
        myReports,
        isLoadingMyReports,
        myReportsError,
        loadMyReports,
        isSubmitting,
        submitError,
        submitIssue,
    };
};
