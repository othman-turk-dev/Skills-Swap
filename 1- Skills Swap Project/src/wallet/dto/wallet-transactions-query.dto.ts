import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  Max,
  Min,
} from 'class-validator';
import { TransactionType } from '../../tools/enums/enums';

const transactionTypeNames = Object.keys(TransactionType).filter((key) =>
  Number.isNaN(Number(key)),
);

export class WalletTransactionsQueryDto {
  @IsOptional()
  @IsIn(transactionTypeNames)
  type?: keyof typeof TransactionType;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 10;

  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @IsOptional()
  @IsDateString()
  toDate?: string;
}
