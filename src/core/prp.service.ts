/**
 * Policy Retrieval Point: caching layer between PDP and adapter.
 * TTL-based in-memory cache; configurable default 30s.
 */

import { Injectable } from '@nestjs/common';
import type { IPolicyAdapter } from '../interfaces/adapter.interface';
import type { Policy, PolicySet } from '../interfaces/policy.interface';

export interface PrpCacheOptions {
  ttlMs?: number;
}

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

@Injectable()
export class PrpService {
  private readonly policySetCache = new Map<string, CacheEntry<PolicySet>>();
  private readonly ttlMs: number;

  constructor(
    private readonly adapter: IPolicyAdapter,
    options: PrpCacheOptions = {},
  ) {
    this.ttlMs = options.ttlMs ?? 30_000;
  }

  /**
   * Returns a policy set by id; uses cache on hit when ttlMs > 0, else always adapter.
   */
  async getPolicySet(id: string): Promise<PolicySet | null> {
    if (this.ttlMs <= 0) return this.adapter.getPolicySet(id);
    const entry = this.policySetCache.get(id);
    if (entry && entry.expiresAt > Date.now()) return entry.data;
    const data = await this.adapter.getPolicySet(id);
    if (data) {
      this.policySetCache.set(id, {
        data,
        expiresAt: Date.now() + this.ttlMs,
      });
    }
    return data;
  }

  /**
   * Returns all policy sets; when caching, repopulates cache from adapter.
   */
  async getAllPolicySets(): Promise<PolicySet[]> {
    const list = await this.adapter.getAllPolicySets();
    if (this.ttlMs > 0) {
      const now = Date.now() + this.ttlMs;
      for (const ps of list) {
        this.policySetCache.set(ps.id, { data: ps, expiresAt: now });
      }
    }
    return list;
  }

  /**
   * Invalidates cache: all if id is undefined, otherwise the given policy set id.
   */
  invalidate(id?: string): void {
    if (id) this.policySetCache.delete(id);
    else this.policySetCache.clear();
  }
}
