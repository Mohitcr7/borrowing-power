import type { INestApplication } from '@nestjs/common';
import { validationPipe } from './common/validation.js';

/** Everything the running server and the tests must share. */
export function setupApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix('api');
  app.useGlobalPipes(validationPipe());
  app.enableShutdownHooks();
  return app;
}
