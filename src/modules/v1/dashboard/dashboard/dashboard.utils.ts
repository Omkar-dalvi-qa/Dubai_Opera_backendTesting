export function formatDate(date: Date | null | undefined) {
    if (!date) return null;
    return date.toISOString().split('T')[0] ?? null;
}

export function formatTime(date: Date | null | undefined) {
    if (!date) return null;
    return date.toTimeString().slice(0, 5);
}

export function maskCustomerId(customerPhone: string | null, customerId: number | null) {
    const source = (customerPhone ?? String(customerId ?? '')).replace(/\D/g, '');
    if (!source) return '****0000';
    const last4 = source.slice(-4).padStart(4, '0');
    return `****${last4}`;
}

export function toTitleCase(value: string | null | undefined) {
    if (!value) return 'Unknown';
    return value
        .toLowerCase()
        .split('_')
        .map(part => (part ? `${part.charAt(0).toUpperCase()}${part.slice(1)}` : part))
        .join(' ');
}

export function formatRelativeTime(date: Date | null | undefined) {
    if (!date) return '-';

    const diffMs = Date.now() - date.getTime();
    const diffMinutes = Math.max(0, Math.floor(diffMs / 60000));
    const diffHours = Math.floor(diffMinutes / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMinutes < 1) return 'just now';
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${diffDays}d ago`;
}