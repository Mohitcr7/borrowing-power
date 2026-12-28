import { Global, Module } from '@nestjs/common';
import { AppConfig } from './config.js';
import { PrismaService } from './prisma.service.js';

@Global()
@Module({
  providers: [{ provide: AppConfig, useFactory: () => new AppConfig() }, PrismaService],
  exports: [AppConfig, PrismaService],
})
export class CommonModule {}
