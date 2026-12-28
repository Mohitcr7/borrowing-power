import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service.js';
import type { AiCallRecord, AiCallSummary } from './ai-call.js';
import { costInUsd } from './pricing.js';

/** One database row and one log line per question. Neither holds the question or the client's figures. */
@Injectable()
export class AiCallLog {
  private readonly logger = new Logger('AiCall');

  constructor(private readonly prisma: PrismaService) {}

  async record(call: AiCallRecord): Promise<void> {
    const costUsd = costInUsd(call.model, call);
    this.logger.log({ ...call, costUsd });
    try {
      await this.prisma.aiCall.create({ data: { ...call, costUsd } });
    } catch {
      this.logger.error('Could not save the AI call record'); // The broker still gets the answer.
    }
  }

  async spentTodayUsd(): Promise<number> {
    const midnight = new Date();
    midnight.setUTCHours(0, 0, 0, 0);
    const { _sum } = await this.prisma.aiCall.aggregate({
      _sum: { costUsd: true },
      where: { createdAt: { gte: midnight } },
    });
    return _sum.costUsd?.toNumber() ?? 0;
  }

  async summary(): Promise<AiCallSummary> {
    const rows = await this.prisma.aiCall.findMany({ orderBy: { createdAt: 'desc' }, take: 50 });
    return {
      spentTodayUsd: await this.spentTodayUsd(),
      calls: rows.map((row) => ({
        ...row,
        outcome: row.outcome as AiCallRecord['outcome'],
        createdAt: row.createdAt.toISOString(),
        costUsd: row.costUsd.toNumber(),
      })),
    };
  }
}
