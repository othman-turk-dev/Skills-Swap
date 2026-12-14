import { Controller, Get, UseGuards } from '@nestjs/common';
import { BadgesService } from './badges.service';
import { JwtAuthGuard } from '../auth/jwt-auth/jwt-auth.guard';

@Controller('badges')
export class BadgesController {
  constructor(
    private readonly badgesService: BadgesService,
  ) { }

  @Get()
  @UseGuards(JwtAuthGuard)
  getAllBadges() {
    return this.badgesService.getAllBadges();
  }
}
