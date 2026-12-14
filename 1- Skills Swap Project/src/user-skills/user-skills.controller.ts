import {
  Body,
  Controller,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth/jwt-auth.guard';
import { CreateUserSkillDto } from './dto/create-user-skill.dto';
import { UserSkillsService } from './user-skills.service';

@Controller('user-skills')
@UseGuards(JwtAuthGuard)
export class UserSkillsController {
  constructor(private readonly userSkillsService: UserSkillsService) {}

  @Post()
  createMySkill(
    @Req() request: { user: { id: number } },
    @Body() dto: CreateUserSkillDto,
  ) {
    return this.userSkillsService.createMySkill(request.user.id, dto);
  }
}
