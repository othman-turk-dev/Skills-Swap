export enum UserStatus {
  Active = 1,
  Suspended = 2,
  Banned = 3,
}

export enum WarningType {
  Spam = 1,
  InappropriateBehavior = 2,
  NoShow = 3,
  FakeInformation = 4,
  Other = 5,
}

export enum SkillType {
  SEEK = 1,
  OFFER = 2,
}

export enum ExperienceLevel {
  Beginner = 1,
  Intermediate = 2,
  Advanced = 3,
  Expert = 4,
}

export enum SkillRequestStatus {
  Pending = 1,
  Approved = 2,
  Rejected = 3,
}

export enum ConnectRequestStatus {
  Pending = 1,
  Accepted = 2,
  Rejected = 3,
  Cancelled = 4,
  Expired = 5,
  InProgress = 6,
  Completed = 7,
}

export enum LessonStatus {
  Pending = 1,
  Confirmed = 2,
  Completed = 3,
  Cancelled = 4,
  Disputed = 5,
}

export enum DisputeStatus {
  Open = 1,
  UnderReview = 2,
  Resolved = 3,
}

export enum DisputeAIPriority {
  Critical = 'Critical',
  High = 'High',
  Medium = 'Medium',
  Low = 'Low',
}

export enum BalanceHoldStatus {
  Active = 1,
  Released = 2,
  Consumed = 3,
}

export enum TransactionType {
  Purchase = 1,
  Hold = 2,
  Release = 3,
  LessonEarn = 4,
  AdminAdjustment = 5,
  SignupBonus = 6,
}
