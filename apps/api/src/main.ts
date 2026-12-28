import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { ConsoleLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { AppConfig } from './common/config.js';
import { setupApp } from './setup-app.js';

if (existsSync('.env')) process.loadEnvFile('.env');

const app = await NestFactory.create(AppModule, {
  logger: new ConsoleLogger({ json: process.env.NODE_ENV === 'production' }),
});
await setupApp(app).listen(app.get(AppConfig).port, '0.0.0.0');
