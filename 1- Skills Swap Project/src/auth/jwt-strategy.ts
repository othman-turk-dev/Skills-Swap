import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../users/entity/users.entity';
import { UserStatus } from '../tools/enums/enums';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    configService: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: { UserId: number }) {
    if (!Number.isInteger(payload?.UserId) || payload.UserId < 1) {
      throw new UnauthorizedException();
    }

    const user = await this.userRepository.findOne({
      where: {
        id: payload.UserId,
      },
    });

    if (!user || user.deletedAt || user.userStatus !== UserStatus.Active) {
      throw new UnauthorizedException();
    }

    return {
      id: user.id,
      fullName: user.fullName,
      phoneNumber: user.phoneNumber,
      isAdmin: user.isAdmin,
      userStatus: user.userStatus,
    };
  }
}
