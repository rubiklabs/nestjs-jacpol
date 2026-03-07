import { MemoryAdapter } from '../../src/adapters/memory.adapter';
import { PrpService } from '../../src/core/prp.service';
import { PdpService } from '../../src/core/pdp.service';
import { PolicyEvaluator } from '../../src/engine/evaluator';
import type { AccessRequest } from '../../src/interfaces/request.interface';
import type { PolicySet } from '../../src/interfaces/policy.interface';

const documentAccessPolicySet: PolicySet = {
  id: 'document-access-policy-set',
  target: { 'resource.type': { equalsTo: 'document' } },
  algorithm: 'denyOverrides',
  policies: [
    {
      id: 'admin-policy',
      target: { 'subject.role': { equalsTo: 'admin' } },
      algorithm: 'permitOverrides',
      rules: [{ id: 'admin-full-access', effect: 'permit' }],
    },
    {
      id: 'user-read-policy',
      target: { action: { in: ['read', 'list'] } },
      algorithm: 'firstApplicable',
      rules: [
        {
          id: 'block-weekend',
          condition: {
            'environment.weekday': { in: ['saturday', 'sunday'] },
          },
          effect: 'deny',
          priority: 10,
        },
        {
          id: 'allow-business-hours',
          condition: {
            'environment.time': { between: '09:00 18:00' },
          },
          effect: 'permit',
        },
      ],
    },
  ],
};

describe('PDP integration', () => {
  let adapter: MemoryAdapter;
  let prp: PrpService;
  let pdp: PdpService;

  beforeAll(async () => {
    adapter = new MemoryAdapter();
    await adapter.savePolicySet(documentAccessPolicySet);
    prp = new PrpService(adapter, { ttlMs: 5000 });
    pdp = new PdpService(prp, new PolicyEvaluator(), { defaultDecision: 'deny' });
  });

  it('admin gets permit on document', async () => {
    const request: AccessRequest = {
      subject: { role: 'admin' },
      resource: { type: 'document', id: 'd1' },
      action: 'read',
      environment: { time: '10:00', weekday: 'monday' },
    };
    const decision = await pdp.evaluate(request);
    expect(decision.decision).toBe('permit');
  });

  it('user gets permit on read in business hours', async () => {
    const request: AccessRequest = {
      subject: { role: 'user' },
      resource: { type: 'document', id: 'd1' },
      action: 'read',
      environment: { time: '14:00', weekday: 'monday' },
    };
    const decision = await pdp.evaluate(request);
    expect(decision.decision).toBe('permit');
  });

  it('user gets deny on weekend', async () => {
    const request: AccessRequest = {
      subject: { role: 'user' },
      resource: { type: 'document', id: 'd1' },
      action: 'read',
      environment: { time: '14:00', weekday: 'saturday' },
    };
    const decision = await pdp.evaluate(request);
    expect(decision.decision).toBe('deny');
  });

  it('default deny when no policy set applies', async () => {
    const request: AccessRequest = {
      subject: { role: 'user' },
      resource: { type: 'report', id: 'r1' },
      action: 'read',
    };
    const decision = await pdp.evaluate(request);
    expect(decision.decision).toBe('deny');
  });

  it('evaluateAll returns all policy set decisions', async () => {
    const request: AccessRequest = {
      subject: { role: 'user' },
      resource: { type: 'document', id: 'd1' },
      action: 'read',
      environment: { time: '14:00', weekday: 'monday' },
    };
    const decisions = await pdp.evaluateAll(request);
    expect(decisions.length).toBeGreaterThanOrEqual(1);
    expect(decisions.some((d) => d.decision === 'permit')).toBe(true);
  });
});
