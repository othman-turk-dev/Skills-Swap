import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth/jwt-auth.guard';
import { GetAdminUsersQueryDto } from './dto/get-admin-users-query.dto';
import { UpdateAdminUserStatusDto } from './dto/update-admin-user-status.dto';
import { UsersService } from './users.service';

@Controller('admin/users')
@UseGuards(JwtAuthGuard)
export class AdminUsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  getAdminUsers(
    @Req() request: { user: { id: number } },
    @Query() query: GetAdminUsersQueryDto,
  ) {
    return this.usersService.getAdminUsers(request.user.id, query);
  }

  @Get('summary')
  getAdminSummary(@Req() request: { user: { id: number } }) {
    return this.usersService.getAdminSummary(request.user.id);
  }

  @Patch(':userId/status')
  updateUserStatus(
    @Req() request: { user: { id: number } },
    @Param('userId', ParseIntPipe) userId: number,
    @Body() dto: UpdateAdminUserStatusDto,
  ) {
    return this.usersService.updateAdminUserStatus(
      request.user.id,
      userId,
      dto,
    );
  }
}
