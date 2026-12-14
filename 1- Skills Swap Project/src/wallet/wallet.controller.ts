import {
  Controller,
  Get,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth/jwt-auth.guard';
import { WalletTransactionsQueryDto } from './dto/wallet-transactions-query.dto';
import { WalletService } from './wallet.service';

@Controller('wallet')
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  getWallet(@Req() request: { user: { id: number } }) {
    return this.walletService.getWallet(request.user.id);
  }

  @Get('dashboard')
  @UseGuards(JwtAuthGuard)
  getDashboardSummary(@Req() request: { user: { id: number } }) {
    return this.walletService.getDashboardSummary(request.user.id);
  }

  @Get('transactions')
  @UseGuards(JwtAuthGuard)
  getTransactions(
    @Req() request: { user: { id: number } },
    @Query() query: WalletTransactionsQueryDto,
  ) {
    return this.walletService.getTransactions(request.user.id, query);
  }

}
