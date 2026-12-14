import { Controller } from '@nestjs/common';
import { UserLanguagesService } from './user-languages.service';

@Controller('user-languages')
export class UserLanguagesController {
  constructor(private readonly userLanguagesService: UserLanguagesService) {}
}
