import { Body, Controller, Get, Param, ParseIntPipe, Post, Req, Patch } from '@nestjs/common';
import { UserBadgesService } from './user-badges.service';
import { JwtAuthGuard } from '../auth/jwt-auth/jwt-auth.guard';
import { UseGuards } from '@nestjs/common';
import { CreateUserBadgeDto } from './dto/create-user-badge.dto';

@Controller('user-badges')
export class UserBadgesController {
  constructor(private readonly userBadgesService: UserBadgesService) { }
  @Get()
  @UseGuards(JwtAuthGuard)
  getMyBadges(
    @Req() request: { user: { id: number } },
  ) {
    return this.userBadgesService.getMyBadges(
      request.user.id,
    );
  }
  
  @Post('id/:userId')
  @UseGuards(JwtAuthGuard)
  awardBadge(
    @Req() request: { user: { id: number } },
    @Param('userId', ParseIntPipe) userId: number,
    @Body() dto: CreateUserBadgeDto,
  ) {
    return this.userBadgesService.awardBadge(
      request.user.id,
      userId,
      dto,
    );
  }

  @Patch('id/:id/revoke')
  @UseGuards(JwtAuthGuard)
  revokeBadge(
    @Req() request: { user: { id: number } },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.userBadgesService.revokeBadge(
      request.user.id,
      id,
    );
  }
}
