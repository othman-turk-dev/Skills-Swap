import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Query,
  Req,
  UseGuards,
  Body,
  Post,
} from '@nestjs/common';

import { UserWarningsService } from './user-warnings.service';
import { JwtAuthGuard } from '../auth/jwt-auth/jwt-auth.guard';
import { CreateUserWarningDto } from './dto/create-user-warning.dto';
import { GetAdminWarningsQueryDto } from './dto/get-admin-warnings-query.dto';

@Controller('users-warnings')
export class UserWarningsController {
  constructor(
    private readonly userWarningsService: UserWarningsService,
  ) { }

  @Post(':userId/warnings')
  @UseGuards(JwtAuthGuard)
  createUserWarning(
    @Req() request: { user: { id: number } },
    @Param('userId', ParseIntPipe) userId: number,
    @Body() dto: CreateUserWarningDto,
  ) {
    return this.userWarningsService.createUserWarning(
      request.user.id,
      userId,
      dto,
    );
  }
}

@Controller('admin/warnings')
export class AdminWarningsController {
  constructor(
    private readonly userWarningsService: UserWarningsService,
  ) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  getAdminWarnings(
    @Req() request: { user: { id: number } },
    @Query() query: GetAdminWarningsQueryDto,
  ) {
    return this.userWarningsService.getAdminWarnings(
      request.user.id,
      query,
    );
  }
}