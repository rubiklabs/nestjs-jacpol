import Redis from 'ioredis';
import { RedisAdapter } from '../../src/adapters/redis/redis.adapter';
import type { PolicySet } from '../../src/interfaces/policy.interface';

const REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';

async function isRedisAvailable(): Promise<boolean> {
  const client = new Redis(REDIS_URL, { maxRetriesPerRequest: 1, lazyConnect: true });
  try {
    await client.connect();
    await client.ping();
    return true;
  } catch {
    return false;
  } finally {
    client.disconnect();
  }
}

describe('RedisAdapter', () => {
  let adapter: RedisAdapter | null = null;
  const prefix = `jacpol:test:${Date.now()}:`;

  const samplePolicySet: PolicySet = {
    id: 'redis-ps1',
    policies: [
      { id: 'redis-p1', rules: [{ id: 'r1', effect: 'permit' }] },
    ],
  };

  beforeAll(async () => {
    const ok = await isRedisAvailable();
    if (ok) adapter = new RedisAdapter({ url: REDIS_URL, keyPrefix: prefix });
  }, 10000);

  afterAll(async () => {
    if (!adapter) return;
    try {
      const client = new Redis(REDIS_URL, { maxRetriesPerRequest: 1 });
      const keys = await client.keys(`${prefix}*`);
      if (keys.length) await client.del(...keys);
      client.disconnect();
    } catch {
      // no redis
    }
  });

  it('saves and retrieves policy set', async () => {
    if (!adapter) return;
    await adapter.savePolicySet(samplePolicySet);
    const got = await adapter.getPolicySet('redis-ps1');
    expect(got?.id).toBe('redis-ps1');
    expect(got?.policies).toHaveLength(1);
  }, 5000);

  it('getPolicySet returns null for missing id', async () => {
    if (!adapter) return;
    expect(await adapter.getPolicySet('redis-missing')).toBeNull();
  });

  it('getAllPolicySets returns sets from index', async () => {
    if (!adapter) return;
    await adapter.savePolicySet(samplePolicySet);
    const all = await adapter.getAllPolicySets();
    expect(all.length).toBeGreaterThanOrEqual(1);
    expect(all.some((ps) => ps.id === 'redis-ps1')).toBe(true);
  }, 5000);

  it('upsertPolicySet updates and removes old policies', async () => {
    if (!adapter) return;
    await adapter.upsertPolicySet(samplePolicySet);
    await adapter.upsertPolicySet({
      id: 'redis-ps1',
      policies: [{ id: 'redis-p2', rules: [{ id: 'r2', effect: 'deny' }] }],
    });
    const got = await adapter.getPolicySet('redis-ps1');
    expect(got?.policies).toHaveLength(1);
    expect(got?.policies?.[0].id).toBe('redis-p2');
  }, 5000);

  it('deletePolicySet removes set and index entry', async () => {
    if (!adapter) return;
    await adapter.savePolicySet({ id: 'redis-delete-me', policies: [] });
    await adapter.deletePolicySet('redis-delete-me');
    expect(await adapter.getPolicySet('redis-delete-me')).toBeNull();
  });

  it('healthCheck pings redis', async () => {
    if (!adapter) return;
    const ok = await adapter.healthCheck();
    expect(ok).toBe(true);
  }, 3000);
});
