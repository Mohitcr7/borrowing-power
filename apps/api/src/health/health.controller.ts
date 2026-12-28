import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /** `commit` lets the deploy job check that the new version is the one answering. */
  @Get()
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException('The database is not answering.');
    }
    return { status: 'ok', commit: process.env.RENDER_GIT_COMMIT ?? 'local' };
  }
}
