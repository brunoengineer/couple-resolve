import type { Limits } from './config.ts';

export type LimitResult = { allowed: true } | { allowed: false; reason: 'device' | 'global' };

/** Counts judgments and decides whether one more is allowed today. */
export interface UsageLimiter {
  /** `cost` = number of AI judges this request will use (2 in panel mode). */
  hit(deviceId: string, cost: number): Promise<LimitResult>;
}

/** The part of the Supabase client the limiter needs (easy to fake in tests). */
export interface RpcClient {
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }>;
}

/**
 * Limiter backed by the `judge_usage_hit` Postgres function (supabase/migrations), which
 * counts per device and globally per UTC day, atomically.
 */
export function rpcLimiter(client: RpcClient, limits: Limits): UsageLimiter {
  return {
    async hit(deviceId, cost) {
      const { data, error } = await client.rpc('judge_usage_hit', {
        p_device: deviceId,
        p_cost: cost,
        p_device_limit: limits.perDevice,
        p_global_limit: limits.global,
      });
      if (error) throw new Error(`judge_usage_hit failed: ${error.message}`);
      if (data === 'device' || data === 'global') return { allowed: false, reason: data };
      return { allowed: true };
    },
  };
}

/** Accepts the app's random device id; anything else counts as one shared "anonymous" device. */
export function cleanDeviceId(raw: string | null): string {
  return raw && /^[A-Za-z0-9-]{8,64}$/.test(raw) ? raw : 'anonymous';
}
