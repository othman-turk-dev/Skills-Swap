import { Controller } from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto } from './dto/create-review.dto';
import {
  Post,
  UseGuards,
  Req,
  Param,
  ParseIntPipe,
  Body,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth/jwt-auth.guard';
@Controller('reviews')
export class ReviewsController {
  constructor(
    private readonly reviewsService: ReviewsService,
  ) { }

  @Post(':id')
  @UseGuards(JwtAuthGuard)
  createReview(
    @Req() request: { user: { id: number } },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviewsService.createReview(
      id,
      request.user.id,
      dto,
    );
  }
}
