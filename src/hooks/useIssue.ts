import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Asset } from 'react-native-image-picker';
import { useAuth } from './useAuth';
import { API_BASE_URL } from '../utility/constants/apiConfig';
import { queryKeys } from '../utility/constants/queryKeys';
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
// IN_PROGRESS, RESOLVED, REJECTED are inferred from assigned_at/eta_date/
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
    assigned_at: string | null;
    in_progress_at: string | null;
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
    updatedAt: string;
    etaDate: string | null;
    assignedAt: string | null;
    inProgressAt: string | null;
    resolvedAt: string | null;
    rejectionReason: string | null;
};

type ReportIssuePayload = {
    categoryId: string;
    latitude: number;
    longitude: number;
    landmark: string;
    description: string;
    photo: Asset;
};

// GET /media/{issue_id}/{type} serves the issue's photo directly (type is
// "before" or "after") — there's no photo URL on the /issues/my-reports
// response itself, so callers build the URL from the report id.
export const getIssueMediaUrl = (issueId: string, type: 'before' | 'after') =>
    `${API_BASE_URL}/media/${issueId}/${type}`;

const mapMyReport = (item: MyReportApiResponse): MyReport => ({
    id: item.id,
    categoryName: item.category_name,
    status: item.status,
    workerName: item.worker_name,
    lat: item.lat,
    lng: item.lng,
    address: item.address,
    priority: item.priority,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
    etaDate: item.eta_date,
    assignedAt: item.assigned_at,
    inProgressAt: item.in_progress_at,
    resolvedAt: item.resolved_at,
    rejectionReason: item.rejection_reason,
});

// GET /categories — the issue types offered in the Report Issue picker.
// They change rarely, so cached data is treated as fresh for 10 minutes.
export const useIssueTypes = () => {
    const { authFetch } = useAuth();

    return useQuery({
        queryKey: queryKeys.categories,
        queryFn: async (): Promise<IssueType[]> => {
            const response = await authFetch(`${API_BASE_URL}/categories`);
            if (!response.ok) {
                throw new Error(
                    await extractErrorMessage(response, appString.ReportIssueScreen.issueTypesError),
                );
            }
            return response.json();
        },
        staleTime: 10 * 60_000,
    });
};

// GET /issues/my-reports — the citizen's own reports for the History tab.
export const useMyReports = () => {
    const { authFetch } = useAuth();

    return useQuery({
        queryKey: queryKeys.myReports,
        queryFn: async (): Promise<MyReport[]> => {
            const response = await authFetch(`${API_BASE_URL}/issues/my-reports`);
            if (!response.ok) {
                throw new Error(
                    await extractErrorMessage(response, appString.historyScreen.loadErrorFallback),
                );
            }
            const data: MyReportApiResponse[] = await response.json();
            return (
                data
                    .map(mapMyReport)
                    // Newest first, so a report just filed surfaces at the
                    // top of History without the user having to hunt for it.
                    .sort(
                        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
                    )
            );
        },
    });
};

// POST /issues/report (multipart). On success the my-reports cache is
// invalidated, so the History tab shows the new report without a manual
// pull-to-refresh.
export const useReportIssue = () => {
    const { authFetch } = useAuth();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (payload: ReportIssuePayload): Promise<void> => {
            const formData = new FormData();
            formData.append('category_id', payload.categoryId);
            formData.append('lat', String(payload.latitude));
            formData.append('lng', String(payload.longitude));
            if (payload.landmark.trim()) {
                formData.append('landmark', payload.landmark.trim());
            }
            // NOTE: POST /issues/report doesn't declare a `description` field
            // yet (only category_id/lat/lng/address/landmark/photo), so the
            // backend currently drops it — it needs adding server-side.
            if (payload.description.trim()) {
                formData.append('description', payload.description.trim());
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
        },
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.myReports }),
    });
};
