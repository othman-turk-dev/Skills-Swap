import {
  Controller,
  Post,
  Body,
  Req,
  UseGuards,
  Get,
  Query,
  ForbiddenException,
  Patch,
  ParseIntPipe,
  Param,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/jwt-auth/jwt-auth.guard';
import { SkillRequestsService } from './skill-requests.service';
import { CreateSkillRequestDto } from './dto/create-skill-request.dto';
import { GetSkillRequestsQueryDto } from './dto/get-skill-requests-query.dto';
import { ReviewSkillRequestDto } from './dto/review-skill-request.dto';

@Controller('skill-requests')
export class SkillRequestsController {
  constructor(
    private readonly skillRequestsService: SkillRequestsService,
  ) { }

  @Post()
  @UseGuards(JwtAuthGuard)
  createSkillRequest(
    @Req() request: { user: { id: number } },
    @Body() dto: CreateSkillRequestDto,
  ) {
    return this.skillRequestsService.createSkillRequest(
      request.user.id,
      dto,
    );
  }
  
  @Get('all')
  @UseGuards(JwtAuthGuard)
  async getAllSkillRequests(
    @Req() request: { user: { id: number; isAdmin: boolean } },
    @Query() query: GetSkillRequestsQueryDto,
  ) {
    if (!request.user.isAdmin) {
      throw new ForbiddenException('Admin access required');
    }

    return this.skillRequestsService.getAllSkillRequests(query);
  }

  @Patch('status/:id/review')
  @UseGuards(JwtAuthGuard)
  async reviewSkillRequest(
    @Req() request: { user: { id: number; isAdmin: boolean } },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReviewSkillRequestDto,
  ) {
    if (!request.user.isAdmin) {
      throw new ForbiddenException('Admin access required');
    }

    return this.skillRequestsService.reviewSkillRequest(
      id,
      request.user.id,
      dto,
    );
  }

}