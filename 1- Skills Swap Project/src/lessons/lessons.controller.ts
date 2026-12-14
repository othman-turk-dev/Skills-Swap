
import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
  Patch
} from '@nestjs/common';

import { LessonsService } from './lessons.service';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { JwtAuthGuard } from '../auth/jwt-auth/jwt-auth.guard';
import { RescheduleLessonDto } from './dto/reschedule-lesson.dto';
import { GetMyLessonsQueryDto } from './dto/get-my-lessons-query.dto';

@Controller('lessons')
export class LessonsController {
  constructor(
    private readonly lessonsService: LessonsService,
  ) { }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getMyLessons(
    @Req() request: { user: { id: number } },
    @Query() query: GetMyLessonsQueryDto,
  ) {
    return this.lessonsService.getMyLessons(request.user.id, query);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  getLessonById(
    @Req() request: { user: { id: number } },
    @Param('id', ParseIntPipe) lessonId: number,
  ) {
    return this.lessonsService.getLessonById(request.user.id, lessonId);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  createLesson(
    @Req() request: { user: { id: number } },
    @Body() dto: CreateLessonDto,
  ) {
    return this.lessonsService.createLesson(
      request.user.id,
      dto.connectRequestId,
      dto,
    );
  }
  
  @Patch(':id/accept')
  @UseGuards(JwtAuthGuard)
  acceptLesson(
    @Req() request: { user: { id: number } },
    @Param('id', ParseIntPipe) lessonId: number,
  ) {
    return this.lessonsService.acceptLesson(
      request.user.id,
      lessonId,
    );
  }

  @Patch(':id/reschedule')
  @UseGuards(JwtAuthGuard)
  rescheduleLesson(
    @Req() request: { user: { id: number } },
    @Param('id', ParseIntPipe) lessonId: number,
    @Body() dto: RescheduleLessonDto,
  ) {
    return this.lessonsService.rescheduleLesson(
      request.user.id,
      lessonId,
      dto,
    );
  }

  @Patch(':id/cancel')
  @UseGuards(JwtAuthGuard)
  cancelLesson(
    @Req() request: { user: { id: number } },
    @Param('id', ParseIntPipe) lessonId: number,
  ) {
    return this.lessonsService.cancelLesson(
      request.user.id,
      lessonId,
    );
  }

  @Patch(':id/confirm-completion')
  @UseGuards(JwtAuthGuard)
  confirmCompletion(
    @Req() request: { user: { id: number } },
    @Param('id', ParseIntPipe) lessonId: number,
  ) {
    return this.lessonsService.confirmCompletion(
      request.user.id,
      lessonId,
    );
  }

}
