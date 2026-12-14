import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Governorate } from '../governorates/entity/governorates.entity';
import { Language } from '../languages/entity/languages.entity';
import { Review } from '../reviews/entity/reviews.entity';
import { Skill } from '../skills/entitiy/skills.entity';
import { BalanceTransaction } from '../balance-transactions/entities/balance-transaction.entity';
import { UserLanguage } from '../user-languages/entity/user-languages.entity';
import { UserSkill } from '../user-skills/entity/user-skills.entity';
import { UserSocialLink } from '../user-social-links/entity/user-social-links.entity';
import { User } from '../users/entity/users.entity';
import { PhotoStorageModule } from '../photos/photo-storage.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt-strategy';
import { JwtAuthGuard } from './jwt-auth/jwt-auth.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      Governorate,
      Review,
      Skill,
      Language,
      UserSkill,
      UserLanguage,
      UserSocialLink,
      BalanceTransaction,
    ]),
    PhotoStorageModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),

    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const secret = configService.get<string>('JWT_SECRET');

        if (!secret) {
          throw new Error('JWT_SECRET is not configured');
        }

        return {
          secret,
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, JwtAuthGuard],
  exports: [JwtAuthGuard],
})
export class AuthModule {}
