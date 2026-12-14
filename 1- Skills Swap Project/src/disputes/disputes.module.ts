import { Module } from '@nestjs/common';
import { DisputesService } from './disputes.service';
import { DisputesController } from './disputes.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Dispute } from './entity/disputes.entity';
import { DisputeEvidence } from './entity/dispute-evidence.entity';
import { DisputeSubmission } from './entity/dispute-submission.entity';
import { Lesson } from '../lessons/entity/lessons.entity';
import { EvidenceFileStorageService } from '../Files/evidence-file-storage.service';
import { AiModule } from '../ai/ai.module';

@Module({
  imports: [
    AiModule,
    TypeOrmModule.forFeature([
      Dispute,
      DisputeEvidence,
      DisputeSubmission,
      Lesson,
    ]),
  ],
  controllers: [DisputesController],
  providers: [DisputesService, EvidenceFileStorageService],
})
export class DisputesModule {}
