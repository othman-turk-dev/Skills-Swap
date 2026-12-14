export class DashboardChartCountPointDto {
  period: string;
  count: number;
}

export class DashboardPaymentVolumePointDto {
  period: string;
  amount: string;
}

export class DashboardUserRolesDistributionDto {
  teacherOnly: number;
  learnerOnly: number;
  both: number;
}

export class DashboardLessonJourneyDto {
  connectRequests: number;
  lessonsCreated: number;
  lessonsAccepted: number;
  lessonsCompleted: number;
}

export class DashboardTeachersByGovernorateDto {
  governorateId: number;
  governorateName: string;
  count: number;
}

export class DashboardChartsResponseDto {
  userGrowth: DashboardChartCountPointDto[];
  userRolesDistribution: DashboardUserRolesDistributionDto;
  lessonJourney: DashboardLessonJourneyDto;
  teachersByGovernorate: DashboardTeachersByGovernorateDto[];
  paymentVolume: DashboardPaymentVolumePointDto[];
}
