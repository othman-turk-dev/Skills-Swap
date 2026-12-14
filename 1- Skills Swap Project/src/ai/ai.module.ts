import { Module } from '@nestjs/common';
import { AiService } from './ai.service';
import { DisputeAIPrioritizationService } from './dispute-ai-prioritization.service';

@Module({
  providers: [AiService, DisputeAIPrioritizationService],
  exports: [AiService, DisputeAIPrioritizationService],
})
export class AiModule {}
