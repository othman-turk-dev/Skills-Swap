import { IsIn } from 'class-validator';
import { dashboardPeriods } from './dashboard-summary-query.dto';
import type { DashboardPeriod } from './dashboard-summary-query.dto';

export class DashboardChartsQueryDto {
  @IsIn(dashboardPeriods)
  period: DashboardPeriod = '30d';
}
