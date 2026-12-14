import { DashboardPeriod } from './dto/dashboard-summary-query.dto';

export interface DashboardChartsPeriodRange {
  start: Date;
  end: Date;
}

export function getDashboardChartsPeriodRange(
  period: DashboardPeriod,
  now: Date = new Date(),
): DashboardChartsPeriodRange {
  if (period === '12m') {
    const end = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
    );
    const start = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1),
    );
    return { start, end };
  }

  const end = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
  );
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (period === '7d' ? 7 : 30));
  return { start, end };
}

export function getDashboardChartPeriods(
  start: Date,
  end: Date,
  monthly: boolean,
): string[] {
  const periods: string[] = [];
  const cursor = monthly
    ? new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1))
    : new Date(start);

  while (cursor < end) {
    periods.push(
      monthly
        ? cursor.toISOString().slice(0, 7)
        : cursor.toISOString().slice(0, 10),
    );
    if (monthly) {
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    } else {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  return periods;
}

export function toUtcDateTime(date: Date): string {
  return date.toISOString().slice(0, 23).replace('T', ' ');
}
