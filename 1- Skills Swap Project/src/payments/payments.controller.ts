import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { JwtAuthGuard } from '../auth/jwt-auth/jwt-auth.guard';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) { }
  
  @Get("all")
  @UseGuards(JwtAuthGuard)
  getAllPayments(
    @Req() request: { user: { id: number } },
    @Query('page') page = '1',
    @Query('limit') limit = '20',
    @Query('userId') userId?: string,
    @Query('addedByUserId') addedByUserId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.paymentsService.getAllPayments(
      request.user.id,
      {
        page: Number(page),
        limit: Number(limit),
        userId: userId ? Number(userId) : undefined,
        addedByUserId: addedByUserId
          ? Number(addedByUserId)
          : undefined,
        startDate,
        endDate,
      },
    );
  }
  
  @Post()
  @UseGuards(JwtAuthGuard)
  createPayment(
    @Req() request: { user: { id: number } },
    @Body() dto: CreatePaymentDto,
  ) {
    const addedByUserId = request.user.id;
    return this.paymentsService.createPayment(addedByUserId, dto);
  }
  
}