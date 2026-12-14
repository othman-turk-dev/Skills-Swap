import { Module } from '@nestjs/common';
import { GovernoratesService } from './governorates.service';
import { GovernoratesController } from './governorates.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Governorate } from './entity/governorates.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Governorate])],
  controllers: [GovernoratesController],
  providers: [GovernoratesService],
})
export class GovernoratesModule {}