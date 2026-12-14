import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { TypeOrmModule } from '@nestjs/typeorm';

import { User } from './entity/users.entity';
import { AdminUsersController } from './admin-users.controller';
import { UserSocialLink } from '../user-social-links/entity/user-social-links.entity';
import { Governorate } from '../governorates/entity/governorates.entity';
import { UserLanguage } from '../user-languages/entity/user-languages.entity';
import { Language } from '../languages/entity/languages.entity';
import { BalanceTransaction } from '../balance-transactions/entities/balance-transaction.entity';
import { ConnectRequest } from '../connect-requests/entity/connect-requests.entity';
import { Lesson } from '../lessons/entity/lessons.entity';
import { UserWarning } from '../user-warnings/entity/user-warnings.entity';

import { AuthModule } from '../auth/auth.module';
import { PhotoStorageModule } from '../photos/photo-storage.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      UserSocialLink,
      Governorate,
      UserLanguage,
      Language,
      BalanceTransaction,
      ConnectRequest,
      Lesson,
      UserWarning,
    ]),
    AuthModule,
    PhotoStorageModule,
  ],
  controllers: [UsersController, AdminUsersController],
  providers: [UsersService],
})
export class UsersModule {}