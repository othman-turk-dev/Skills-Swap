import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth/jwt-auth.guard';
import { SearchTeachersQueryDto } from './dto/search-teachers-query.dto';
import { TeacherReviewsQueryDto } from './dto/teacher-reviews-query.dto';
import { TeachersService } from './teachers.service';

@Controller('teachers')
export class TeachersController {
  constructor(private readonly teachersService: TeachersService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  searchTeachers(
    @Req() request: { user: { id: number } },
    @Query() query: SearchTeachersQueryDto,
  ) {
    return this.teachersService.searchTeachers(request.user.id, query);
  }

  @Get(':id')
  getTeacher(@Param('id', ParseIntPipe) teacherId: number) {
    return this.teachersService.getTeacher(teacherId);
  }

  @Get(':id/reviews')
  getTeacherReviews(
    @Param('id', ParseIntPipe) teacherId: number,
    @Query() query: TeacherReviewsQueryDto,
  ) {
    return this.teachersService.getTeacherReviews(teacherId, query);
  }
}
