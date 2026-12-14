import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/jwt-auth/jwt-auth.guard';
import {
  evidenceUploadOptions,
  MAX_EVIDENCE_FILES,
} from '../Files/evidence-upload-options';
import type { UploadedEvidenceFile } from '../Files/uploaded-evidence-file';
import { DisputesService } from './disputes.service';
import { CreateDisputeDto } from './dto/create-dispute.dto';
import { GetMyDisputesQueryDto } from './dto/get-my-disputes-query.dto';
import { GetAdminDisputesQueryDto } from './dto/get-admin-disputes-query.dto';
import { CreateDisputeSubmissionDto } from './dto/create-dispute-submission.dto';
import { UpdateDisputeStatusDto } from './dto/update-dispute-status.dto';
import { ResolveDisputeDto } from './dto/resolve-dispute.dto';

@Controller()
export class DisputesController {
  constructor(private readonly disputesService: DisputesService) {}

  @Get('disputes/me')
  @UseGuards(JwtAuthGuard)
  getMyDisputes(
    @Req() request: { user: { id: number } },
    @Query() query: GetMyDisputesQueryDto,
  ) {
    return this.disputesService.getMyDisputes(request.user.id, query);
  }

  @Get('admin/disputes')
  @UseGuards(JwtAuthGuard)
  getAllDisputes(
    @Req() request: { user: { isAdmin: boolean } },
    @Query() query: GetAdminDisputesQueryDto,
  ) {
    if (!request.user.isAdmin) {
      throw new ForbiddenException('Admin access required');
    }

    return this.disputesService.getAllDisputes(query);
  }

  @Post('admin/disputes/prioritize')
  @UseGuards(JwtAuthGuard)
  prioritizeAdminDisputes(
    @Req() request: { user: { isAdmin: boolean } },
  ) {
    if (!request.user.isAdmin) {
      throw new ForbiddenException('Admin access required');
    }

    return this.disputesService.prioritizeActiveDisputes();
  }

  @Get('admin/disputes/:id')
  @UseGuards(JwtAuthGuard)
  getAdminDisputeDetails(
    @Req() request: { user: { isAdmin: boolean } },
    @Param('id', ParseIntPipe) disputeId: number,
  ) {
    if (!request.user.isAdmin) {
      throw new ForbiddenException('Admin access required');
    }

    return this.disputesService.getAdminDisputeDetails(disputeId);
  }

  @Patch('admin/disputes/:id/status')
  @UseGuards(JwtAuthGuard)
  updateAdminDisputeStatus(
    @Req() request: { user: { isAdmin: boolean } },
    @Param('id', ParseIntPipe) disputeId: number,
    @Body() dto: UpdateDisputeStatusDto,
  ) {
    if (!request.user.isAdmin) {
      throw new ForbiddenException('Admin access required');
    }

    return this.disputesService.updateAdminDisputeStatus(disputeId, dto.status);
  }

  @Patch('admin/disputes/:id/resolve')
  @UseGuards(JwtAuthGuard)
  resolveAdminDispute(
    @Req() request: { user: { id: number; isAdmin: boolean } },
    @Param('id', ParseIntPipe) disputeId: number,
    @Body() dto: ResolveDisputeDto,
  ) {
    if (!request.user.isAdmin) {
      throw new ForbiddenException('Admin access required');
    }

    return this.disputesService.resolveAdminDispute(
      request.user.id,
      disputeId,
      dto,
    );
  }

  @Get('disputes/:id')
  @UseGuards(JwtAuthGuard)
  getDisputeDetails(
    @Req() request: { user: { id: number } },
    @Param('id', ParseIntPipe) disputeId: number,
  ) {
    return this.disputesService.getDisputeDetails(request.user.id, disputeId);
  }

  @Post('disputes/lessons/:id')
  @UseGuards(JwtAuthGuard)
  openLessonDispute(
    @Req() request: { user: { id: number } },
    @Param('id', ParseIntPipe) lessonId: number,
    @Body() dto: CreateDisputeDto,
  ) {
    return this.disputesService.openLessonDispute(
      request.user.id,
      lessonId,
      dto,
    );
  }

  @Post('disputes/:id/evidence')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FilesInterceptor('Files', MAX_EVIDENCE_FILES, evidenceUploadOptions),
  )
  addEvidence(
    @Req() request: { user: { id: number } },
    @Param('id', ParseIntPipe) disputeId: number,
    @Body() dto: CreateDisputeSubmissionDto,
    @UploadedFiles() files?: UploadedEvidenceFile[],
  ) {
    return this.disputesService.addEvidence(
      request.user.id,
      disputeId,
      dto,
      files ?? [],
    );
  }
}
