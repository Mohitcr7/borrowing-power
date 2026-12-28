import { Module } from '@nestjs/common';
import { AssistantModule } from './assistant/assistant.module.js';
import { BorrowingModule } from './borrowing/borrowing.module.js';
import { CommonModule } from './common/common.module.js';
import { HealthController } from './health/health.controller.js';
import { LendersModule } from './lenders/lenders.module.js';
import { ScenariosModule } from './scenarios/scenarios.module.js';

@Module({
  imports: [CommonModule, LendersModule, BorrowingModule, ScenariosModule, AssistantModule],
  controllers: [HealthController],
})
export class AppModule {}
