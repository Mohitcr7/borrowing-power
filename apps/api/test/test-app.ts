import 'reflect-metadata';
import { execFileSync } from 'node:child_process';
import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { AppConfig } from '../src/common/config.js';
import { PrismaService } from '../src/common/prisma.service.js';
import { setupApp } from '../src/setup-app.js';

const DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://app:app@localhost:5433/borrowing_power_test';

export const ADMIN_TOKEN = 'test-admin';

/** The real app on a real Postgres, with the migrations applied and no saved rows. */
export async function startTestApp(
  env: NodeJS.ProcessEnv = {},
  customise: (builder: TestingModuleBuilder) => TestingModuleBuilder = (builder) => builder,
): Promise<INestApplication> {
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], { env: { ...process.env, DATABASE_URL } });
  const config = new AppConfig({ DATABASE_URL, ADMIN_TOKEN, ...env });
  const module = await customise(
    Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AppConfig)
      .useValue(config),
  ).compile();
  const app = await setupApp(module.createNestApplication({ logger: false })).init();
  const prisma = app.get(PrismaService);
  await prisma.scenario.deleteMany();
  await prisma.aiCall.deleteMany();
  await prisma.lender.deleteMany({ where: { name: { notIn: ['Lender A', 'Lender B', 'Lender C'] } } });
  return app;
}
