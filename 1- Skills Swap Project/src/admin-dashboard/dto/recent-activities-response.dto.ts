export type AdminActivityType =
  | 'UserRegistered'
  | 'LessonCompleted'
  | 'BalancePurchase'
  | 'DisputeOpened'
  | 'SkillRequestCreated'
  | 'BadgeAwarded';

export type AdminActivityReferenceType =
  'User' | 'Lesson' | 'Payment' | 'Dispute' | 'SkillRequest' | 'UserBadge';

export class AdminRecentActivityDto {
  type: AdminActivityType;
  description: string;
  createdAt: string;
  referenceId: number;
  referenceType: AdminActivityReferenceType;
}

export class RecentActivitiesResponseDto {
  items: AdminRecentActivityDto[];
}
