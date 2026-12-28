import { Module } from '@nestjs/common';
import { LendersModule } from '../lenders/lenders.module.js';
import { AiCallLog } from './ai-call-log.service.js';
import { AssistantController } from './assistant.controller.js';
import { AssistantService } from './assistant.service.js';

@Module({
  imports: [LendersModule],
  controllers: [AssistantController],
  providers: [AssistantService, AiCallLog],
  exports: [AssistantService, AiCallLog],
})
export class AssistantModule {}
