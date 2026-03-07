/**
 * Redis policy adapter (DEFAULT). Uses ioredis; keys: {prefix}ps:{id}, {prefix}p:{id}, index sets.
 */

import Redis from 'ioredis';
import type { IPolicyAdapter } from '../../interfaces/adapter.interface';
import type { Policy, PolicySet } from '../../interfaces/policy.interface';
import { AdapterError } from '../../errors';
import type { RedisAdapterConfig } from './redis.config';

const DEFAULT_PREFIX = 'jacpol:';
const DEFAULT_HOST = 'localhost';
const DEFAULT_PORT = 6379;

export class RedisAdapter implements IPolicyAdapter {
  private readonly redis: Redis;
  private readonly keyPrefix: string;
  private readonly ttl: number | undefined;

  constructor(config: RedisAdapterConfig = {}) {
    this.keyPrefix = config.keyPrefix ?? DEFAULT_PREFIX;
    this.ttl = config.ttl;

    if (config.client) {
      this.redis = config.client;
      return;
    }

    try {
      if (config.url) {
        this.redis = new Redis(config.url);
      } else {
        this.redis = new Redis({
          host: config.host ?? DEFAULT_HOST,
          port: config.port ?? DEFAULT_PORT,
          password: config.password,
          db: config.db ?? 0,
        });
      }
    } catch (err) {
      throw new AdapterError('Failed to create Redis client', err);
    }
  }

  private psKey(id: string): string {
    return `${this.keyPrefix}ps:${id}`;
  }

  private pKey(id: string): string {
    return `${this.keyPrefix}p:${id}`;
  }

  private get indexPsKey(): string {
    return `${this.keyPrefix}index:ps`;
  }

  private get indexPKey(): string {
    return `${this.keyPrefix}index:p`;
  }

  private async setWithTtl(key: string, value: string): Promise<void> {
    if (this.ttl != null) {
      await this.redis.set(key, value, 'EX', this.ttl);
    } else {
      await this.redis.set(key, value);
    }
  }

  /** @inheritdoc */
  async getPolicySet(id: string): Promise<PolicySet | null> {
    try {
      const raw = await this.redis.get(this.psKey(id));
      if (!raw) return null;
      return JSON.parse(raw) as PolicySet;
    } catch (err) {
      throw new AdapterError('Redis getPolicySet failed', err);
    }
  }

  /** @inheritdoc */
  async getPolicy(id: string): Promise<Policy | null> {
    try {
      const raw = await this.redis.get(this.pKey(id));
      if (!raw) return null;
      return JSON.parse(raw) as Policy;
    } catch (err) {
      throw new AdapterError('Redis getPolicy failed', err);
    }
  }

  /** @inheritdoc */
  async getAllPolicySets(): Promise<PolicySet[]> {
    try {
      const ids = await this.redis.smembers(this.indexPsKey);
      if (ids.length === 0) return [];
      const keys = ids.map((id) => this.psKey(id));
      const rawList = await this.redis.mget(...keys);
      const result: PolicySet[] = [];
      for (const raw of rawList) {
        if (raw) {
          try {
            result.push(JSON.parse(raw) as PolicySet);
          } catch {
            // skip parse errors
          }
        }
      }
      return result;
    } catch (err) {
      throw new AdapterError('Redis getAllPolicySets failed', err);
    }
  }

  /** @inheritdoc */
  async getPoliciesByIds(ids: string[]): Promise<Policy[]> {
    if (ids.length === 0) return [];
    try {
      const keys = ids.map((id) => this.pKey(id));
      const rawList = await this.redis.mget(...keys);
      return rawList
        .map((raw) => (raw ? (JSON.parse(raw) as Policy) : null))
        .filter((p): p is Policy => p != null);
    } catch (err) {
      throw new AdapterError('Redis getPoliciesByIds failed', err);
    }
  }

  /** @inheritdoc */
  async savePolicySet(policySet: PolicySet): Promise<void> {
    try {
      const key = this.psKey(policySet.id);
      await this.setWithTtl(key, JSON.stringify(policySet));
      await this.redis.sadd(this.indexPsKey, policySet.id);
      for (const p of policySet.policies ?? []) {
        await this.setWithTtl(this.pKey(p.id), JSON.stringify(p));
        await this.redis.sadd(this.indexPKey, p.id);
      }
    } catch (err) {
      throw new AdapterError('Redis savePolicySet failed', err);
    }
  }

  /** @inheritdoc */
  async savePolicy(policy: Policy): Promise<void> {
    try {
      await this.setWithTtl(this.pKey(policy.id), JSON.stringify(policy));
      await this.redis.sadd(this.indexPKey, policy.id);
    } catch (err) {
      throw new AdapterError('Redis savePolicy failed', err);
    }
  }

  /** @inheritdoc */
  async upsertPolicySet(policySet: PolicySet): Promise<void> {
    try {
      const existing = await this.getPolicySet(policySet.id);
      const key = this.psKey(policySet.id);
      await this.setWithTtl(key, JSON.stringify(policySet));
      await this.redis.sadd(this.indexPsKey, policySet.id);
      const newIds = new Set(policySet.policies?.map((p) => p.id) ?? []);
      for (const p of existing?.policies ?? []) {
        if (!newIds.has(p.id)) {
          await this.redis.del(this.pKey(p.id));
          await this.redis.srem(this.indexPKey, p.id);
        }
      }
      for (const p of policySet.policies ?? []) {
        await this.setWithTtl(this.pKey(p.id), JSON.stringify(p));
        await this.redis.sadd(this.indexPKey, p.id);
      }
    } catch (err) {
      throw new AdapterError('Redis upsertPolicySet failed', err);
    }
  }

  /** @inheritdoc */
  async upsertPolicy(policy: Policy): Promise<void> {
    try {
      await this.setWithTtl(this.pKey(policy.id), JSON.stringify(policy));
      await this.redis.sadd(this.indexPKey, policy.id);
    } catch (err) {
      throw new AdapterError('Redis upsertPolicy failed', err);
    }
  }

  /** @inheritdoc */
  async deletePolicySet(id: string): Promise<void> {
    try {
      const ps = await this.getPolicySet(id);
      if (ps?.policies) {
        for (const p of ps.policies) {
          await this.redis.del(this.pKey(p.id));
          await this.redis.srem(this.indexPKey, p.id);
        }
      }
      await this.redis.del(this.psKey(id));
      await this.redis.srem(this.indexPsKey, id);
    } catch (err) {
      throw new AdapterError('Redis deletePolicySet failed', err);
    }
  }

  /** @inheritdoc */
  async deletePolicy(id: string): Promise<void> {
    try {
      await this.redis.del(this.pKey(id));
      await this.redis.srem(this.indexPKey, id);
    } catch (err) {
      throw new AdapterError('Redis deletePolicy failed', err);
    }
  }

  /** @inheritdoc */
  async healthCheck(): Promise<boolean> {
    try {
      const pong = await this.redis.ping();
      return pong === 'PONG';
    } catch {
      return false;
    }
  }
}
