const TZ_OFFSET = "+07:00"; // set timezone for thai only

const dateTimeFormatter = new Intl.DateTimeFormat("th-TH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
});

export function formatDateTime(iso: string): string {
    return dateTimeFormatter.format(new Date(iso));
}

export function toDateTimeLocal(iso: string): string {
    return new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Asia/Bangkok",
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit",
    }).format(new Date(iso)).replace(" ", "T");
}

export function fromDateTimeLocal(value: string): string | null {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
    const date = new Date(`${value}:00${TZ_OFFSET}`);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
