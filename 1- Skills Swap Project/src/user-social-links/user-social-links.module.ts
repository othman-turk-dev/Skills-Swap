
import { Module } from '@nestjs/common';
import { UserSocialLinksService } from './user-social-links.service';
import { UserSocialLinksController } from './user-social-links.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserSocialLink } from './entity/user-social-links.entity';

@Module({
  imports: [TypeOrmModule.forFeature([UserSocialLink])],
  controllers: [UserSocialLinksController],
  providers: [UserSocialLinksService],
})
export class UserSocialLinksModule {}
