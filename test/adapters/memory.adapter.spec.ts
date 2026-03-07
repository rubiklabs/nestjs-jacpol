import { MemoryAdapter } from '../../src/adapters/memory.adapter';
import type { Policy, PolicySet } from '../../src/interfaces/policy.interface';

describe('MemoryAdapter', () => {
  let adapter: MemoryAdapter;

  const samplePolicySet: PolicySet = {
    id: 'ps1',
    policies: [
      { id: 'p1', rules: [{ id: 'r1', effect: 'permit' }] },
      { id: 'p2', rules: [{ id: 'r2', effect: 'deny' }] },
    ],
  };

  beforeEach(() => {
    adapter = new MemoryAdapter();
  });

  it('saves and retrieves policy set', async () => {
    await adapter.savePolicySet(samplePolicySet);
    const got = await adapter.getPolicySet('ps1');
    expect(got?.id).toBe('ps1');
    expect(got?.policies).toHaveLength(2);
  });

  it('getPolicySet returns null for missing id', async () => {
    expect(await adapter.getPolicySet('missing')).toBeNull();
  });

  it('getAllPolicySets returns all sets', async () => {
    await adapter.savePolicySet(samplePolicySet);
    await adapter.savePolicySet({ id: 'ps2', policies: [] });
    const all = await adapter.getAllPolicySets();
    expect(all).toHaveLength(2);
  });

  it('getPolicy returns policy by id', async () => {
    await adapter.savePolicySet(samplePolicySet);
    const p = await adapter.getPolicy('p1');
    expect(p?.id).toBe('p1');
  });

  it('getPoliciesByIds returns matching policies', async () => {
    await adapter.savePolicySet(samplePolicySet);
    const list = await adapter.getPoliciesByIds(['p1', 'p2', 'p99']);
    expect(list).toHaveLength(2);
  });

  it('upsertPolicySet overwrites', async () => {
    await adapter.savePolicySet(samplePolicySet);
    await adapter.upsertPolicySet({
      id: 'ps1',
      policies: [{ id: 'p1', rules: [{ id: 'r1', effect: 'deny' }] }],
    });
    const got = await adapter.getPolicySet('ps1');
    expect(got?.policies).toHaveLength(1);
    expect(got?.policies?.[0].rules?.[0].effect).toBe('deny');
  });

  it('deletePolicySet removes set and its policies', async () => {
    await adapter.savePolicySet(samplePolicySet);
    await adapter.deletePolicySet('ps1');
    expect(await adapter.getPolicySet('ps1')).toBeNull();
    expect(await adapter.getPolicy('p1')).toBeNull();
  });

  it('deletePolicy removes single policy', async () => {
    await adapter.savePolicySet(samplePolicySet);
    await adapter.deletePolicy('p1');
    expect(await adapter.getPolicy('p1')).toBeNull();
    expect(await adapter.getPolicySet('ps1')).not.toBeNull();
  });

  it('healthCheck returns true', async () => {
    expect(await adapter.healthCheck()).toBe(true);
  });
});
