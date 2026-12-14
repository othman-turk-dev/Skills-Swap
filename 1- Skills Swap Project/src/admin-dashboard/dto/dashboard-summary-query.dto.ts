import { IsIn } from 'class-validator';

export const dashboardPeriods = ['7d', '30d', '12m'] as const;

export type DashboardPeriod = (typeof dashboardPeriods)[number];

export class DashboardSummaryQueryDto {
  @IsIn(dashboardPeriods)
  period: DashboardPeriod = '30d';
}
