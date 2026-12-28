import { createHash, timingSafeEqual } from 'node:crypto';
import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { AppConfig } from './config.js';

const digest = (value: string) => createHash('sha256').update(value).digest();

/**
 * Lets a request through only with the right `x-admin-token`. If the server has
 * no ADMIN_TOKEN it refuses everyone, so a forgotten setting is not an open door.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly config: AppConfig) {}

  canActivate(context: ExecutionContext): boolean {
    const given = context.switchToHttp().getRequest<Request>().header('x-admin-token') ?? '';
    const expected = this.config.adminToken;
    if (expected && timingSafeEqual(digest(given), digest(expected))) return true;
    throw new UnauthorizedException('That admin password is not right.');
  }
}
