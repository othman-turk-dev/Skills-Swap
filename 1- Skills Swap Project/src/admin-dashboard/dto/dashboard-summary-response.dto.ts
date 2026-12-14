export class DashboardUsersSummaryDto {
  total: number;
  newUsers: number;
  growthPercentage: number | null;
}

export class DashboardCountSummaryDto {
  total: number;
}

export class DashboardPaymentsSummaryDto {
  amount: string;
  count: number;
}

export class DashboardSummaryResponseDto {
  users: DashboardUsersSummaryDto;
  completedLessons: DashboardCountSummaryDto;
  connectRequests: DashboardCountSummaryDto;
  openDisputes: DashboardCountSummaryDto;
  pendingSkillRequests: DashboardCountSummaryDto;
  totalPayments: DashboardPaymentsSummaryDto;
}
