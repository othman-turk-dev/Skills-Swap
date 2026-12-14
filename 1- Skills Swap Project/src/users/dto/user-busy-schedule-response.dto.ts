export class UserBusySlotDto {
  date: string;
  startTime: string;
  endTime: string;
}

export class UserBusyScheduleResponseDto {
  userId: number;
  busySlots: UserBusySlotDto[];
}
