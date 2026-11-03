import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import type { AuthenticatedRequest } from './types';

interface Bucket { count: number; resetAt: number }

class FixedWindowRateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private lastPrunedAt = 0;

  consume(request: AuthenticatedRequest, key: string, limit: number, windowMs: number, message: string): void {
    const now = Date.now();
    if (now - this.lastPrunedAt > 60_000) {
      for (const [bucketKey, bucket] of this.buckets) {
        if (bucket.resetAt <= now) this.buckets.delete(bucketKey);
      }
      this.lastPrunedAt = now;
    }

    const current = this.buckets.get(key);
    const bucket = !current || current.resetAt <= now ? { count: 0, resetAt: now + windowMs } : current;
    bucket.count += 1;
    this.buckets.set(key, bucket);

    const resetSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    request.res?.setHeader('RateLimit-Policy', `${limit};w=${Math.ceil(windowMs / 1000)}`);
    request.res?.setHeader('RateLimit', `limit=${limit}, remaining=${Math.max(0, limit - bucket.count)}, reset=${resetSeconds}`);

    if (bucket.count > limit) throw new HttpException({ error: { message } }, HttpStatus.TOO_MANY_REQUESTS);
  }
}

@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  private readonly limiter = new FixedWindowRateLimiter();

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const key = request.ip || request.socket.remoteAddress || 'unknown';
    this.limiter.consume(request, key, 30, 15 * 60 * 1000, 'Too many auth attempts - please wait and retry.');
    return true;
  }
}

@Injectable()
export class AnalysisRateLimitGuard implements CanActivate {
  private readonly limiter = new FixedWindowRateLimiter();

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const key = request.user?._id?.toString() || request.ip || 'unknown';
    this.limiter.consume(request, key, 5, 60_000, 'Too many analyses - please wait a minute and retry.');
    return true;
  }
}
