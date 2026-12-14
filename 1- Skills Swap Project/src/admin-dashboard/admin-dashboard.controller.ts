import {
  Controller,
  ForbiddenException,
  Get,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth/jwt-auth.guard';
import { AdminDashboardService } from './admin-dashboard.service';
import { DashboardChartsQueryDto } from './dto/dashboard-charts-query.dto';
import { DashboardChartsResponseDto } from './dto/dashboard-charts-response.dto';
import { PendingAdminActionsResponseDto } from './dto/pending-admin-actions-response.dto';
import { RecentActivitiesQueryDto } from './dto/recent-activities-query.dto';
import { RecentActivitiesResponseDto } from './dto/recent-activities-response.dto';
import { DashboardSummaryQueryDto } from './dto/dashboard-summary-query.dto';
import { DashboardSummaryResponseDto } from './dto/dashboard-summary-response.dto';

@Controller('admin/dashboard')
export class AdminDashboardController {
  constructor(private readonly adminDashboardService: AdminDashboardService) {}

  @Get('summary')
  @UseGuards(JwtAuthGuard)
  getSummary(
    @Req() request: { user: { isAdmin: boolean } },
    @Query() query: DashboardSummaryQueryDto,
  ): Promise<DashboardSummaryResponseDto> {
    if (!request.user.isAdmin) {
      throw new ForbiddenException('Admin access required');
    }

    return this.adminDashboardService.getSummary(query.period);
  }

  @Get('charts')
  @UseGuards(JwtAuthGuard)
  getCharts(
    @Req() request: { user: { isAdmin: boolean } },
    @Query() query: DashboardChartsQueryDto,
  ): Promise<DashboardChartsResponseDto> {
    if (!request.user.isAdmin) {
      throw new ForbiddenException('Admin access required');
    }

    return this.adminDashboardService.getCharts(query.period);
  }

  @Get('pending-actions')
  @UseGuards(JwtAuthGuard)
  getPendingActions(
    @Req() request: { user: { isAdmin: boolean } },
  ): Promise<PendingAdminActionsResponseDto> {
    if (!request.user.isAdmin) {
      throw new ForbiddenException('Admin access required');
    }

    return this.adminDashboardService.getPendingActions();
  }

  @Get('recent-activities')
  @UseGuards(JwtAuthGuard)
  getRecentActivities(
    @Req() request: { user: { isAdmin: boolean } },
    @Query() query: RecentActivitiesQueryDto,
  ): Promise<RecentActivitiesResponseDto> {
    if (!request.user.isAdmin) {
      throw new ForbiddenException('Admin access required');
    }

    return this.adminDashboardService.getRecentActivities(query.limit);
  }
}
