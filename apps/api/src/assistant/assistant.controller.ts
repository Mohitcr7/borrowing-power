import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../common/admin.guard.js';
import { AiCallLog } from './ai-call-log.service.js';
import { type Ask, askSchema } from './assistant.schema.js';
import { AssistantService } from './assistant.service.js';

@Controller('assistant')
export class AssistantController {
  constructor(
    private readonly assistant: AssistantService,
    private readonly calls: AiCallLog,
  ) {}

  @Post('questions')
  @HttpCode(200)
  ask(@Body({ schema: askSchema }) ask: Ask) {
    return this.assistant.ask(ask);
  }

  @Get('calls')
  @UseGuards(AdminGuard)
  recentCalls() {
    return this.calls.summary();
  }
}
