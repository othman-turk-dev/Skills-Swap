import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  ParseIntPipe,
  Query,
  Req,
  UseGuards,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/jwt-auth/jwt-auth.guard';
import { photoUploadOptions } from '../photos/photo-upload-options';
import type { UploadedPhoto } from '../photos/uploaded-photo';
import { UpdateUserProfileDto } from './dto/update-user-profile.dto';
import { UsersService } from './users.service';
import { GetUserBusyScheduleQueryDto } from './dto/get-user-busy-schedule-query.dto';
import { UserBusyScheduleResponseDto } from './dto/user-busy-schedule-response.dto';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get(':userId/busy-schedule')
  @UseGuards(JwtAuthGuard)
  getUserBusySchedule(
    @Req() request: { user: { id: number } },
    @Param('userId', ParseIntPipe) userId: number,
    @Query() query: GetUserBusyScheduleQueryDto,
  ): Promise<UserBusyScheduleResponseDto> {
    return this.usersService.getUserBusySchedule(
      request.user.id,
      userId,
      query,
    );
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('ProfileImage', photoUploadOptions))
  updateMyProfile(
    @Req() request: { user: { id: number } },
    @Body() dto: UpdateUserProfileDto,
    @UploadedFile() file?: UploadedPhoto,
  ) {
    return this.usersService.updateMyProfile(request.user.id, dto, file);
  }

}