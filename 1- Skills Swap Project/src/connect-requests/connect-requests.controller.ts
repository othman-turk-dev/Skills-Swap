
import {
  Controller,
  Patch,
  Post,
  Body,
  Req,
  UseGuards,
  ParseIntPipe,
  Get,
  Query,
  Param,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/jwt-auth/jwt-auth.guard';
import { ConnectRequestsService } from './connect-requests.service';
import { CreateConnectRequestDto } from './dto/create-connect-request.dto';
import { GetMyConnectRequestsQueryDto } from './dto/get-my-connect-requests-query.dto';
import { RespondConnectRequestDto } from './dto/respond-connect-request.dto';

@Controller('connect-requests')
export class ConnectRequestsController {
  constructor(
    private readonly connectRequestsService: ConnectRequestsService,
  ) { }

  @Post()
  @UseGuards(JwtAuthGuard)
  createConnectRequest(
    @Req() request: { user: { id: number } },
    @Body() dto: CreateConnectRequestDto,
  ) {
    return this.connectRequestsService.createConnectRequest(
      request.user.id,
      dto,
    );
  }

  @Patch(':id/respond')
  @UseGuards(JwtAuthGuard)
  respondToConnectRequest(
    @Req() request: { user: { id: number } },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RespondConnectRequestDto,
  ) {
    return this.connectRequestsService.respondToConnectRequest(
      request.user.id,
      id,
      dto,
    );
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getMyConnectRequests(
    @Req() request: { user: { id: number } },
    @Query() query: GetMyConnectRequestsQueryDto,
  ) {
    return this.connectRequestsService.getMyConnectRequests(
      request.user.id,
      query.page,
      query.limit,
      query.direction,
      query.status,
    );
  }

  @Get('id/:id')
  @UseGuards(JwtAuthGuard)
  getConnectRequestById(
    @Req() request: { user: { id: number } },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.connectRequestsService.getConnectRequestById(
      request.user.id,
      id,
    );
  }
}
