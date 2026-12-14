import { Module } from '@nestjs/common';
import { ConnectRequestsService } from './connect-requests.service';
import { ConnectRequestsController } from './connect-requests.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConnectRequest } from './entity/connect-requests.entity';
import { User } from '../users/entity/users.entity';
import { UserSkill } from '../user-skills/entity/user-skills.entity';
import { UserSocialLink } from '../user-social-links/entity/user-social-links.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ConnectRequest,
      User,
      UserSkill,
      UserSocialLink,
    ]),
  ],
  controllers: [ConnectRequestsController],
  providers: [ConnectRequestsService],
})
export class ConnectRequestsModule {}
