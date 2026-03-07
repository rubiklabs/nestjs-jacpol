import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { FileAdapter } from '../../src/adapters/file.adapter';
import type { PolicySet } from '../../src/interfaces/policy.interface';

describe('FileAdapter', () => {
  let dir: string;
  let adapter: FileAdapter;

  const samplePolicySet: PolicySet = {
    id: 'document-access-policy-set',
    target: { 'resource.type': { equalsTo: 'document' } },
    algorithm: 'denyOverrides',
    policies: [
      {
        id: 'admin-policy',
        rules: [{ id: 'r1', effect: 'permit' }],
      },
    ],
  };

  beforeEach(() => {
    dir = path.join(os.tmpdir(), `jacpol-file-${Date.now()}`);
    adapter = new FileAdapter(dir);
  });

  afterEach(() => {
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true });
    }
  });

  it('saves and retrieves policy set', async () => {
    await adapter.savePolicySet(samplePolicySet);
    const got = await adapter.getPolicySet('document-access-policy-set');
    expect(got?.id).toBe('document-access-policy-set');
    expect(got?.policies).toHaveLength(1);
  });

  it('getPolicySet returns null for missing id', async () => {
    expect(await adapter.getPolicySet('missing')).toBeNull();
  });

  it('getAllPolicySets returns all json files in basePath', async () => {
    await adapter.savePolicySet(samplePolicySet);
    await adapter.savePolicySet({ id: 'ps2', policies: [] });
    const all = await adapter.getAllPolicySets();
    expect(all).toHaveLength(2);
  });

  it('getPolicy finds policy inside a set', async () => {
    await adapter.savePolicySet(samplePolicySet);
    const p = await adapter.getPolicy('admin-policy');
    expect(p?.id).toBe('admin-policy');
  });

  it('deletePolicySet removes file', async () => {
    await adapter.savePolicySet(samplePolicySet);
    await adapter.deletePolicySet('document-access-policy-set');
    expect(await adapter.getPolicySet('document-access-policy-set')).toBeNull();
  });

  it('healthCheck returns true when basePath exists', async () => {
    await adapter.savePolicySet(samplePolicySet);
    expect(await adapter.healthCheck()).toBe(true);
  });

  it('accepts options object in constructor', () => {
    const ad = new FileAdapter({ basePath: dir });
    expect(ad).toBeDefined();
  });
});
