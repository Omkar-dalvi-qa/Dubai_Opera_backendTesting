import { DashBoardQuery } from "./dashboard.types";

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

export function getDateRange(
    dateRange: DashBoardQuery['date_range'],
    minDate?: string,
    maxDate?: string,
  ): {
    startDate:           Date;
    endDate:             Date;
    comparisonStartDate: Date | null;
    comparisonEndDate:   Date | null;
    comparisonLabel:     string | null;
  } {
    const now   = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    /* ── end of any day at 23:59:59.999 ── */
    const endOfDay = (d: Date): Date => {
      const end = new Date(d);
      end.setHours(23, 59, 59, 999);
      return end;
    };

    /* ── yesterday ── */
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    /* ── this week: Monday → today ── */
    const thisWeekStart  = new Date(today);
    const dayOfWeek      = today.getDay();
    const diffToMonday   = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    thisWeekStart.setDate(thisWeekStart.getDate() - diffToMonday);

    /* ── last week: Monday → Sunday ── */
    const lastWeekStart = new Date(thisWeekStart);
    lastWeekStart.setDate(lastWeekStart.getDate() - 7);
    const lastWeekEnd = new Date(thisWeekStart);
    lastWeekEnd.setDate(lastWeekEnd.getDate() - 1);

    /* ── week before last week ── */
    const weekBeforeStart = new Date(lastWeekStart);
    weekBeforeStart.setDate(weekBeforeStart.getDate() - 7);
    const weekBeforeEnd = new Date(lastWeekStart);
    weekBeforeEnd.setDate(weekBeforeEnd.getDate() - 1);

    /* ── this month ── */
    const thisMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);

    /* ── last month ── */
    const lastMonthStart = new Date(thisMonthStart);
    lastMonthStart.setMonth(lastMonthStart.getMonth() - 1);
    const lastMonthEnd = new Date(thisMonthStart);
    lastMonthEnd.setDate(lastMonthEnd.getDate() - 1);

    /* ── month before last month ── */
    const monthBeforeStart = new Date(lastMonthStart);
    monthBeforeStart.setMonth(monthBeforeStart.getMonth() - 1);
    const monthBeforeEnd = new Date(lastMonthStart);
    monthBeforeEnd.setDate(monthBeforeEnd.getDate() - 1);

    /* ── day before yesterday ── */
    const dayBeforeYesterday = new Date(yesterday);
    dayBeforeYesterday.setDate(dayBeforeYesterday.getDate() - 1);

    switch (dateRange) {

      case 'today':
        return {
          startDate:           today,
          endDate:             endOfDay(today),
          comparisonStartDate: yesterday,
          comparisonEndDate:   endOfDay(yesterday),
          comparisonLabel:     'vs yesterday',
        };

      case 'yesterday':
        return {
          startDate:           yesterday,
          endDate:             endOfDay(yesterday),
          comparisonStartDate: dayBeforeYesterday,
          comparisonEndDate:   endOfDay(dayBeforeYesterday),
          comparisonLabel:     'vs day before',
        };

      case 'this_week':
        return {
          startDate:           thisWeekStart,
          endDate:             endOfDay(today),
          comparisonStartDate: lastWeekStart,
          comparisonEndDate:   endOfDay(lastWeekEnd),
          comparisonLabel:     'vs last week',
        };

      case 'last_week':
        return {
          startDate:           lastWeekStart,
          endDate:             endOfDay(lastWeekEnd),
          comparisonStartDate: weekBeforeStart,
          comparisonEndDate:   endOfDay(weekBeforeEnd),
          comparisonLabel:     'vs week before',
        };

      case 'this_month':
        return {
          startDate:           thisMonthStart,
          endDate:             endOfDay(today),
          comparisonStartDate: lastMonthStart,
          comparisonEndDate:   endOfDay(lastMonthEnd),
          comparisonLabel:     'vs last month',
        };

      case 'last_month':
        return {
          startDate:           lastMonthStart,
          endDate:             endOfDay(lastMonthEnd),
          comparisonStartDate: monthBeforeStart,
          comparisonEndDate:   endOfDay(monthBeforeEnd),
          comparisonLabel:     'vs month before',
        };

      case 'custom': {
        const startDate = minDate ? new Date(minDate) : today;
        const endDate   = maxDate ? endOfDay(new Date(maxDate)) : endOfDay(today);

        // previous period = same duration shifted back
        const diffMs        = endDate.getTime() - startDate.getTime();
        const comparisonEndDate   = new Date(startDate.getTime() - 1);
        const comparisonStartDate = new Date(comparisonEndDate.getTime() - diffMs);

        const comparisonLabel = null;

        return { startDate, endDate, comparisonStartDate, comparisonEndDate, comparisonLabel };
      }

      default:
        return {
          startDate:           thisMonthStart,
          endDate:             endOfDay(today),
          comparisonStartDate: lastMonthStart,
          comparisonEndDate:   endOfDay(lastMonthEnd),
          comparisonLabel:     'vs last month',
        };
    }
  }
