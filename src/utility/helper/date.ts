const MONTH_NAMES = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const IST_OFFSET_MINUTES = 5 * 60 + 30;

const HAS_TIMEZONE = /Z$|[+-]\d{2}:?\d{2}$/;

// The API's timestamps (created_at, resolved_at, ...) come back as naive
// UTC strings with no "Z"/offset suffix. `new Date()` treats a date-time
// string with no timezone designator as device-LOCAL time per the JS spec,
// not UTC — so without this, times were rendered as if the UTC value were
// already the local (IST) one, i.e. the raw UTC time shown to the user.
const parseAsUtc = (iso: string) => new Date(HAS_TIMEZONE.test(iso) ? iso : `${iso}Z`);

// Converts an API timestamp to its IST wall-clock time, as a Date whose
// UTC getters (getUTCHours, getUTCDate, ...) return IST values — this keeps
// the result independent of the device's own timezone setting, so every
// user sees the same IST time regardless of where their phone is set.
export const toIST = (iso: string): Date => {
    const utcDate = parseAsUtc(iso);
    return new Date(utcDate.getTime() + IST_OFFSET_MINUTES * 60 * 1000);
};

export const formatDate = (iso: string) => {
    const date = toIST(iso);
    return `${date.getUTCDate()} ${MONTH_NAMES[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
};

export const formatDateTime = (iso: string) => {
    const date = toIST(iso);
    const hours24 = date.getUTCHours();
    const hours = hours24 % 12 || 12;
    const minutes = String(date.getUTCMinutes()).padStart(2, '0');
    const period = hours24 >= 12 ? 'PM' : 'AM';
    return `${formatDate(iso)}, ${hours}:${minutes} ${period}`;
};
