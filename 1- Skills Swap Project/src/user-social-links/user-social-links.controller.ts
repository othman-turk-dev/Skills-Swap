import { Controller } from '@nestjs/common';
import { UserSocialLinksService } from './user-social-links.service';

@Controller('user-social-links')
export class UserSocialLinksController {
  constructor(private readonly userSocialLinksService: UserSocialLinksService) {}
}
