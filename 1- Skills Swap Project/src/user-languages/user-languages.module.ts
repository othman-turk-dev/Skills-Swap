
import { Module } from '@nestjs/common';
import { UserLanguagesService } from './user-languages.service';
import { UserLanguagesController } from './user-languages.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserLanguage } from './entity/user-languages.entity';

@Module({
  imports: [TypeOrmModule.forFeature([UserLanguage])],
  controllers: [UserLanguagesController],
  providers: [UserLanguagesService],
})
export class UserLanguagesModule {}
